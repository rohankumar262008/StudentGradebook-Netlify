import { SignJWT, jwtVerify } from "jose";
import { validateRequestOrigin } from "../../../src/shared/csrf";
import type { AuthTokenPayload } from "../../../src/shared/types";

export const AUTH_COOKIE_NAME = "gb_session";
const SESSION_TTL_SECONDS = 30 * 60; // 30 minutes (matching web.xml)

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET environment variable must be configured (at least 32 characters).");
  }
  return new TextEncoder().encode(secret);
}

export async function signAuthToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({
    studentId: payload.studentId,
    usn: payload.usn,
    email: payload.email,
    department: payload.department,
    role: payload.role
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.studentId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifyAuthToken(token: string): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"]
    });
    if (
      typeof payload.studentId !== "number" ||
      typeof payload.usn !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.department !== "string" ||
      (payload.role !== "STUDENT" && payload.role !== "ADMIN")
    ) {
      return null;
    }
    return {
      studentId: payload.studentId,
      usn: payload.usn,
      email: payload.email,
      department: payload.department,
      role: payload.role
    };
  } catch {
    return null;
  }
}

function shouldUseSecureCookie(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto") ?? "";
  if (proto.toLowerCase() === "https") {
    return true;
  }
  if (req.url.startsWith("https://")) {
    return true;
  }
  return process.env.CONTEXT === "production" || process.env.NODE_ENV === "production";
}

export function buildAuthCookie(token: string, req: Request): string {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${SESSION_TTL_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (shouldUseSecureCookie(req)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildClearAuthCookie(req: Request): string {
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (shouldUseSecureCookie(req)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) {
    return result;
  }
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

/**
 * Extracts and verifies the authenticated student from the HttpOnly JWT cookie.
 * Always derives identity from the verified JWT — never from client-supplied IDs.
 */
export async function requireAuth(
  req: Request
): Promise<{ user: AuthTokenPayload } | { errorResponse: Response }> {
  const cookies = parseCookies(req.headers.get("cookie"));
  const token = cookies[AUTH_COOKIE_NAME];
  if (!token) {
    return {
      errorResponse: jsonError(401, "Authentication required. Please sign in.")
    };
  }

  const payload = await verifyAuthToken(token);
  if (!payload) {
    return {
      errorResponse: jsonError(401, "Session expired or invalid. Please sign in again.")
    };
  }

  return { user: payload };
}

/**
 * Validates Origin / Referer for cookie-authenticated write requests (POST, PUT, DELETE).
 * Returns a 403 Response if rejected, or null if allowed.
 */
export function requireSameOrigin(req: Request): Response | null {
  const configured = [process.env.APP_ORIGIN, process.env.URL, process.env.DEPLOY_PRIME_URL]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(",");

  const check = validateRequestOrigin(
    req.headers.get("origin"),
    req.headers.get("referer"),
    req.url,
    configured
  );

  if (!check.allowed) {
    return jsonError(403, check.reason ?? "Forbidden: invalid request origin.");
  }
  return null;
}

export function jsonError(status: number, message: string): Response {
  return Response.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
