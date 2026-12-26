import Decimal from "decimal.js";
import type { GradeConfig, Mark, Subject } from "./types";

const RoundHalfUpDecimal = Decimal.clone({ rounding: Decimal.ROUND_HALF_UP });

function round2(value: Decimal): number {
  return Number(value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2));
}

/**
 * Checks KSIT CIE, SEE, and combined passing thresholds scaled to each subject's max marks.
 * - Minimum CIE: 40% of maxInternal (20/50)
 * - Minimum SEE: 36% of maxExternal (18/50) when maxExternal > 0
 * - Minimum Combined: passMarks (40/100)
 */
export function meetsPassingCriteria(
  maxInternal: number,
  maxExternal: number,
  passMarks: number,
  internalMarks: number,
  externalMarks: number,
  totalMarks: number
): boolean {
  const minCie = maxInternal > 0 ? Math.ceil(maxInternal * 0.4) : 0;
  const minSee = maxExternal > 0 ? Math.ceil(maxExternal * 0.36) : 0;

  return internalMarks >= minCie && externalMarks >= minSee && totalMarks >= passMarks;
}

/**
 * Re-evaluates an existing Mark in place so totalMarks, percentage, status,
 * gradeLetter, and gradePoint always agree with KSIT 2025-26 regulations.
 */
export function evaluateInPlace(mark: Mark, scale: GradeConfig[]): void {
  if (!mark.hasMarks || mark.internalMarks === null || mark.externalMarks === null) {
    return;
  }

  const internalMarks = mark.internalMarks;
  const externalMarks = mark.externalMarks;
  const total = internalMarks + externalMarks;
  mark.totalMarks = total;

  let percentage = new RoundHalfUpDecimal(0);
  if (mark.maxMarks > 0) {
    percentage = new RoundHalfUpDecimal(total)
      .times(100)
      .dividedBy(mark.maxMarks)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  }
  mark.percentage = Number(percentage.toFixed(2));

  const passed = meetsPassingCriteria(
    mark.maxInternal,
    mark.maxExternal,
    mark.passMarks,
    internalMarks,
    externalMarks,
    total
  );

  if (!passed) {
    mark.status = "FAIL";
    mark.gradeLetter = "F";
    mark.gradePoint = 0;
    return;
  }

  // Sort descending by minPercentage to ensure deterministic matching
  const sortedScale = [...scale].sort((a, b) => b.minPercentage - a.minPercentage);
  let letter = "P";
  let points = 4;

  for (const gc of sortedScale) {
    if (gc.passing && percentage.greaterThanOrEqualTo(gc.minPercentage)) {
      letter = gc.gradeLetter;
      points = round2(new RoundHalfUpDecimal(gc.gradePoint));
      break;
    }
  }

  mark.status = "PASS";
  mark.gradeLetter = letter;
  mark.gradePoint = points;
}

/**
 * Evaluates a subject mark entry and returns a populated Mark object.
 */
export function evaluateSubjectMark(
  subject: Subject,
  internalMarks: number,
  externalMarks: number,
  scale: GradeConfig[]
): Mark {
  const evaluated: Mark = {
    subjectId: subject.id,
    semesterId: subject.semesterId,
    subjectCode: subject.subjectCode,
    subjectName: subject.subjectName,
    semesterName: subject.semesterName,
    credits: subject.credits,
    maxInternal: subject.maxInternal,
    maxExternal: subject.maxExternal,
    maxMarks: subject.maxMarks,
    passMarks: subject.passMarks,
    internalMarks,
    externalMarks,
    totalMarks: null,
    percentage: null,
    gradeLetter: null,
    gradePoint: null,
    status: null,
    hasMarks: true
  };

  evaluateInPlace(evaluated, scale);
  return evaluated;
}

/**
 * Calculates SGPA = Sum(Course Credits * Grade Points) / Sum(Eligible Course Credits).
 * Includes failed credit courses in denominator with 0 grade points.
 * Excludes non-credit mandatory courses (credits <= 0).
 */
export function calculateSgpa(marks: Mark[]): number | null {
  if (!marks || marks.length === 0) {
    return null;
  }

  let totalWeightedPoints = new RoundHalfUpDecimal(0);
  let totalEligibleCredits = new RoundHalfUpDecimal(0);

  for (const m of marks) {
    if (!m.hasMarks || m.credits <= 0) {
      continue;
    }
    const credits = new RoundHalfUpDecimal(m.credits);
    const gp =
      m.status === "PASS" && m.gradePoint !== null
        ? new RoundHalfUpDecimal(m.gradePoint)
        : new RoundHalfUpDecimal(0);

    totalWeightedPoints = totalWeightedPoints.plus(credits.times(gp));
    totalEligibleCredits = totalEligibleCredits.plus(credits);
  }

  if (totalEligibleCredits.lessThanOrEqualTo(0)) {
    return null;
  }

  return round2(totalWeightedPoints.dividedBy(totalEligibleCredits));
}

/**
 * Calculates cumulative CGPA across completed/entered semesters:
 * - Uses latest eligible result per subject
 * - Excludes failed courses and non-credit mandatory courses (credits <= 0)
 * - Never averages semester SGPAs directly
 */
export function calculateCgpa(allMarks: Mark[]): number | null {
  if (!allMarks || allMarks.length === 0) {
    return null;
  }

  const latestBySubject = new Map<number, Mark>();
  for (const m of allMarks) {
    if (m.hasMarks) {
      latestBySubject.set(m.subjectId, m);
    }
  }

  let totalWeightedPoints = new RoundHalfUpDecimal(0);
  let totalPassedCredits = new RoundHalfUpDecimal(0);

  for (const m of latestBySubject.values()) {
    if (m.credits <= 0) {
      continue;
    }
    if (m.status !== "PASS" || m.gradePoint === null || m.gradePoint <= 0) {
      continue;
    }
    const credits = new RoundHalfUpDecimal(m.credits);
    const gp = new RoundHalfUpDecimal(m.gradePoint);
    totalWeightedPoints = totalWeightedPoints.plus(credits.times(gp));
    totalPassedCredits = totalPassedCredits.plus(credits);
  }

  if (totalPassedCredits.lessThanOrEqualTo(0)) {
    return null;
  }

  return round2(totalWeightedPoints.dividedBy(totalPassedCredits));
}
