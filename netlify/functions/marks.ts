import type { Config, Context } from "@netlify/functions";
import { evaluateSubjectMark } from "../../src/shared/gradeCalculationService";
import { jsonError, requireAuth, requireSameOrigin } from "./_lib/auth";
import {
  getAllGradeConfigs,
  getAllSemesters,
  getStudentProfileById,
  getSubjectById,
  getSubjectMarksForStudent,
  parseSemesterId
} from "./_lib/dbQueries";
import { getSupabaseAdmin } from "./_lib/supabase";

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
      const url = new URL(req.url);
      const selectedSemesterId = parseSemesterId(url.searchParams.get("semesterId"), student.semesterId);

      const [semesters, subjectMarks] = await Promise.all([
        getAllSemesters(supabase),
        getSubjectMarksForStudent(supabase, student.id, selectedSemesterId, student.department)
      ]);

      let enteredCount = 0;
      let passedCount = 0;
      let failedCount = 0;
      for (const m of subjectMarks) {
        if (m.hasMarks) {
          enteredCount++;
          if (m.status === "PASS") {
            passedCount++;
          } else {
            failedCount++;
          }
        }
      }

      return Response.json(
        {
          semesters,
          selectedSemesterId,
          subjectMarks,
          enteredCount,
          passedCount,
          failedCount
        },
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

      const subject = await getSubjectById(supabase, subjectId);
      if (!subject || subject.department.toLowerCase() !== student.department.toLowerCase()) {
        return jsonError(403, "You are not authorized to modify marks for this subject.");
      }

      const { error: delErr } = await supabase
        .from("marks")
        .delete()
        .eq("student_id", student.id)
        .eq("subject_id", subjectId);

      if (delErr) {
        return jsonError(500, "Failed to delete marks.");
      }

      return Response.json({
        message: `Removed saved marks for ${subject.subjectCode} (${subject.subjectName}).`
      });
    }

    if (req.method !== "POST") {
      return jsonError(405, "Method not allowed.");
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonError(400, "Invalid JSON request body.");
    }

    const subjectId = Number(body.subjectId);
    const internalMarks = Number(body.internalMarks);
    const externalMarks = Number(body.externalMarks);

    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return jsonError(400, "Invalid subject selected.");
    }

    const subject = await getSubjectById(supabase, subjectId);
    if (!subject || subject.department.toLowerCase() !== student.department.toLowerCase()) {
      return jsonError(403, "You are not authorized to modify marks for this subject.");
    }

    if (
      body.internalMarks === "" ||
      body.externalMarks === "" ||
      !Number.isInteger(internalMarks) ||
      !Number.isInteger(externalMarks)
    ) {
      return jsonError(
        400,
        `Please enter valid whole numbers for both Internal and External marks (${subject.subjectCode}).`
      );
    }

    if (internalMarks < 0 || externalMarks < 0) {
      return jsonError(400, `${subject.subjectCode}: Marks cannot be negative.`);
    }
    if (internalMarks > subject.maxInternal) {
      return jsonError(
        400,
        `${subject.subjectCode}: Internal marks (${internalMarks}) cannot exceed maximum internal marks (${subject.maxInternal}).`
      );
    }
    if (externalMarks > subject.maxExternal) {
      return jsonError(
        400,
        `${subject.subjectCode}: External marks (${externalMarks}) cannot exceed maximum external marks (${subject.maxExternal}).`
      );
    }
    const total = internalMarks + externalMarks;
    if (total > subject.maxMarks) {
      return jsonError(
        400,
        `${subject.subjectCode}: Total marks (${total}) cannot exceed maximum marks (${subject.maxMarks}).`
      );
    }

    const scale = await getAllGradeConfigs(supabase);
    const evaluated = evaluateSubjectMark(subject, internalMarks, externalMarks, scale);

    const { error: upsertErr } = await supabase.from("marks").upsert(
      {
        student_id: student.id,
        subject_id: subject.id,
        semester_id: subject.semesterId,
        internal_marks: internalMarks,
        external_marks: externalMarks,
        total_marks: evaluated.totalMarks,
        percentage: evaluated.percentage,
        grade_letter: evaluated.gradeLetter,
        grade_point: evaluated.gradePoint,
        status: evaluated.status
      },
      { onConflict: "student_id,subject_id" }
    );

    if (upsertErr) {
      return jsonError(500, "A database error occurred while saving marks.");
    }

    return Response.json({
      message: `Saved marks for ${subject.subjectCode}: Total ${total} / ${subject.maxMarks}.`,
      mark: evaluated
    });
  } catch {
    return jsonError(500, "Unable to process marks request.");
  }
};

export const config: Config = {
  path: "/api/marks"
};
