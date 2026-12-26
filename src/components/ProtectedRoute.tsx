import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { student, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ padding: "4rem", textAlign: "center", color: "var(--text-muted)" }}>
        Verifying student session...
      </div>
    );
  }

  if (!student) {
    return <Navigate to="/login?unauthorized=true" replace />;
  }

  return <>{children}</>;
}
