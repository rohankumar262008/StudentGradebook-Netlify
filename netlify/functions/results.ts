import type { Config, Context } from "@netlify/functions";
import { calculateCgpa, calculateSgpa } from "../../src/shared/gradeCalculationService";
import type { Mark, SemesterResult } from "../../src/shared/types";
import { jsonError, requireAuth } from "./_lib/auth";
import {
  getAllGradeConfigs,
  getAllStudentMarks,
  getSemestersWithSubjectCount,
  getStudentProfileById
} from "./_lib/dbQueries";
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

    const [semesters, gradeScale] = await Promise.all([
      getSemestersWithSubjectCount(supabase, student.department),
      getAllGradeConfigs(supabase)
    ]);

    const allEnteredMarks = await getAllStudentMarks(supabase, student.id, gradeScale);

    const marksBySemester = new Map<number, Mark[]>();
    for (const m of allEnteredMarks) {
      const list = marksBySemester.get(m.semesterId) ?? [];
      list.push(m);
      marksBySemester.set(m.semesterId, list);
    }

    const semesterResults: SemesterResult[] = [];
    let totalPassed = 0;
    let totalFailed = 0;
    let totalEarnedCredits = 0;

    for (const sem of semesters) {
      const semMarks = marksBySemester.get(sem.id);
      if (!semMarks || semMarks.length === 0) {
        continue;
      }

      let passed = 0;
      let failed = 0;
      let obtained = 0;
      let maxTotal = 0;
      let semCredits = 0;
      let semEarnedCredits = 0;

      for (const m of semMarks) {
        obtained += m.totalMarks ?? 0;
        maxTotal += m.maxMarks;
        if (m.credits > 0) {
          semCredits += m.credits;
        }
        if (m.status === "PASS") {
          passed++;
          if (m.credits > 0) {
            semEarnedCredits += m.credits;
          }
        } else {
          failed++;
        }
      }

      const subjectCount = sem.subjectCount ?? 0;
      semesterResults.push({
        semesterId: sem.id,
        semesterNumber: sem.semesterNumber,
        semesterName: sem.semesterName,
        academicYear: sem.academicYear,
        marksList: semMarks,
        totalSubjectsInSemester: subjectCount,
        enteredSubjectsCount: semMarks.length,
        passedCount: passed,
        failedCount: failed,
        totalCredits: Number(semCredits.toFixed(1)),
        earnedCredits: Number(semEarnedCredits.toFixed(1)),
        totalMarksObtained: obtained,
        totalMaxMarks: maxTotal,
        sgpa: calculateSgpa(semMarks),
        complete: subjectCount > 0 && semMarks.length >= subjectCount
      });

      totalPassed += passed;
      totalFailed += failed;
      totalEarnedCredits += semEarnedCredits;
    }

    const overallCgpa = calculateCgpa(allEnteredMarks);

    return Response.json(
      {
        student,
        semesterResults,
        overallCgpa,
        totalEnteredSubjects: allEnteredMarks.length,
        totalPassed,
        totalFailed,
        totalEarnedCredits: Number(totalEarnedCredits.toFixed(1)),
        gradeScale
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return jsonError(500, "Unable to calculate results.");
  }
};

export const config: Config = {
  path: "/api/results"
};
