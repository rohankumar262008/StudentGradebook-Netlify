import type { Config, Context } from "@netlify/functions";
import bcrypt from "bcryptjs";
import { logServerError } from "../../src/shared/diagnostics";
import { isValidEmail, normalizeEmail, trimToNull } from "../../src/shared/validation";
import { buildAuthCookie, jsonError, requireSameOrigin, signAuthToken } from "./_lib/auth";
import { getSupabaseAdmin } from "./_lib/supabase";

export default async (req: Request, _context: Context) => {
  if (req.method !== "POST") {
    return jsonError(405, "Method not allowed.");
  }

  const originError = requireSameOrigin(req);
  if (originError) {
    return originError;
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Invalid JSON request body.");
  }

  const email = trimToNull(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  if (!isValidEmail(email) || password.length === 0) {
    return jsonError(400, "Please enter a valid email address and password.");
  }

  try {
    const supabase = getSupabaseAdmin();
    const normalizedEmail = normalizeEmail(email);
    const { data: student, error } = await supabase
      .from("students")
      .select("id, name, usn, email, password_hash, department, semester_id, role, semesters(semester_name)")
      .eq("email", normalizedEmail)
      .limit(1)
      .maybeSingle();

    if (error) {
      logServerError("auth-login", "find_student", error);
      return jsonError(500, "Unable to sign in due to a database error.");
    }

    if (!student) {
      return jsonError(401, "Invalid email or password.");
    }

    const passwordMatches = await bcrypt.compare(password, student.password_hash);
    if (!passwordMatches) {
      return jsonError(401, "Invalid email or password.");
    }

    const role = student.role === "ADMIN" ? "ADMIN" : "STUDENT";
    const token = await signAuthToken({
      studentId: student.id,
      usn: student.usn,
      email: student.email,
      department: student.department,
      role
    });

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
          role
        }
      },
      {
        status: 200,
        headers: {
          "Set-Cookie": buildAuthCookie(token, req),
          "Cache-Control": "no-store"
        }
      }
    );
  } catch (error) {
    logServerError("auth-login", "unhandled", error);
    return jsonError(500, "Unable to sign in. Please try again.");
  }
};

export const config: Config = {
  path: "/api/auth-login"
};
