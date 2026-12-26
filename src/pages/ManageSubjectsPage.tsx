import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";
import type { Semester, Subject } from "../shared/types";

interface ManageSubjectsResponse {
  semesters: Semester[];
  subjects: Subject[];
}

export function ManageSubjectsPage() {
  const { student } = useAuth();
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [subjectCode, setSubjectCode] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [semesterId, setSemesterId] = useState(student?.semesterId ?? 1);
  const [credits, setCredits] = useState("4.0");
  const [maxInternal, setMaxInternal] = useState("50");
  const [maxExternal, setMaxExternal] = useState("50");
  const [passMarks, setPassMarks] = useState("40");
  const [saving, setSaving] = useState(false);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ManageSubjectsResponse>("/api/manage-subjects");
      setSemesters(res.semesters);
      setSubjects(res.subjects);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load subjects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  const resetForm = () => {
    setEditingId(null);
    setSubjectCode("");
    setSubjectName("");
    setSemesterId(student?.semesterId ?? 1);
    setCredits("4.0");
    setMaxInternal("50");
    setMaxExternal("50");
    setPassMarks("40");
  };

  const startEdit = (sub: Subject) => {
    setSuccessMsg("");
    setErrorMsg("");
    setEditingId(sub.id);
    setSubjectCode(sub.subjectCode);
    setSubjectName(sub.subjectName);
    setSemesterId(sub.semesterId);
    setCredits(String(sub.credits));
    setMaxInternal(String(sub.maxInternal));
    setMaxExternal(String(sub.maxExternal));
    setPassMarks(String(sub.passMarks));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");
    setSaving(true);

    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        subjectCode,
        subjectName,
        semesterId,
        credits: Number(credits),
        maxInternal: Number(maxInternal),
        maxExternal: Number(maxExternal),
        passMarks: Number(passMarks)
      };

      const res = await apiRequest<{ message: string }>("/api/manage-subjects", {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });

      setSuccessMsg(res.message);
      resetForm();
      await loadSubjects();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save subject.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sub: Subject) => {
    if (!window.confirm(`Delete ${sub.subjectCode}? Subjects with saved marks cannot be deleted.`)) {
      return;
    }
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await apiRequest<{ message: string }>(`/api/manage-subjects?subjectId=${sub.id}`, {
        method: "DELETE"
      });
      setSuccessMsg(res.message);
      if (editingId === sub.id) {
        resetForm();
      }
      await loadSubjects();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete subject.");
    }
  };

  const calculatedMax = (Number(maxInternal) || 0) + (Number(maxExternal) || 0);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="section-header">
          <div>
            <h1>Manage Subjects</h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.94rem" }}>
              Add, edit, or remove subjects for <strong>{student?.department}</strong> ({subjects.length} total subjects).
            </p>
          </div>
        </div>

        {successMsg && <div className="alert alert-success">{successMsg}</div>}
        {errorMsg && <div className="alert alert-danger">{errorMsg}</div>}

        <section className="card" style={{ marginBottom: "1.75rem" }}>
          <div className="section-header" style={{ marginBottom: "1rem" }}>
            <div>
              <h2>{editingId ? "Edit Subject" : "Add New Subject"}</h2>
              <p style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>
                Total Maximum Marks = Max CIE + Max SEE.
              </p>
            </div>
            {editingId && (
              <button type="button" onClick={resetForm} className="btn btn-outline btn-sm">
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
              <div className="form-group">
                <label htmlFor="subjectCode">Subject Code</label>
                <input
                  type="text"
                  id="subjectCode"
                  className="form-control"
                  placeholder="e.g. 25CS31"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" style={{ gridColumn: "span 2" }}>
                <label htmlFor="subjectName">Subject Name</label>
                <input
                  type="text"
                  id="subjectName"
                  className="form-control"
                  placeholder="e.g. Data Structures & Algorithms"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="semesterId">Semester</label>
                <select
                  id="semesterId"
                  className="form-control"
                  value={semesterId}
                  onChange={(e) => setSemesterId(Number(e.target.value))}
                  required
                >
                  {semesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.semesterName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="credits">Credits</label>
                <input
                  type="number"
                  id="credits"
                  className="form-control"
                  step="0.5"
                  min="0"
                  max="20"
                  value={credits}
                  onChange={(e) => setCredits(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="maxInternal">Max CIE (Internal)</label>
                <input
                  type="number"
                  id="maxInternal"
                  className="form-control"
                  min="0"
                  max="200"
                  value={maxInternal}
                  onChange={(e) => setMaxInternal(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="maxExternal">Max SEE (External)</label>
                <input
                  type="number"
                  id="maxExternal"
                  className="form-control"
                  min="0"
                  max="200"
                  value={maxExternal}
                  onChange={(e) => setMaxExternal(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="passMarks">Pass Marks (Combined)</label>
                <input
                  type="number"
                  id="passMarks"
                  className="form-control"
                  min="0"
                  max="400"
                  value={passMarks}
                  onChange={(e) => setPassMarks(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginTop: "0.5rem" }}>
              <span style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>
                Calculated Max Marks: <strong style={{ color: "var(--navy)" }}>{calculatedMax}</strong>
              </span>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Subject" : "Add Subject"}
              </button>
            </div>
          </form>
        </section>

        {loading ? (
          <div className="empty-state">Loading subjects...</div>
        ) : (
          semesters.map((sem) => {
            const semSubjects = subjects.filter((s) => s.semesterId === sem.id);
            if (semSubjects.length === 0) return null;

            return (
              <section key={sem.id} className="card" style={{ marginBottom: "1.35rem" }}>
                <div className="section-header" style={{ marginBottom: "0.85rem" }}>
                  <div>
                    <h2>{sem.semesterName}</h2>
                    <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                      {semSubjects.length} subject(s) configured
                    </p>
                  </div>
                  <Link to={`/student/marks?semesterId=${sem.id}`} className="btn btn-outline btn-sm">
                    Enter Marks
                  </Link>
                </div>

                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Subject Name</th>
                        <th>Credits</th>
                        <th>Max CIE</th>
                        <th>Max SEE</th>
                        <th>Total Max</th>
                        <th>Pass Marks</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {semSubjects.map((sub) => (
                        <tr key={sub.id}>
                          <td>
                            <span className="code-badge">{sub.subjectCode}</span>
                          </td>
                          <td>
                            <strong>{sub.subjectName}</strong>
                          </td>
                          <td>{sub.credits}</td>
                          <td>{sub.maxInternal}</td>
                          <td>{sub.maxExternal}</td>
                          <td>
                            <strong>{sub.maxMarks}</strong>
                          </td>
                          <td>{sub.passMarks}</td>
                          <td>
                            <div className="action-group">
                              <button type="button" onClick={() => startEdit(sub)} className="btn btn-outline btn-sm">
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(sub)}
                                className="btn btn-danger-outline btn-sm"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })
        )}
      </main>
    </div>
  );
}
