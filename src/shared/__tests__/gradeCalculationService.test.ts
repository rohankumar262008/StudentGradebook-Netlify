import { describe, expect, it } from "vitest";
import {
  calculateCgpa,
  calculateSgpa,
  evaluateSubjectMark
} from "../gradeCalculationService";
import type { GradeConfig, Mark, Subject } from "../types";

const KSIT_SCALE: GradeConfig[] = [
  { gradeLetter: "O", minPercentage: 90, maxPercentage: 100, gradePoint: 10, description: "Outstanding", passing: true },
  { gradeLetter: "A+", minPercentage: 80, maxPercentage: 89.99, gradePoint: 9, description: "Excellent", passing: true },
  { gradeLetter: "A", minPercentage: 70, maxPercentage: 79.99, gradePoint: 8, description: "Very Good", passing: true },
  { gradeLetter: "B+", minPercentage: 60, maxPercentage: 69.99, gradePoint: 7, description: "Good", passing: true },
  { gradeLetter: "B", minPercentage: 55, maxPercentage: 59.99, gradePoint: 6, description: "Above Average", passing: true },
  { gradeLetter: "C", minPercentage: 50, maxPercentage: 54.99, gradePoint: 5, description: "Average", passing: true },
  { gradeLetter: "P", minPercentage: 40, maxPercentage: 49.99, gradePoint: 4, description: "Pass", passing: true },
  { gradeLetter: "F", minPercentage: 0, maxPercentage: 39.99, gradePoint: 0, description: "Fail", passing: false }
];

function makeSubject(
  id: number,
  code: string,
  credits: number,
  maxInternal = 50,
  maxExternal = 50,
  maxMarks = 100,
  passMarks = 40,
  semesterId = 3
): Subject {
  return {
    id,
    subjectCode: code,
    subjectName: code,
    department: "Computer Science",
    semesterId,
    credits,
    maxInternal,
    maxExternal,
    maxMarks,
    passMarks
  };
}

describe("GradeCalculationService (KSIT 2025-26)", () => {
  it("marks CIE failure as FAIL / F / 0.00 despite total marks above 40", () => {
    const ds = makeSubject(1, "21CS31", 4.0);
    const m = evaluateSubjectMark(ds, 16, 49, KSIT_SCALE);

    expect(m.totalMarks).toBe(65);
    expect(m.percentage).toBe(65);
    expect(m.status).toBe("FAIL");
    expect(m.gradeLetter).toBe("F");
    expect(m.gradePoint).toBe(0);
  });

  it("marks SEE failure as FAIL / F / 0.00", () => {
    const sub = makeSubject(2, "21CS32", 4.0);
    const m = evaluateSubjectMark(sub, 40, 15, KSIT_SCALE);

    expect(m.totalMarks).toBe(55);
    expect(m.status).toBe("FAIL");
    expect(m.gradeLetter).toBe("F");
    expect(m.gradePoint).toBe(0);
  });

  it("marks combined marks failure as FAIL / F / 0.00", () => {
    const sub = makeSubject(3, "21CS33", 3.0);
    const m = evaluateSubjectMark(sub, 20, 19, KSIT_SCALE);

    expect(m.totalMarks).toBe(39);
    expect(m.status).toBe("FAIL");
    expect(m.gradeLetter).toBe("F");
    expect(m.gradePoint).toBe(0);
  });

  it("computes weighted SGPA including failed credits in denominator with 0 points (89/17 = 5.24)", () => {
    const sem3: Mark[] = [
      evaluateSubjectMark(makeSubject(1, "21CS31", 4.0), 16, 49, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(2, "21CS32", 4.0), 35, 40, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(3, "21CS33", 3.0), 30, 32, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(4, "21CS34", 3.0), 26, 30, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(5, "21MAT31", 3.0), 28, 30, KSIT_SCALE)
    ];

    expect(calculateSgpa(sem3)).toBe(5.24);
  });

  it("computes passed/failed counts (4/1) and excludes failed course from earned credits (13.0)", () => {
    const sem3: Mark[] = [
      evaluateSubjectMark(makeSubject(1, "21CS31", 4.0), 16, 49, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(2, "21CS32", 4.0), 35, 40, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(3, "21CS33", 3.0), 30, 32, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(4, "21CS34", 3.0), 26, 30, KSIT_SCALE),
      evaluateSubjectMark(makeSubject(5, "21MAT31", 3.0), 28, 30, KSIT_SCALE)
    ];

    let passed = 0;
    let failed = 0;
    let earnedCredits = 0;
    for (const m of sem3) {
      if (m.status === "PASS") {
        passed++;
        earnedCredits += m.credits;
      } else {
        failed++;
      }
    }

    expect(passed).toBe(4);
    expect(failed).toBe(1);
    expect(earnedCredits).toBe(13);
  });

  it("computes CGPA across multiple semesters using latest passed credit courses (90/11 = 8.18)", () => {
    const s3Fail = evaluateSubjectMark(makeSubject(1, "21CS31", 4.0, 50, 50, 100, 40, 3), 16, 49, KSIT_SCALE);
    const s3Pass = evaluateSubjectMark(makeSubject(2, "21CS32", 4.0, 50, 50, 100, 40, 3), 35, 40, KSIT_SCALE);
    const s4Pass = evaluateSubjectMark(makeSubject(10, "21CS41", 3.0, 50, 50, 100, 40, 4), 45, 46, KSIT_SCALE);
    const s4NonCredit = evaluateSubjectMark(makeSubject(11, "21MC41", 0.0, 50, 50, 100, 40, 4), 48, 45, KSIT_SCALE);
    const s3RepeatPass = evaluateSubjectMark(makeSubject(1, "21CS31", 4.0, 50, 50, 100, 40, 3), 32, 33, KSIT_SCALE);

    const cgpa = calculateCgpa([s3Fail, s3Pass, s4Pass, s4NonCredit, s3RepeatPass]);
    expect(cgpa).toBe(8.18);
  });

  it("rounds HALF_UP to match Java BigDecimal", () => {
    // 10/11 = 0.909... ; 55/100 -> B, test HALF_UP boundary: 1/6 = 0.1666 -> 0.17, 1/8 = 0.125 -> 0.13
    const s1 = evaluateSubjectMark(makeSubject(1, "S1", 3.5), 40, 40, KSIT_SCALE); // A+ (9)
    const s2 = evaluateSubjectMark(makeSubject(2, "S2", 2.5), 35, 35, KSIT_SCALE); // A (8)
    // (3.5*9 + 2.5*8) / 6 = (31.5 + 20) / 6 = 51.5 / 6 = 8.5833 -> 8.58
    expect(calculateSgpa([s1, s2])).toBe(8.58);
  });
});
