import type { Config, Context } from "@netlify/functions";
import { jsonError, requireAuth } from "./_lib/auth";
import { getSemestersWithSubjectCount, getStudentProfileById } from "./_lib/dbQueries";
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

    const semesters = await getSemestersWithSubjectCount(supabase, student.department);

    return Response.json(
      { semesters },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return jsonError(500, "Unable to load semester details.");
  }
};

export const config: Config = {
  path: "/api/semesters"
};
