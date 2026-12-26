import type { SupabaseClient } from "@supabase/supabase-js";
import { evaluateInPlace } from "../../../src/shared/gradeCalculationService";
import type { GradeConfig, Mark, Semester, StudentProfile, Subject } from "../../../src/shared/types";

export async function getStudentProfileById(
  supabase: SupabaseClient,
  studentId: number
): Promise<StudentProfile | null> {
  const { data, error } = await supabase
    .from("students")
    .select("id, name, usn, email, department, semester_id, role, created_at, semesters(semester_name)")
    .eq("id", studentId)
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const semRel = data.semesters as { semester_name?: string } | { semester_name?: string }[] | null;
  const semesterName = Array.isArray(semRel)
    ? semRel[0]?.semester_name ?? `Semester ${data.semester_id}`
    : semRel?.semester_name ?? `Semester ${data.semester_id}`;

  return {
    id: data.id,
    name: data.name,
    usn: data.usn,
    email: data.email,
    department: data.department,
    semesterId: data.semester_id,
    semesterName,
    role: data.role === "ADMIN" ? "ADMIN" : "STUDENT",
    createdAt: data.created_at
  };
}

export async function getAllSemesters(supabase: SupabaseClient): Promise<Semester[]> {
  const { data, error } = await supabase
    .from("semesters")
    .select("id, semester_number, semester_name, academic_year")
    .order("semester_number", { ascending: true });

  if (error || !data) {
    throw new Error("Failed to load semesters.");
  }

  return data.map((row) => ({
    id: row.id,
    semesterNumber: row.semester_number,
    semesterName: row.semester_name,
    academicYear: row.academic_year
  }));
}

export async function getSemestersWithSubjectCount(
  supabase: SupabaseClient,
  department: string
): Promise<Semester[]> {
  const [semesters, subjects] = await Promise.all([
    getAllSemesters(supabase),
    getSubjectsByDepartment(supabase, department)
  ]);

  const counts = new Map<number, number>();
  for (const sub of subjects) {
    counts.set(sub.semesterId, (counts.get(sub.semesterId) ?? 0) + 1);
  }

  return semesters.map((sem) => ({
    ...sem,
    subjectCount: counts.get(sem.id) ?? 0
  }));
}

export async function getAllGradeConfigs(supabase: SupabaseClient): Promise<GradeConfig[]> {
  const { data, error } = await supabase
    .from("grade_configuration")
    .select("id, grade_letter, min_percentage, max_percentage, grade_point, description, is_passing")
    .order("min_percentage", { ascending: false });

  if (error || !data) {
    throw new Error("Failed to load grade configuration.");
  }

  return data.map((row) => ({
    id: row.id,
    gradeLetter: row.grade_letter,
    minPercentage: Number(row.min_percentage),
    maxPercentage: Number(row.max_percentage),
    gradePoint: Number(row.grade_point),
    description: row.description,
    passing: Boolean(row.is_passing)
  }));
}

export async function getSubjectsByDepartment(
  supabase: SupabaseClient,
  department: string,
  semesterId?: number
): Promise<Subject[]> {
  let query = supabase
    .from("subjects")
    .select(
      "id, subject_code, subject_name, department, semester_id, credits, max_internal, max_external, max_marks, pass_marks, semesters(semester_name, semester_number)"
    )
    .ilike("department", department)
    .order("semester_id", { ascending: true })
    .order("subject_code", { ascending: true });

  if (semesterId !== undefined) {
    query = query.eq("semester_id", semesterId);
  }

  const { data, error } = await query;
  if (error || !data) {
    throw new Error("Failed to load subjects.");
  }

  return data.map(mapSubjectRow);
}

export async function getSubjectById(
  supabase: SupabaseClient,
  subjectId: number
): Promise<Subject | null> {
  const { data, error } = await supabase
    .from("subjects")
    .select(
      "id, subject_code, subject_name, department, semester_id, credits, max_internal, max_external, max_marks, pass_marks, semesters(semester_name)"
    )
    .eq("id", subjectId)
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return mapSubjectRow(data);
}

function mapSubjectRow(row: Record<string, unknown>): Subject {
  const semRel = row.semesters as { semester_name?: string } | { semester_name?: string }[] | null;
  const semesterName = Array.isArray(semRel)
    ? semRel[0]?.semester_name
    : semRel?.semester_name;

  return {
    id: Number(row.id),
    subjectCode: String(row.subject_code),
    subjectName: String(row.subject_name),
    department: String(row.department),
    semesterId: Number(row.semester_id),
    semesterName: semesterName ?? `Semester ${row.semester_id}`,
    credits: Number(row.credits),
    maxInternal: Number(row.max_internal),
    maxExternal: Number(row.max_external),
    maxMarks: Number(row.max_marks),
    passMarks: Number(row.pass_marks)
  };
}

export async function getAllStudentMarks(
  supabase: SupabaseClient,
  studentId: number,
  preloadedScale?: GradeConfig[]
): Promise<Mark[]> {
  const [scale, marksRes] = await Promise.all([
    preloadedScale ? Promise.resolve(preloadedScale) : getAllGradeConfigs(supabase),
    supabase
      .from("marks")
      .select(
        "id, student_id, subject_id, semester_id, internal_marks, external_marks, total_marks, percentage, grade_letter, grade_point, status, updated_at, subjects(subject_code, subject_name, credits, max_internal, max_external, max_marks, pass_marks), semesters(semester_name, semester_number)"
      )
      .eq("student_id", studentId)
      .order("semester_id", { ascending: true })
      .order("updated_at", { ascending: true })
  ]);

  if (marksRes.error || !marksRes.data) {
    throw new Error("Failed to load student marks.");
  }

  return marksRes.data.map((row) => {
    const subRel = row.subjects as Record<string, unknown> | Record<string, unknown>[] | null;
    const sub = Array.isArray(subRel) ? subRel[0] : subRel;
    const semRel = row.semesters as { semester_name?: string } | { semester_name?: string }[] | null;
    const semName = Array.isArray(semRel) ? semRel[0]?.semester_name : semRel?.semester_name;

    const mark: Mark = {
      markId: Number(row.id),
      studentId: Number(row.student_id),
      subjectId: Number(row.subject_id),
      semesterId: Number(row.semester_id),
      subjectCode: String(sub?.subject_code ?? ""),
      subjectName: String(sub?.subject_name ?? ""),
      semesterName: semName ?? `Semester ${row.semester_id}`,
      credits: Number(sub?.credits ?? 0),
      maxInternal: Number(sub?.max_internal ?? 50),
      maxExternal: Number(sub?.max_external ?? 50),
      maxMarks: Number(sub?.max_marks ?? 100),
      passMarks: Number(sub?.pass_marks ?? 40),
      internalMarks: Number(row.internal_marks),
      externalMarks: Number(row.external_marks),
      totalMarks: Number(row.total_marks),
      percentage: Number(row.percentage),
      gradeLetter: String(row.grade_letter),
      gradePoint: Number(row.grade_point),
      status: row.status === "PASS" ? "PASS" : "FAIL",
      updatedAt: String(row.updated_at),
      hasMarks: true
    };

    evaluateInPlace(mark, scale);
    return mark;
  });
}

export async function getSubjectMarksForStudent(
  supabase: SupabaseClient,
  studentId: number,
  semesterId: number,
  department: string,
  preloadedScale?: GradeConfig[]
): Promise<Mark[]> {
  const [subjects, scale, marksRes] = await Promise.all([
    getSubjectsByDepartment(supabase, department, semesterId),
    preloadedScale ? Promise.resolve(preloadedScale) : getAllGradeConfigs(supabase),
    supabase
      .from("marks")
      .select(
        "id, student_id, subject_id, semester_id, internal_marks, external_marks, total_marks, percentage, grade_letter, grade_point, status, updated_at"
      )
      .eq("student_id", studentId)
      .eq("semester_id", semesterId)
  ]);

  if (marksRes.error) {
    throw new Error("Failed to load marks for semester.");
  }

  const markBySubjectId = new Map<number, Record<string, unknown>>();
  for (const m of marksRes.data ?? []) {
    markBySubjectId.set(Number(m.subject_id), m);
  }

  return subjects.map((sub) => {
    const existing = markBySubjectId.get(sub.id);
    if (!existing) {
      return {
        studentId,
        subjectId: sub.id,
        semesterId: sub.semesterId,
        subjectCode: sub.subjectCode,
        subjectName: sub.subjectName,
        semesterName: sub.semesterName,
        credits: sub.credits,
        maxInternal: sub.maxInternal,
        maxExternal: sub.maxExternal,
        maxMarks: sub.maxMarks,
        passMarks: sub.passMarks,
        internalMarks: null,
        externalMarks: null,
        totalMarks: null,
        percentage: null,
        gradeLetter: null,
        gradePoint: null,
        status: null,
        hasMarks: false
      };
    }

    const mark: Mark = {
      markId: Number(existing.id),
      studentId,
      subjectId: sub.id,
      semesterId: sub.semesterId,
      subjectCode: sub.subjectCode,
      subjectName: sub.subjectName,
      semesterName: sub.semesterName,
      credits: sub.credits,
      maxInternal: sub.maxInternal,
      maxExternal: sub.maxExternal,
      maxMarks: sub.maxMarks,
      passMarks: sub.passMarks,
      internalMarks: Number(existing.internal_marks),
      externalMarks: Number(existing.external_marks),
      totalMarks: Number(existing.total_marks),
      percentage: Number(existing.percentage),
      gradeLetter: String(existing.grade_letter),
      gradePoint: Number(existing.grade_point),
      status: existing.status === "PASS" ? "PASS" : "FAIL",
      updatedAt: String(existing.updated_at),
      hasMarks: true
    };

    evaluateInPlace(mark, scale);
    return mark;
  });
}

export function parseSemesterId(raw: string | null, fallback: number): number {
  if (!raw || raw.trim() === "") {
    return fallback;
  }
  const n = Number(raw.trim());
  return Number.isInteger(n) && n >= 1 && n <= 8 ? n : fallback;
}
