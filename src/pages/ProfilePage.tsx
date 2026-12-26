import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";

export function ProfilePage() {
  const { student } = useAuth();
  const initial = student?.name ? student.name.charAt(0).toUpperCase() : "S";

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <div className="section-header">
          <div>
            <h1>My Profile</h1>
            <p style={{ color: "var(--text-muted)", fontSize: "0.94rem" }}>
              Official university account &amp; enrollment details
            </p>
          </div>
        </div>

        <div className="card">
          <div className="profile-hero">
            <div
              className="avatar"
              style={{
                background: "linear-gradient(135deg, var(--navy), var(--primary))",
                color: "#fff",
                width: 64,
                height: 64,
                fontSize: "1.5rem"
              }}
            >
              {initial}
            </div>
            <div>
              <h2 style={{ color: "var(--navy)", marginBottom: "0.25rem" }}>{student?.name}</h2>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                <span className="code-badge">{student?.usn}</span>
                <span style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>{student?.department}</span>
              </div>
            </div>
          </div>

          <div className="profile-grid">
            <div className="profile-field">
              <div className="profile-field-label">Full Name</div>
              <div className="profile-field-value">{student?.name}</div>
            </div>
            <div className="profile-field">
              <div className="profile-field-label">Student ID / USN</div>
              <div className="profile-field-value">{student?.usn}</div>
            </div>
            <div className="profile-field">
              <div className="profile-field-label">Email Address</div>
              <div className="profile-field-value">{student?.email}</div>
            </div>
            <div className="profile-field">
              <div className="profile-field-label">Department</div>
              <div className="profile-field-value">{student?.department}</div>
            </div>
            <div className="profile-field">
              <div className="profile-field-label">Current Semester</div>
              <div className="profile-field-value">{student?.semesterName}</div>
            </div>
            <div className="profile-field">
              <div className="profile-field-label">Account Role</div>
              <div className="profile-field-value">{student?.role}</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
