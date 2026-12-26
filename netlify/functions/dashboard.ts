import type { Config, Context } from "@netlify/functions";
import { calculateCgpa, calculateSgpa } from "../../src/shared/gradeCalculationService";
import { jsonError, requireAuth } from "./_lib/auth";
import {
  getAllGradeConfigs,
  getAllSemesters,
  getAllStudentMarks,
  getStudentProfileById,
  getSubjectMarksForStudent,
  getSubjectsByDepartment,
  parseSemesterId
} from "./_lib/dbQueries";
import { getSupabaseAdmin } from "./_lib/supabase";

export default async (req: Request, _context: Context) => {
  if (req.method !== "GET") {
    return jsonError(405, "Method not allowed.");
  }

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

    const url = new URL(req.url);
    const selectedSemesterId = parseSemesterId(url.searchParams.get("semesterId"), student.semesterId);

    const [semesters, subjects, scale, allStudentMarks] = await Promise.all([
      getAllSemesters(supabase),
      getSubjectsByDepartment(supabase, student.department, selectedSemesterId),
      getAllGradeConfigs(supabase),
      getAllStudentMarks(supabase, student.id)
    ]);

    const selectedSemMarks = await getSubjectMarksForStudent(
      supabase,
      student.id,
      selectedSemesterId,
      student.department,
      scale
    );

    const totalCredits = subjects.reduce((sum, s) => sum + s.credits, 0);
    const currentSgpa = calculateSgpa(selectedSemMarks);
    const overallCgpa = calculateCgpa(allStudentMarks);

    return Response.json(
      {
        student,
        semesters,
        selectedSemesterId,
        subjects,
        totalSubjects: subjects.length,
        totalCredits: Number(totalCredits.toFixed(1)),
        currentSgpa,
        overallCgpa,
        enteredMarksCount: allStudentMarks.length
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" }
      }
    );
  } catch {
    return jsonError(500, "Unable to load academic dashboard data.");
  }
};

export const config: Config = {
  path: "/api/dashboard"
};
