import type { Config, Context } from "@netlify/functions";
import { jsonError, requireAuth } from "./_lib/auth";
import {
  getAllSemesters,
  getStudentProfileById,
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

    const [semesters, subjects] = await Promise.all([
      getAllSemesters(supabase),
      getSubjectsByDepartment(supabase, student.department, selectedSemesterId)
    ]);

    const totalCredits = Number(subjects.reduce((sum, s) => sum + s.credits, 0).toFixed(1));

    return Response.json(
      {
        semesters,
        selectedSemesterId,
        subjects,
        totalCredits
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return jsonError(500, "Unable to load subjects.");
  }
};

export const config: Config = {
  path: "/api/subjects"
};
