import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { apiRequest } from "../lib/api";
import type { StudentProfile } from "../shared/types";

interface AuthContextValue {
  student: StudentProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    usn: string;
    email: string;
    department: string;
    semesterId: number;
    password: string;
    confirmPassword: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<{ student: StudentProfile }>("/api/auth-me");
      setStudent(data.student);
    } catch {
      setStudent(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ student: StudentProfile }>("/api/auth-login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    setStudent(data.student);
  };

  const register = async (payload: {
    name: string;
    usn: string;
    email: string;
    department: string;
    semesterId: number;
    password: string;
    confirmPassword: string;
  }) => {
    await apiRequest("/api/auth-register", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  };

  const logout = async () => {
    await apiRequest("/api/auth-logout", { method: "POST" });
    setStudent(null);
  };

  return (
    <AuthContext.Provider value={{ student, loading, login, register, logout, refreshAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
