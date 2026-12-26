import { describe, expect, it, vi } from "vitest";
import { runHealthResponse } from "../../../netlify/functions/health";
import { logServerError, sanitizeDiagnosticMessage } from "../diagnostics";

describe("Safe diagnostics & health check", () => {
  it("redacts tokens and credentials in diagnostic messages", () => {
    const raw = "Failed with Bearer abc.def.ghi and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig";
    const sanitized = sanitizeDiagnosticMessage(raw);
    expect(sanitized).not.toContain("abc.def.ghi");
    expect(sanitized).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(sanitized).toContain("[REDACTED]");
    expect(sanitized).toContain("[REDACTED_TOKEN]");
  });

  it("logs function name, code, and sanitized message without throwing", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logServerError("auth-login", "find_student", { code: "42P01", message: "relation students does not exist" });
    expect(spy).toHaveBeenCalledWith(
      '[auth-login] stage=find_student code=42P01 message="relation students does not exist"'
    );
    spy.mockRestore();
  });

  it("returns HTTP 200 when semesters query succeeds", async () => {
    const res = await runHealthResponse(async () => ({ error: null }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("UP");
    expect(body.database).toBe("CONNECTED");
    expect(body.supabaseConfigured).toBe(true);
  });

  it("returns HTTP 503 without leaking internal details when database query fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await runHealthResponse(async () => ({
      error: { code: "42P01", message: "relation public.semesters does not exist" }
    }));
    expect(res.status).toBe(503);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("DOWN");
    expect(body.database).toBe("UNAVAILABLE");
    expect(JSON.stringify(body)).not.toContain("42P01");
    expect(JSON.stringify(body)).not.toContain("semesters");
    spy.mockRestore();
  });

  it("returns HTTP 503 when connectivity check throws", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await runHealthResponse(async () => {
      throw new Error("Missing SUPABASE_URL");
    });
    expect(res.status).toBe(503);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("DOWN");
    expect(JSON.stringify(body)).not.toContain("SUPABASE_URL");
    spy.mockRestore();
  });
});
