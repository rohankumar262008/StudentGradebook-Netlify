import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { useAuth } from "../context/AuthContext";
import { isValidEmail } from "../shared/validation";

export function LoginPage() {
  const { student, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (student) {
    return <Navigate to="/dashboard" replace />;
  }

  const registered = searchParams.get("registered") === "true";
  const loggedOut = searchParams.get("loggedOut") === "true";
  const unauthorized = searchParams.get("unauthorized") === "true";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError("");
    setPasswordError("");
    setServerError("");

    let valid = true;
    if (!isValidEmail(email.trim())) {
      setEmailError("Please enter a valid email address.");
      valid = false;
    }
    if (!password) {
      setPasswordError("Please enter your password.");
      valid = false;
    }
    if (!valid) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <nav className="navbar">
        <Link to="/" className="brand">
          <BrandMark />
        </Link>
        <div className="nav-links">
          <Link to="/register" className="btn btn-primary">
            Register
          </Link>
        </div>
      </nav>

      <div className="auth-wrapper">
        <div className="auth-split auth-split-compact">
          <aside className="auth-aside">
            <div>
              <h2>University Student Portal</h2>
              <p>Sign in to view your semester subjects, enter marks, and track your SGPA and CGPA.</p>
              <ul className="auth-aside-list">
                <li>&#10003; Real-time Supabase subject catalog</li>
                <li>&#10003; KSIT 2025–26 SGPA &amp; CGPA engine</li>
                <li>&#10003; BCrypt + HttpOnly JWT security</li>
              </ul>
            </div>
            <div style={{ fontSize: "0.82rem", opacity: 0.78 }}>
              Student Gradebook &amp; CGPA Evaluation System
            </div>
          </aside>

          <div className="auth-card">
            <div className="auth-header">
              <h2>Welcome Back</h2>
              <p>Sign in with your registered email and password</p>
            </div>

            {registered && (
              <div className="alert alert-success">
                Registration successful! Please sign in with your credentials.
              </div>
            )}
            {loggedOut && (
              <div className="alert alert-success">You have been securely logged out.</div>
            )}
            {unauthorized && (
              <div className="alert alert-warning">
                Please sign in to access your student dashboard.
              </div>
            )}
            {serverError && <div className="alert alert-danger">{serverError}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input
                  type="email"
                  id="email"
                  className={`form-control ${emailError ? "is-invalid" : ""}`}
                  placeholder="student@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {emailError && <div className="field-error">{emailError}</div>}
              </div>

              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  className={`form-control ${passwordError ? "is-invalid" : ""}`}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {passwordError && <div className="field-error">{passwordError}</div>}
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? "Signing In..." : "Sign In to Portal"}
              </button>
            </form>

            <div className="auth-footer">
              New student? <Link to="/register">Create an account</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
