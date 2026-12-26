import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { Semester, Subject } from "../shared/types";

interface SubjectsResponse {
  semesters: Semester[];
  selectedSemesterId: number;
  subjects: Subject[];
  totalCredits: number;
}

export function SubjectsPage() {
  const { student } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<SubjectsResponse | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const semParam = searchParams.get("semesterId");
  const selectedSemesterId = semParam ? Number(semParam) : student?.semesterId ?? 1;

  useEffect(() => {
    setLoading(true);
    setError("");
    apiRequest<SubjectsResponse>(`/api/subjects?semesterId=${selectedSemesterId}`)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load subjects."))
      .finally(() => setLoading(false));
  }, [selectedSemesterId]);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="section-header">
          <div>
            <h1>My Subjects</h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.94rem" }}>
              Department: <strong>{student?.department}</strong>
            </p>
          </div>

          <div className="view-toggle" aria-label="Switch subject layout">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === "table" ? "active" : ""}`}
              onClick={() => setViewMode("table")}
            >
              Table
            </button>
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === "cards" ? "active" : ""}`}
              onClick={() => setViewMode("cards")}
            >
              Cards
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <div className="card">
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
            <>
              {viewMode === "table" ? (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Subject Code</th>
                        <th>Subject Name</th>
                        <th>Credits</th>
                        <th>Semester</th>
                        <th>Max Marks (Int / Ext)</th>
                        <th>Pass Marks</th>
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
                          <td>
                            {sub.maxMarks} ({sub.maxInternal} / {sub.maxExternal})
                          </td>
                          <td>{sub.passMarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="subject-cards-grid">
                  {data.subjects.map((sub) => (
                    <div key={sub.id} className="subject-card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.65rem" }}>
                        <span className="code-badge">{sub.subjectCode}</span>
                        <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--primary)" }}>
                          {sub.credits} Credits
                        </span>
                      </div>
                      <h3 style={{ fontSize: "1rem", color: "var(--navy)", marginBottom: "0.5rem" }}>
                        {sub.subjectName}
                      </h3>
                      <div style={{ fontSize: "0.84rem", color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                        <div>{sub.semesterName}</div>
                        <div>
                          Max Marks: {sub.maxMarks} ({sub.maxInternal} Int + {sub.maxExternal} Ext)
                        </div>
                        <div>Pass Marks: {sub.passMarks}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <p style={{ marginTop: "1.15rem", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                Total Credits in Selected Semester: <strong style={{ color: "var(--navy)" }}>{data.totalCredits}</strong>
              </p>
            </>
          ) : (
            <div className="empty-state">
              No subjects found for <strong>Semester {selectedSemesterId}</strong> in{" "}
              <strong>{student?.department}</strong>.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
