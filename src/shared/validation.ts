import { DEPARTMENTS } from "./types";

const EMAIL_PATTERN = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const USN_PATTERN = /^[A-Za-z0-9_-]{3,30}$/;

export function trimToNull(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function normalizeUsn(usn: string): string {
  return usn.trim().toUpperCase();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeSubjectCode(code: string): string {
  return code.trim().toUpperCase();
}

export function isValidName(name: string | null): name is string {
  return name !== null && name.length >= 2 && name.length <= 100;
}

export function isValidUsn(usn: string | null): usn is string {
  return usn !== null && USN_PATTERN.test(usn);
}

export function isValidEmail(email: string | null): email is string {
  return email !== null && email.length <= 120 && EMAIL_PATTERN.test(email);
}

export function isValidPassword(password: unknown): password is string {
  return typeof password === "string" && password.length >= 6 && password.length <= 72;
}

export function isValidDepartment(department: string | null): department is string {
  return department !== null && (DEPARTMENTS as readonly string[]).includes(department);
}

export function isValidSemesterId(semesterId: unknown): semesterId is number {
  return typeof semesterId === "number" && Number.isInteger(semesterId) && semesterId >= 1 && semesterId <= 8;
}
