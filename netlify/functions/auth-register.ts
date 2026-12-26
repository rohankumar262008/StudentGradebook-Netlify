import type { Config, Context } from "@netlify/functions";
import bcrypt from "bcryptjs";
import { logServerError } from "../../src/shared/diagnostics";
import {
  isValidDepartment,
  isValidEmail,
  isValidName,
  isValidPassword,
  isValidSemesterId,
  isValidUsn,
  normalizeEmail,
  normalizeUsn,
  trimToNull
} from "../../src/shared/validation";
import { jsonError, requireSameOrigin } from "./_lib/auth";
import { getSupabaseAdmin } from "./_lib/supabase";

const BCRYPT_COST = 12;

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

  const name = trimToNull(body.name);
  const usn = trimToNull(body.usn);
  const email = trimToNull(body.email);
  const department = trimToNull(body.department);
  const semesterId = Number(body.semesterId);
  const password = typeof body.password === "string" ? body.password : "";
  const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

  if (!isValidName(name)) {
    return jsonError(400, "Full name must be between 2 and 100 characters.");
  }
  if (!isValidUsn(usn)) {
    return jsonError(400, "Student ID / USN must be 3 to 30 alphanumeric characters (letters, numbers, - or _).");
  }
  if (!isValidEmail(email)) {
    return jsonError(400, "Please enter a valid email address.");
  }
  if (!isValidDepartment(department)) {
    return jsonError(400, "Please select a valid department.");
  }
  if (!isValidSemesterId(semesterId)) {
    return jsonError(400, "Semester must be between 1 and 8.");
  }
  if (!isValidPassword(password)) {
    return jsonError(400, "Password must be between 6 and 72 characters.");
  }
  if (password !== confirmPassword) {
    return jsonError(400, "Password and Confirm Password do not match.");
  }

  const normalizedUsn = normalizeUsn(usn);
  const normalizedEmail = normalizeEmail(email);

  try {
    const supabase = getSupabaseAdmin();

    const { data: existingUsn, error: usnErr } = await supabase
      .from("students")
      .select("id")
      .eq("usn", normalizedUsn)
      .limit(1);

    if (usnErr) {
      logServerError("auth-register", "check_usn", usnErr);
      return jsonError(500, "Database error while checking Student ID.");
    }
    if (existingUsn && existingUsn.length > 0) {
      return jsonError(409, "A student with this Student ID / USN is already registered.");
    }

    const { data: existingEmail, error: emailErr } = await supabase
      .from("students")
      .select("id")
      .eq("email", normalizedEmail)
      .limit(1);

    if (emailErr) {
      logServerError("auth-register", "check_email", emailErr);
      return jsonError(500, "Database error while checking email address.");
    }
    if (existingEmail && existingEmail.length > 0) {
      return jsonError(409, "An account with this email address already exists.");
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    const { data: inserted, error: insertErr } = await supabase
      .from("students")
      .insert({
        name,
        usn: normalizedUsn,
        email: normalizedEmail,
        password_hash: passwordHash,
        department,
        semester_id: semesterId,
        role: "STUDENT"
      })
      .select("id, name, usn, email, department, semester_id, role")
      .single();

    if (insertErr || !inserted) {
      logServerError("auth-register", "insert_student", insertErr ?? new Error("Insert returned no row"));
      return jsonError(500, "Registration failed. Please try again.");
    }

    return Response.json(
      {
        message: "Registration successful! Please sign in with your credentials.",
        student: {
          id: inserted.id,
          name: inserted.name,
          usn: inserted.usn,
          email: inserted.email,
          department: inserted.department,
          semesterId: inserted.semester_id,
          role: inserted.role
        }
      },
      { status: 201 }
    );
  } catch (error) {
    logServerError("auth-register", "unhandled", error);
    return jsonError(500, "A server error occurred while creating your account.");
  }
};

export const config: Config = {
  path: "/api/auth-register"
};
