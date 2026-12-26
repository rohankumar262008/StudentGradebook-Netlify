import type { Config, Context } from "@netlify/functions";
import {
  checkDeletionAllowed,
  checkMaxMarksUpdateAllowed,
  checkSemesterChangeAllowed
} from "../../src/shared/subjectSafetyValidator";
import { isValidSemesterId, normalizeSubjectCode, trimToNull } from "../../src/shared/validation";
import { jsonError, requireAuth, requireSameOrigin } from "./_lib/auth";
import {
  getAllSemesters,
  getStudentProfileById,
  getSubjectById,
  getSubjectsByDepartment
} from "./_lib/dbQueries";
import { getSupabaseAdmin } from "./_lib/supabase";

const CODE_PATTERN = /^[A-Za-z0-9_-]{2,20}$/;

export default async (req: Request, _context: Context) => {
  const auth = await requireAuth(req);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  try {
    const supabase = getSupabaseAdmin();
    const student = await getStudentProfileById(supabase, auth.user.studentId);
    if (!student) {
      return jsonError(401, "Student account not found.");
    }

    if (req.method === "GET") {
      const [semesters, subjects] = await Promise.all([
        getAllSemesters(supabase),
        getSubjectsByDepartment(supabase, student.department)
      ]);

      return Response.json(
        { semesters, subjects },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (req.method !== "GET") {
      const originError = requireSameOrigin(req);
      if (originError) {
        return originError;
      }
    }

    if (req.method === "DELETE") {
      const url = new URL(req.url);
      const subjectId = Number(url.searchParams.get("subjectId"));
      if (!Number.isInteger(subjectId) || subjectId <= 0) {
        return jsonError(400, "Invalid subject ID.");
      }

      const existing = await getSubjectById(supabase, subjectId);
      if (!existing || existing.department.toLowerCase() !== student.department.toLowerCase()) {
        return jsonError(403, "Subject not found or not in your department.");
      }

      const { count, error: countErr } = await supabase
        .from("marks")
        .select("id", { count: "exact", head: true })
        .eq("subject_id", subjectId);

      if (countErr) {
        return jsonError(500, "Unable to verify saved marks for this subject.");
      }

      const deleteBlocked = checkDeletionAllowed(existing.subjectCode, count ?? 0);
      if (deleteBlocked) {
        return jsonError(409, deleteBlocked);
      }

      const { error: delErr } = await supabase
        .from("subjects")
        .delete()
        .eq("id", subjectId)
        .ilike("department", student.department);

      if (delErr) {
        return jsonError(500, "Could not delete subject.");
      }

      return Response.json({
        message: `Deleted subject ${existing.subjectCode} (${existing.subjectName}).`
      });
    }

    if (req.method !== "POST" && req.method !== "PUT") {
      return jsonError(405, "Method not allowed.");
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonError(400, "Invalid JSON request body.");
    }

    const isUpdate = req.method === "PUT";
    const subjectId = isUpdate ? Number(body.id) : null;
    if (isUpdate && (!Number.isInteger(subjectId) || (subjectId ?? 0) <= 0)) {
      return jsonError(400, "Invalid subject ID.");
    }

    const subjectCode = trimToNull(body.subjectCode);
    const subjectName = trimToNull(body.subjectName);
    const semesterId = Number(body.semesterId);
    const credits = Number(body.credits);
    const maxInternal = Number(body.maxInternal);
    const maxExternal = Number(body.maxExternal);
    const hasPassMarks = body.passMarks !== undefined && body.passMarks !== null && String(body.passMarks).trim() !== "";
    const rawPassMarks = hasPassMarks ? Number(body.passMarks) : null;

    if (!subjectCode || !CODE_PATTERN.test(subjectCode)) {
      return jsonError(400, "Subject code must be 2–20 alphanumeric characters (letters, numbers, - or _).");
    }
    if (!subjectName || subjectName.length < 2 || subjectName.length > 120) {
      return jsonError(400, "Subject name must be between 2 and 120 characters.");
    }
    if (!isValidSemesterId(semesterId)) {
      return jsonError(400, "Semester must be between 1 and 8.");
    }
    if (Number.isNaN(credits) || credits < 0 || credits > 20) {
      return jsonError(400, "Credits must be between 0.0 and 20.0.");
    }
    if (
      !Number.isInteger(maxInternal) ||
      !Number.isInteger(maxExternal) ||
      maxInternal < 0 ||
      maxInternal > 200 ||
      maxExternal < 0 ||
      maxExternal > 200
    ) {
      return jsonError(400, "Maximum CIE and SEE marks must be whole numbers between 0 and 200.");
    }

    const maxMarks = maxInternal + maxExternal;
    if (maxMarks <= 0) {
      return jsonError(400, "Total maximum marks (CIE + SEE) must be greater than 0.");
    }

    const passMarks =
      rawPassMarks !== null ? rawPassMarks : Math.ceil(maxMarks * 0.4);
    if (!Number.isInteger(passMarks) || passMarks < 0 || passMarks > maxMarks) {
      return jsonError(400, `Pass marks must be a whole number between 0 and ${maxMarks}.`);
    }

    const normalizedCode = normalizeSubjectCode(subjectCode);

    // Check duplicate subject code (exact match on normalized uppercase code)
    let dupQuery = supabase
      .from("subjects")
      .select("id")
      .eq("subject_code", normalizedCode)
      .limit(1);
    if (isUpdate && subjectId) {
      dupQuery = dupQuery.neq("id", subjectId);
    }
    const { data: dupData, error: dupErr } = await dupQuery;
    if (dupErr) {
      return jsonError(500, "Database error while checking subject code.");
    }
    if (dupData && dupData.length > 0) {
      return jsonError(409, `Subject code '${normalizedCode}' already exists. Please use a unique code.`);
    }

    if (isUpdate && subjectId) {
      const existing = await getSubjectById(supabase, subjectId);
      if (!existing || existing.department.toLowerCase() !== student.department.toLowerCase()) {
        return jsonError(403, "Subject not found or not in your department.");
      }

      const { data: savedMarks, error: marksErr } = await supabase
        .from("marks")
        .select("internal_marks, external_marks, total_marks")
        .eq("subject_id", subjectId);

      if (marksErr) {
        return jsonError(500, "Unable to verify existing marks before updating subject.");
      }

      if (savedMarks && savedMarks.length > 0) {
        const semChangeError = checkSemesterChangeAllowed(
          existing.subjectCode,
          existing.semesterId,
          semesterId,
          savedMarks.length
        );
        if (semChangeError) {
          return jsonError(409, semChangeError);
        }

        const recMaxInt = Math.max(...savedMarks.map((m) => Number(m.internal_marks)));
        const recMaxExt = Math.max(...savedMarks.map((m) => Number(m.external_marks)));
        const recMaxTot = Math.max(...savedMarks.map((m) => Number(m.total_marks)));

        const safetyError = checkMaxMarksUpdateAllowed(
          maxInternal,
          maxExternal,
          recMaxInt,
          recMaxExt,
          recMaxTot
        );
        if (safetyError) {
          return jsonError(409, safetyError);
        }
      }

      const { error: updErr } = await supabase
        .from("subjects")
        .update({
          subject_code: normalizedCode,
          subject_name: subjectName,
          semester_id: semesterId,
          credits: Number(credits.toFixed(1)),
          max_internal: maxInternal,
          max_external: maxExternal,
          max_marks: maxMarks,
          pass_marks: passMarks
        })
        .eq("id", subjectId)
        .ilike("department", student.department);

      if (updErr) {
        return jsonError(500, updErr.message || "Failed to update subject.");
      }

      return Response.json({
        message: `Updated subject ${normalizedCode} (${subjectName}).`
      });
    }

    // Create new subject
    const { data: inserted, error: insErr } = await supabase
      .from("subjects")
      .insert({
        subject_code: normalizedCode,
        subject_name: subjectName,
        department: student.department,
        semester_id: semesterId,
        credits: Number(credits.toFixed(1)),
        max_internal: maxInternal,
        max_external: maxExternal,
        max_marks: maxMarks,
        pass_marks: passMarks
      })
      .select("id")
      .single();

    if (insErr || !inserted) {
      return jsonError(500, "Failed to add subject.");
    }

    return Response.json(
      {
        message: `Added subject ${normalizedCode} (${subjectName}) to Semester ${semesterId}.`,
        id: inserted.id
      },
      { status: 201 }
    );
  } catch {
    return jsonError(500, "A server error occurred while managing subjects.");
  }
};

export const config: Config = {
  path: "/api/manage-subjects"
};
