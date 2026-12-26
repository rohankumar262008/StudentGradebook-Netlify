import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../lib/api";

export function LandingPage() {
  const { student, logout } = useAuth();
  const [health, setHealth] = useState<{ status: string; supabaseConfigured: boolean } | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    apiRequest<{ status: string; supabaseConfigured: boolean }>("/api/health")
      .then((data) => setHealth(data))
      .catch(() => setHealthError(true));
  }, []);

  return (
    <>
      <nav className="navbar">
        <Link to="/" className="brand">
          <BrandMark />
        </Link>
        <div className="nav-links">
          {student ? (
            <>
              <Link to="/dashboard" className="btn btn-primary">
                Dashboard
              </Link>
              <button type="button" onClick={() => void logout()} className="btn btn-outline">
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary">
                Register
              </Link>
            </>
          )}
        </div>
      </nav>

      <main className="hero-section">
        <div>
          <div className="hero-badge">University Academic Portal</div>
          <h1>
            Student Gradebook &amp; <span>CGPA Evaluation</span> System
          </h1>
          <p>
            A unified academic portal for tracking semester subjects, managing internal and external marks,
            evaluating KSIT 2025–26 grades, and monitoring SGPA &amp; CGPA progress.
          </p>
          <div style={{ display: "flex", gap: "0.9rem", flexWrap: "wrap" }}>
            {student ? (
              <Link to="/dashboard" className="btn btn-primary">
                Open Student Portal
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary">
                  Create Student Account
                </Link>
                <Link to="/login" className="btn btn-outline">
                  Student Sign In
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <h3 style={{ color: "var(--navy)", marginBottom: "0.75rem" }}>Portal System Status</h3>
          <span className={`status-badge ${health?.supabaseConfigured && !healthError ? "status-ok" : "status-err"}`}>
            {healthError
              ? "API Unreachable"
              : health?.supabaseConfigured
                ? "Supabase Connected"
                : "Configuration Pending"}
          </span>
          <p style={{ fontSize: "0.92rem", color: "var(--text-secondary)" }}>
            {healthError
              ? "Run via netlify dev or Netlify deployment to enable serverless APIs."
              : health?.supabaseConfigured
                ? "Serverless API and Supabase PostgreSQL environment are configured."
                : "Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and JWT_SECRET in Netlify."}
          </p>
          <hr style={{ margin: "1rem 0", border: "none", borderTop: "1px solid var(--border)" }} />
          <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            <div><strong>Runtime:</strong> Netlify Functions + React</div>
            <div><strong>Database:</strong> Supabase PostgreSQL</div>
            <div><strong>Security:</strong> BCrypt + HttpOnly JWT Cookie</div>
          </div>
        </div>
      </main>

      <section className="feature-strip">
        <div className="feature-card">
          <div className="feature-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            </svg>
          </div>
          <h3>Semester &amp; Subject Hub</h3>
          <p>Browse and manage department subjects across all 8 semesters with credit weights and mark limits.</p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </div>
          <h3>SGPA &amp; CGPA Analytics</h3>
          <p>KSIT 2025–26 credit-weighted grade evaluation with CIE/SEE thresholds and printable marksheets.</p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h3>Protected Student Sessions</h3>
          <p>BCrypt password hashing, HttpOnly JWT cookies, and strict server-side student isolation.</p>
        </div>
      </section>
    </>
  );
}
