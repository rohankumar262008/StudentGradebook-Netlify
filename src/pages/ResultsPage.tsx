import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { apiRequest } from "../lib/api";
import type { GradeConfig, SemesterResult, StudentProfile } from "../shared/types";

interface ResultsResponse {
  student: StudentProfile;
  semesterResults: SemesterResult[];
  overallCgpa: number | null;
  totalEnteredSubjects: number;
  totalPassed: number;
  totalFailed: number;
  totalEarnedCredits: number;
  gradeScale: GradeConfig[];
}

export function ResultsPage() {
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<ResultsResponse>("/api/results")
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load results."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        {data?.student && (
          <div className="print-only-header">
            <h2 style={{ color: "var(--navy)" }}>Academic Grade Report &amp; CGPA Statement</h2>
            <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
              <strong>Student:</strong> {data.student.name} &nbsp;|&nbsp;{" "}
              <strong>USN:</strong> {data.student.usn} &nbsp;|&nbsp;{" "}
              <strong>Department:</strong> {data.student.department}
            </p>
          </div>
        )}

        <div className="section-header">
          <div>
            <h1>Results &amp; CGPA Report</h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.94rem" }}>
              KSIT Autonomous UG Academic Regulations (2025–26 Batch) &bull; Credit-weighted SGPA &amp; Cumulative CGPA
            </p>
          </div>

          <div className="action-group no-print">
            <Link to="/student/marks" className="btn btn-outline btn-sm">
              Update Marks
            </Link>
            {data && data.semesterResults.length > 0 && (
              <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
                Print Marksheet
              </button>
            )}
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Cumulative CGPA</span>
            </div>
            {data?.overallCgpa !== null && data?.overallCgpa !== undefined ? (
              <div className="stat-value">{data.overallCgpa.toFixed(2)}</div>
            ) : (
              <div className="stat-muted">Not available yet</div>
            )}
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Subjects Evaluated</span>
            </div>
            <div className="stat-value">{data?.totalEnteredSubjects ?? 0}</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Passed / Failed</span>
            </div>
            <div className="stat-value" style={{ fontSize: "1.35rem" }}>
              <span style={{ color: "var(--success)" }}>{data?.totalPassed ?? 0}</span>{" "}
              <span style={{ color: "var(--text-muted)", fontSize: "1rem" }}>/</span>{" "}
              <span style={{ color: "var(--danger)" }}>{data?.totalFailed ?? 0}</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Earned Credits</span>
            </div>
            <div className="stat-value">{data?.totalEarnedCredits ?? 0}</div>
          </div>
        </section>

        {loading ? (
          <div className="empty-state">Calculating results...</div>
        ) : data && data.semesterResults.length > 0 ? (
          <>
            <section className="card" style={{ marginBottom: "1.5rem" }}>
              <div className="section-header" style={{ marginBottom: "0.5rem" }}>
                <div>
                  <h2>Semester SGPA Overview</h2>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
                    Credit-weighted SGPA (0.00 – 10.00 scale) across semesters with recorded marks.
                  </p>
                </div>
              </div>

              <div className="sgpa-chart">
                {data.semesterResults.map((sr) => {
                  const pctHeight = sr.sgpa !== null ? sr.sgpa * 10 : 0;
                  return (
                    <div key={sr.semesterId} className="sgpa-bar-col">
                      <div className="sgpa-bar-val">{sr.sgpa !== null ? sr.sgpa.toFixed(2) : "--"}</div>
                      <div className="sgpa-bar-track">
                        <div className="sgpa-bar-fill" style={{ height: `${pctHeight}%` }} />
                      </div>
                      <div className="sgpa-bar-lbl">Sem {sr.semesterNumber}</div>
                    </div>
                  );
                })}
              </div>
            </section>

            {data.semesterResults.map((sr) => (
              <section key={sr.semesterId} className="card" style={{ marginBottom: "1.5rem" }}>
                <div className="section-header">
                  <div>
                    <h2>
                      {sr.semesterName} ({sr.academicYear})
                    </h2>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
                      Marks Entered: <strong>{sr.enteredSubjectsCount} / {sr.totalSubjectsInSemester}</strong> &bull;{" "}
                      Total Marks: <strong>{sr.totalMarksObtained} / {sr.totalMaxMarks}</strong> &bull;{" "}
                      Credits Earned: <strong>{sr.earnedCredits} / {sr.totalCredits}</strong>
                    </p>
                  </div>

                  <div className="action-group">
                    {sr.complete ? (
                      <span className="badge-pass">Finalized</span>
                    ) : (
                      <span className="badge-pending">Incomplete Marks</span>
                    )}
                    <span className="code-badge" style={{ fontSize: "0.92rem", padding: "0.35rem 0.75rem" }}>
                      SGPA: {sr.sgpa !== null ? sr.sgpa.toFixed(2) : "N/A"}
                    </span>
                  </div>
                </div>

                {!sr.complete && (
                  <div className="alert alert-warning no-print" style={{ marginBottom: "1rem" }}>
                    Marks for {Math.max(0, sr.totalSubjectsInSemester - sr.enteredSubjectsCount)} subject(s) in this
                    semester are still pending. SGPA and CGPA cannot be finalized until all semester subjects are entered.
                  </div>
                )}

                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Subject Name</th>
                        <th>Credits</th>
                        <th>CIE</th>
                        <th>SEE</th>
                        <th>Total</th>
                        <th>%</th>
                        <th>Grade</th>
                        <th>Points</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sr.marksList.map((m) => (
                        <tr key={m.subjectId}>
                          <td>
                            <span className="code-badge">{m.subjectCode}</span>
                          </td>
                          <td>
                            <strong>{m.subjectName}</strong>
                          </td>
                          <td>{m.credits}</td>
                          <td>
                            {m.internalMarks} / {m.maxInternal}
                          </td>
                          <td>
                            {m.externalMarks} / {m.maxExternal}
                          </td>
                          <td>
                            <strong>{m.totalMarks}</strong> / {m.maxMarks}
                          </td>
                          <td>{m.percentage !== null ? `${m.percentage.toFixed(2)}%` : "--"}</td>
                          <td>
                            <span className={`grade-pill ${m.gradeLetter === "F" ? "grade-f" : ""}`}>
                              {m.gradeLetter}
                            </span>
                          </td>
                          <td>
                            <strong>{m.gradePoint !== null ? m.gradePoint.toFixed(2) : "0.00"}</strong>
                          </td>
                          <td>
                            {m.status === "PASS" ? (
                              <span className="badge-pass">PASS</span>
                            ) : (
                              <span className="badge-fail">FAIL</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </>
        ) : (
          <section className="card" style={{ marginBottom: "1.5rem" }}>
            <div className="empty-state">
              <h3 style={{ color: "var(--navy)", marginBottom: "0.45rem" }}>No Marks Recorded Yet</h3>
              <p style={{ marginBottom: "1rem" }}>
                Enter your Internal (CIE) and External (SEE) marks in Marks Management to calculate your grades, SGPA, and CGPA.
              </p>
              <Link to="/student/marks" className="btn btn-primary btn-sm">
                Go to Marks Management
              </Link>
            </div>
          </section>
        )}

        <section className="card no-print">
          <div className="section-header" style={{ marginBottom: "0.75rem" }}>
            <div>
              <h3 style={{ color: "var(--navy)" }}>KSIT Grading Scale &amp; Passing Rules (2025–26 Batch)</h3>
              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                Standard CIE + SEE courses require minimum 40% CIE (20/50), 36% SEE (18/50), and 40% combined (40/100).
              </p>
            </div>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Grade</th>
                  <th>Percentage Range</th>
                  <th>Grade Points</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {(data?.gradeScale ?? []).map((gc) => (
                  <tr key={gc.gradeLetter}>
                    <td>
                      <span className={`grade-pill ${gc.passing ? "" : "grade-f"}`}>{gc.gradeLetter}</span>
                    </td>
                    <td>
                      {gc.minPercentage.toFixed(2)}% – {gc.maxPercentage.toFixed(2)}%
                    </td>
                    <td>
                      <strong>{gc.gradePoint.toFixed(2)}</strong>
                    </td>
                    <td>{gc.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
