export const DEPARTMENTS = [
  "Computer Science",
  "Information Science",
  "Electronics & Communication",
  "Mechanical Engineering",
  "Civil Engineering"
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export interface StudentProfile {
  id: number;
  name: string;
  usn: string;
  email: string;
  department: string;
  semesterId: number;
  semesterName: string;
  role: "STUDENT" | "ADMIN";
  createdAt?: string;
}

export interface Semester {
  id: number;
  semesterNumber: number;
  semesterName: string;
  academicYear: string;
  subjectCount?: number;
}

export interface Subject {
  id: number;
  subjectCode: string;
  subjectName: string;
  department: string;
  semesterId: number;
  semesterName?: string;
  credits: number;
  maxInternal: number;
  maxExternal: number;
  maxMarks: number;
  passMarks: number;
}

export interface GradeConfig {
  id?: number;
  gradeLetter: string;
  minPercentage: number;
  maxPercentage: number;
  gradePoint: number;
  description: string;
  passing: boolean;
}

export interface Mark {
  markId?: number;
  studentId?: number;
  subjectId: number;
  semesterId: number;
  subjectCode: string;
  subjectName: string;
  semesterName?: string;
  credits: number;
  maxInternal: number;
  maxExternal: number;
  maxMarks: number;
  passMarks: number;
  internalMarks: number | null;
  externalMarks: number | null;
  totalMarks: number | null;
  percentage: number | null;
  gradeLetter: string | null;
  gradePoint: number | null;
  status: "PASS" | "FAIL" | null;
  updatedAt?: string;
  hasMarks: boolean;
}

export interface SemesterResult {
  semesterId: number;
  semesterNumber: number;
  semesterName: string;
  academicYear: string;
  marksList: Mark[];
  totalSubjectsInSemester: number;
  enteredSubjectsCount: number;
  passedCount: number;
  failedCount: number;
  totalCredits: number;
  earnedCredits: number;
  totalMarksObtained: number;
  totalMaxMarks: number;
  sgpa: number | null;
  complete: boolean;
}

export interface AuthTokenPayload {
  studentId: number;
  usn: string;
  email: string;
  department: string;
  role: "STUDENT" | "ADMIN";
}
