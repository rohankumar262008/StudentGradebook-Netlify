import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { Semester, StudentProfile, Subject } from "../shared/types";

interface DashboardResponse {
  student: StudentProfile;
  semesters: Semester[];
  selectedSemesterId: number;
  subjects: Subject[];
  totalSubjects: number;
  totalCredits: number;
  currentSgpa: number | null;
  overallCgpa: number | null;
  enteredMarksCount: number;
}

export function DashboardPage() {
  const { student: authStudent } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const semParam = searchParams.get("semesterId");
  const selectedSemesterId = semParam ? Number(semParam) : authStudent?.semesterId ?? 1;

  useEffect(() => {
    setLoading(true);
    setError("");
    apiRequest<DashboardResponse>(`/api/dashboard?semesterId=${selectedSemesterId}`)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard."))
      .finally(() => setLoading(false));
  }, [selectedSemesterId]);

  const student = data?.student ?? authStudent;
  const initial = student?.name ? student.name.charAt(0).toUpperCase() : "S";

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        {error && <div className="alert alert-danger">{error}</div>}

        <section className="welcome-banner">
          <div>
            <h1>Welcome back, {student?.name}!</h1>
            <div className="welcome-meta">
              <span className="welcome-chip">
                <strong>USN:</strong> {student?.usn}
              </span>
              <span className="welcome-chip">{student?.department}</span>
              <span className="welcome-chip">{student?.semesterName}</span>
            </div>
          </div>
          <div className="profile-pill">
            <div className="avatar">{initial}</div>
            <div>
              <div style={{ fontWeight: 600, fontSize: "0.94rem" }}>{student?.name}</div>
              <div style={{ fontSize: "0.8rem", opacity: 0.88 }}>{student?.email}</div>
            </div>
          </div>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Current Semester</span>
              <span className="stat-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </span>
            </div>
            <div className="stat-value" style={{ fontSize: "1.32rem" }}>
              {student?.semesterName}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Total Subjects</span>
              <span className="stat-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                </svg>
              </span>
            </div>
            <div className="stat-value">{data?.totalSubjects ?? 0}</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Total Credits</span>
              <span className="stat-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="7" />
                  <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
                </svg>
              </span>
            </div>
            <div className="stat-value">{data?.totalCredits ?? 0}</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">SGPA (Sem {data?.selectedSemesterId ?? selectedSemesterId})</span>
              <span className="stat-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
              </span>
            </div>
            {data?.currentSgpa !== null && data?.currentSgpa !== undefined ? (
              <div className="stat-value">{data.currentSgpa.toFixed(2)}</div>
            ) : (
              <div className="stat-muted">Not available yet</div>
            )}
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Overall CGPA</span>
              <span className="stat-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              </span>
            </div>
            {data?.overallCgpa !== null && data?.overallCgpa !== undefined ? (
              <div className="stat-value">{data.overallCgpa.toFixed(2)}</div>
            ) : (
              <div className="stat-muted">Not available yet</div>
            )}
          </div>
        </section>

        <div className="portal-grid">
          <section className="card">
            <div className="section-header">
              <div>
                <h2>Subjects by Semester</h2>
                <p style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
                  Select a semester (1–8) to inspect configured subjects for your department.
                </p>
              </div>
              <Link to={`/student/subjects?semesterId=${selectedSemesterId}`} className="btn btn-outline btn-sm">
                Open Full View
              </Link>
            </div>

            <div className="semester-pills">
              {(data?.semesters ?? []).map((sem) => (
                <button
                  key={sem.id}
                  type="button"
                  onClick={() => setSearchParams({ semesterId: String(sem.id) })}
                  className={`sem-pill ${sem.id === selectedSemesterId ? "active" : ""}`}
                >
                  {sem.semesterName}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="empty-state">Loading subjects...</div>
            ) : data && data.subjects.length > 0 ? (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Subject Name</th>
                      <th>Credits</th>
                      <th>Semester</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.subjects.map((sub) => (
                      <tr key={sub.id}>
                        <td>
                          <span className="code-badge">{sub.subjectCode}</span>
                        </td>
                        <td>
                          <strong>{sub.subjectName}</strong>
                        </td>
                        <td>{sub.credits}</td>
                        <td>{sub.semesterName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                No subjects are configured yet for <strong>Semester {selectedSemesterId}</strong> in{" "}
                <strong>{student?.department}</strong>.
              </div>
            )}
          </section>

          <aside className="card">
            <div className="section-header" style={{ marginBottom: "0.5rem" }}>
              <h2>Recent Academic Activity</h2>
            </div>
            <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
              Live portal status for your active student session.
            </p>

            <ul className="activity-list">
              <li className="activity-item">
                <span className="activity-dot" />
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.92rem", color: "var(--navy)" }}>
                    Enrolled in {student?.semesterName}
                  </div>
                  <div style={{ fontSize: "0.83rem", color: "var(--text-muted)" }}>
                    Department: {student?.department}
                  </div>
                </div>
              </li>

              <li className="activity-item">
                <span className="activity-dot" />
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.92rem", color: "var(--navy)" }}>
                    Viewing Semester {selectedSemesterId} Catalog
                  </div>
                  <div style={{ fontSize: "0.83rem", color: "var(--text-muted)" }}>
                    {data?.totalSubjects ?? 0} subject(s) &bull; {data?.totalCredits ?? 0} total credits
                  </div>
                </div>
              </li>

              <li className="activity-item">
                <span className={`activity-dot ${(data?.enteredMarksCount ?? 0) > 0 ? "" : "pending"}`} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.92rem", color: "var(--navy)" }}>
                    Marks &amp; CGPA Evaluation
                  </div>
                  <div style={{ fontSize: "0.83rem", color: "var(--text-muted)" }}>
                    {(data?.enteredMarksCount ?? 0) > 0 ? (
                      <>
                        {data?.enteredMarksCount} subject mark(s) recorded.{" "}
                        <Link to="/student/results" style={{ color: "var(--primary)", fontWeight: 600 }}>
                          View Results
                        </Link>
                      </>
                    ) : (
                      <>
                        No marks entered yet.{" "}
                        <Link to="/student/marks" style={{ color: "var(--primary)", fontWeight: 600 }}>
                          Enter Marks
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </li>
            </ul>
          </aside>
        </div>
      </main>
    </div>
  );
}
