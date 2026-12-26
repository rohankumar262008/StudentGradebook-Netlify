import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { BrandMark } from "../components/BrandMark";
import { useAuth } from "../context/AuthContext";
import { DEPARTMENTS } from "../shared/types";
import { isValidEmail, isValidName, isValidPassword, isValidUsn } from "../shared/validation";

export function RegisterPage() {
  const { student, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [usn, setUsn] = useState("");
  const [semesterId, setSemesterId] = useState(1);
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (student) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError("");
    const nextErrors: Record<string, string> = {};

    if (!isValidName(name.trim())) {
      nextErrors.name = "Please enter your full name (at least 2 characters).";
    }
    if (!isValidUsn(usn.trim())) {
      nextErrors.usn = "Student ID / USN must be 3-30 alphanumeric characters.";
    }
    if (!isValidEmail(email.trim())) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (!isValidPassword(password)) {
      nextErrors.password = "Password must be at least 6 characters long.";
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        usn: usn.trim(),
        email: email.trim(),
        department,
        semesterId,
        password,
        confirmPassword
      });
      navigate("/login?registered=true");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Registration failed.");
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
          <Link to="/login" className="btn btn-outline">
            Login
          </Link>
        </div>
      </nav>

      <div className="auth-wrapper">
        <div className="auth-split">
          <aside className="auth-aside">
            <div>
              <h2>Join the Student Portal</h2>
              <p>Create your academic profile to access department subjects, marks entry, and CGPA tracking.</p>
              <ul className="auth-aside-list">
                <li>&#10003; Unique USN &amp; email verification</li>
                <li>&#10003; Department-scoped subject view</li>
                <li>&#10003; Encrypted password storage</li>
              </ul>
            </div>
            <div style={{ fontSize: "0.82rem", opacity: 0.78 }}>Academic Year 2025–2026</div>
          </aside>

          <div className="auth-card">
            <div className="auth-header">
              <h2>Create Student Account</h2>
              <p>Enter your university details below</p>
            </div>

            {serverError && <div className="alert alert-danger">{serverError}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  type="text"
                  id="name"
                  className={`form-control ${errors.name ? "is-invalid" : ""}`}
                  placeholder="e.g. Rohan Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                {errors.name && <div className="field-error">{errors.name}</div>}
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="usn">Student ID / USN</label>
                  <input
                    type="text"
                    id="usn"
                    className={`form-control ${errors.usn ? "is-invalid" : ""}`}
                    placeholder="e.g. 1RV23CS001"
                    value={usn}
                    onChange={(e) => setUsn(e.target.value)}
                    required
                  />
                  {errors.usn && <div className="field-error">{errors.usn}</div>}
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
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <option key={sem} value={sem}>
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="department">Department</label>
                <select
                  id="department"
                  className="form-control"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  required
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input
                  type="email"
                  id="email"
                  className={`form-control ${errors.email ? "is-invalid" : ""}`}
                  placeholder="student@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {errors.email && <div className="field-error">{errors.email}</div>}
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="password">Password</label>
                  <input
                    type="password"
                    id="password"
                    className={`form-control ${errors.password ? "is-invalid" : ""}`}
                    placeholder="Min 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  {errors.password && <div className="field-error">{errors.password}</div>}
                </div>

                <div className="form-group">
                  <label htmlFor="confirmPassword">Confirm Password</label>
                  <input
                    type="password"
                    id="confirmPassword"
                    className={`form-control ${errors.confirmPassword ? "is-invalid" : ""}`}
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  {errors.confirmPassword && <div className="field-error">{errors.confirmPassword}</div>}
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? "Creating Account..." : "Create Account"}
              </button>
            </form>

            <div className="auth-footer">
              Already have an account? <Link to="/login">Sign in here</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
