import { describe, expect, it } from "vitest";
import {
  isValidDepartment,
  isValidEmail,
  isValidName,
  isValidPassword,
  isValidSemesterId,
  isValidUsn,
  normalizeEmail,
  normalizeSubjectCode,
  normalizeUsn,
  trimToNull
} from "../validation";

describe("Validation and normalization helpers", () => {
  it("validates names, USNs, emails, passwords, departments, and semesters", () => {
    expect(trimToNull("  ")).toBeNull();
    expect(trimToNull("  Rohan  ")).toBe("Rohan");
    expect(isValidName("Rohan Kumar")).toBe(true);
    expect(isValidName("A")).toBe(false);
    expect(isValidUsn("1RV23CS001")).toBe(true);
    expect(isValidUsn("ab")).toBe(false);
    expect(isValidEmail("student@college.edu")).toBe(true);
    expect(isValidEmail("bad-email")).toBe(false);
    expect(isValidPassword("secret123")).toBe(true);
    expect(isValidPassword("12345")).toBe(false);
    expect(isValidDepartment("Computer Science")).toBe(true);
    expect(isValidDepartment("Astrophysics")).toBe(false);
    expect(isValidSemesterId(3)).toBe(true);
    expect(isValidSemesterId(9)).toBe(false);
  });

  it("normalizes USN, email, and subject codes preserving underscores without wildcard ambiguity", () => {
    expect(normalizeUsn("  1rv_23_cs01 ")).toBe("1RV_23_CS01");
    expect(isValidUsn("1rv_23_cs01")).toBe(true);

    expect(normalizeEmail("  Student_One@College.EDU ")).toBe("student_one@college.edu");
    expect(isValidEmail("Student_One@College.EDU")).toBe(true);

    expect(normalizeSubjectCode("  21cs_31 ")).toBe("21CS_31");
  });
});
