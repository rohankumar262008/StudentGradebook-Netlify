import type { Config, Context } from "@netlify/functions";
import { jsonError, requireAuth } from "./_lib/auth";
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
    // Always query by verified JWT studentId
    const { data: student, error } = await supabase
      .from("students")
      .select("id, name, usn, email, department, semester_id, role, created_at, semesters(semester_name)")
      .eq("id", auth.user.studentId)
      .limit(1)
      .maybeSingle();

    if (error) {
      return jsonError(500, "Failed to load student profile.");
    }
    if (!student) {
      return jsonError(401, "Student account not found.");
    }

    const semRel = student.semesters as { semester_name?: string } | { semester_name?: string }[] | null;
    const semesterName = Array.isArray(semRel)
      ? semRel[0]?.semester_name ?? `Semester ${student.semester_id}`
      : semRel?.semester_name ?? `Semester ${student.semester_id}`;

    return Response.json(
      {
        student: {
          id: student.id,
          name: student.name,
          usn: student.usn,
          email: student.email,
          department: student.department,
          semesterId: student.semester_id,
          semesterName,
          role: student.role,
          createdAt: student.created_at
        }
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  } catch {
    return jsonError(500, "Unable to verify session.");
  }
};

export const config: Config = {
  path: "/api/auth-me"
};
