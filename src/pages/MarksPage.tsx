import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { Mark, Semester } from "../shared/types";

interface MarksResponse {
  semesters: Semester[];
  selectedSemesterId: number;
  subjectMarks: Mark[];
  enteredCount: number;
  passedCount: number;
  failedCount: number;
}

export function MarksPage() {
  const { student } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<MarksResponse | null>(null);
  const [inputs, setInputs] = useState<Record<number, { internal: string; external: string }>>({});
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const semParam = searchParams.get("semesterId");
  const selectedSemesterId = semParam ? Number(semParam) : student?.semesterId ?? 1;

  const loadMarks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<MarksResponse>(`/api/marks?semesterId=${selectedSemesterId}`);
      setData(res);
      const nextInputs: Record<number, { internal: string; external: string }> = {};
      for (const m of res.subjectMarks) {
        nextInputs[m.subjectId] = {
          internal: m.hasMarks && m.internalMarks !== null ? String(m.internalMarks) : "",
          external: m.hasMarks && m.externalMarks !== null ? String(m.externalMarks) : ""
        };
      }
      setInputs(nextInputs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load marks.");
    } finally {
      setLoading(false);
    }
  }, [selectedSemesterId]);

  useEffect(() => {
    void loadMarks();
  }, [loadMarks]);

  const handleSave = async (item: Mark) => {
    setSuccessMsg("");
    setErrorMsg("");
    const rowInput = inputs[item.subjectId] ?? { internal: "", external: "" };
    try {
      const res = await apiRequest<{ message: string }>("/api/marks", {
        method: "POST",
        body: JSON.stringify({
          subjectId: item.subjectId,
          internalMarks: rowInput.internal === "" ? "" : Number(rowInput.internal),
          externalMarks: rowInput.external === "" ? "" : Number(rowInput.external)
        })
      });
      setSuccessMsg(res.message);
      await loadMarks();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save marks.");
    }
  };

  const handleDelete = async (item: Mark) => {
    if (!window.confirm(`Delete saved marks for ${item.subjectCode}?`)) return;
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await apiRequest<{ message: string }>(`/api/marks?subjectId=${item.subjectId}`, {
        method: "DELETE"
      });
      setSuccessMsg(res.message);
      await loadMarks();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete marks.");
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="section-header">
          <div>
            <h1>Marks Management</h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.94rem" }}>
              Enter and manage your Internal &amp; External marks for <strong>{student?.department}</strong>.
            </p>
          </div>
        </div>

        {successMsg && <div className="alert alert-success">{successMsg}</div>}
        {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Selected Semester</span>
            </div>
            <div className="stat-value" style={{ fontSize: "1.32rem" }}>
              Semester {selectedSemesterId}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Marks Recorded</span>
            </div>
            <div className="stat-value">
              {data?.enteredCount ?? 0} / {data?.subjectMarks.length ?? 0}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Passed Subjects</span>
            </div>
            <div className="stat-value" style={{ color: "var(--success)" }}>
              {data?.passedCount ?? 0}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Failed Subjects</span>
            </div>
            <div className="stat-value" style={{ color: "var(--danger)" }}>
              {data?.failedCount ?? 0}
            </div>
          </div>
        </section>

        <section className="card">
          <div className="semester-pills">
            {(data?.semesters ?? []).map((sem) => (
              <button
                key={sem.id}
                type="button"
                onClick={() => {
                  setSuccessMsg("");
                  setErrorMsg("");
                  setSearchParams({ semesterId: String(sem.id) });
                }}
                className={`sem-pill ${sem.id === selectedSemesterId ? "active" : ""}`}
              >
                {sem.semesterName}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="empty-state">Loading subjects and marks...</div>
          ) : data && data.subjectMarks.length > 0 ? (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Internal (Max)</th>
                    <th>External (Max)</th>
                    <th>Total / Max</th>
                    <th>Pass Marks</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.subjectMarks.map((item) => {
                    const row = inputs[item.subjectId] ?? { internal: "", external: "" };
                    const intNum = row.internal === "" ? null : Number(row.internal);
                    const extNum = row.external === "" ? null : Number(row.external);
                    const intInvalid = intNum !== null && (Number.isNaN(intNum) || intNum < 0 || intNum > item.maxInternal);
                    const extInvalid = extNum !== null && (Number.isNaN(extNum) || extNum < 0 || extNum > item.maxExternal);
                    const liveTotal =
                      intNum !== null && extNum !== null && !Number.isNaN(intNum) && !Number.isNaN(extNum)
                        ? intNum + extNum
                        : null;

                    return (
                      <tr key={item.subjectId}>
                        <td>
                          <span className="code-badge">{item.subjectCode}</span>
                          <div style={{ fontWeight: 600, color: "var(--navy)", marginTop: "0.25rem" }}>
                            {item.subjectName}
                          </div>
                        </td>

                        <td>
                          <input
                            type="number"
                            className={`mark-input ${intInvalid ? "is-invalid" : ""}`}
                            min={0}
                            max={item.maxInternal}
                            placeholder={`0-${item.maxInternal}`}
                            value={row.internal}
                            onChange={(e) =>
                              setInputs((prev) => ({
                                ...prev,
                                [item.subjectId]: { ...row, internal: e.target.value }
                              }))
                            }
                          />{" "}
                          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                            / {item.maxInternal}
                          </span>
                        </td>

                        <td>
                          <input
                            type="number"
                            className={`mark-input ${extInvalid ? "is-invalid" : ""}`}
                            min={0}
                            max={item.maxExternal}
                            placeholder={`0-${item.maxExternal}`}
                            value={row.external}
                            onChange={(e) =>
                              setInputs((prev) => ({
                                ...prev,
                                [item.subjectId]: { ...row, external: e.target.value }
                              }))
                            }
                          />{" "}
                          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                            / {item.maxExternal}
                          </span>
                        </td>

                        <td>
                          <strong
                            style={{
                              color:
                                liveTotal !== null && liveTotal > item.maxMarks
                                  ? "var(--danger)"
                                  : liveTotal !== null
                                    ? "var(--navy)"
                                    : "var(--text-muted)"
                            }}
                          >
                            {liveTotal !== null ? `${liveTotal} / ${item.maxMarks}` : `-- / ${item.maxMarks}`}
                          </strong>
                        </td>

                        <td>{item.passMarks}</td>

                        <td>
                          {item.hasMarks && item.status === "PASS" ? (
                            <span className="badge-pass">PASS</span>
                          ) : item.hasMarks && item.status === "FAIL" ? (
                            <span className="badge-fail">FAIL</span>
                          ) : (
                            <span className="badge-pending">Not Entered</span>
                          )}
                        </td>

                        <td>
                          <div className="action-group">
                            <button
                              type="button"
                              onClick={() => void handleSave(item)}
                              className="btn btn-primary btn-sm"
                            >
                              {item.hasMarks ? "Update" : "Save"}
                            </button>
                            {item.hasMarks && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(item)}
                                className="btn btn-danger-outline btn-sm"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              No subjects are configured for <strong>Semester {selectedSemesterId}</strong> in{" "}
              <strong>{student?.department}</strong>.
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
