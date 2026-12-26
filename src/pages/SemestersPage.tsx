import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { Semester } from "../shared/types";

export function SemestersPage() {
  const { student } = useAuth();
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ semesters: Semester[] }>("/api/semesters")
      .then((res) => setSemesters(res.semesters))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load semesters."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="section-header">
          <div>
            <h1>Semester Details</h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.94rem" }}>
              Academic semesters (1 to 8) for <strong>{student?.department}</strong>.
            </p>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <div className="empty-state">Loading semesters...</div>
        ) : (
          <div className="stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {semesters.map((sem) => (
              <div
                key={sem.id}
                className="stat-card"
                style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "1rem" }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", marginBottom: "0.45rem" }}>
                    <span className="stat-label">{sem.academicYear}</span>
                    {sem.id === student?.semesterId && (
                      <span className="code-badge" style={{ background: "var(--success-bg)", color: "var(--success)" }}>
                        Current
                      </span>
                    )}
                  </div>
                  <div className="stat-value" style={{ fontSize: "1.32rem" }}>
                    {sem.semesterName}
                  </div>
                  <p style={{ color: "var(--text-muted)", fontSize: "0.88rem", marginTop: "0.35rem" }}>
                    {sem.subjectCount ?? 0} Subject(s) Configured
                  </p>
                </div>
                <Link to={`/student/subjects?semesterId=${sem.id}`} className="btn btn-outline btn-sm">
                  Explore Subjects
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
