import { describe, expect, it } from "vitest";
import { validateRequestOrigin } from "../csrf";

describe("CSRF same-origin validation", () => {
  const reqUrl = "https://gradebook.netlify.app/api/marks";
  const configured = "https://gradebook.netlify.app,http://localhost:8888";

  it("allows matching Origin header", () => {
    const res = validateRequestOrigin("https://gradebook.netlify.app", null, reqUrl, configured);
    expect(res.allowed).toBe(true);
  });

  it("allows configured local dev Origin header", () => {
    const res = validateRequestOrigin("http://localhost:8888", null, reqUrl, configured);
    expect(res.allowed).toBe(true);
  });

  it("rejects cross-site Origin header", () => {
    const res = validateRequestOrigin("https://evil.example.com", null, reqUrl, configured);
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("cross-origin");
  });

  it("allows matching Referer fallback when Origin is absent", () => {
    const res = validateRequestOrigin(null, "https://gradebook.netlify.app/student/marks", reqUrl, configured);
    expect(res.allowed).toBe(true);
  });

  it("rejects cross-site Referer fallback when Origin is absent", () => {
    const res = validateRequestOrigin(null, "https://attacker.example/form", reqUrl, configured);
    expect(res.allowed).toBe(false);
  });

  it("rejects when both Origin and Referer headers are missing", () => {
    const res = validateRequestOrigin(null, null, reqUrl, configured);
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("missing");
  });
});
