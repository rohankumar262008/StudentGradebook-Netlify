/**
 * Pure same-origin CSRF validation helper for cookie-authenticated write requests.
 */

export interface OriginCheckResult {
  allowed: boolean;
  reason?: string;
}

export function buildAllowedOrigins(reqUrl: string, configuredOriginsEnv?: string): Set<string> {
  const allowed = new Set<string>();

  try {
    const parsedReq = new URL(reqUrl);
    if (parsedReq.protocol === "http:" || parsedReq.protocol === "https:") {
      allowed.add(parsedReq.origin);
    }
  } catch {
    // Ignore malformed request URL
  }

  if (configuredOriginsEnv) {
    for (const raw of configuredOriginsEnv.split(",")) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        allowed.add(new URL(trimmed).origin);
      } catch {
        // Ignore invalid configured origin entry
      }
    }
  }

  return allowed;
}

/**
 * Validates Origin header (or Referer fallback when Origin is absent) against allowed origins.
 * Rejects missing or mismatched origins for browser write requests.
 */
export function validateRequestOrigin(
  originHeader: string | null,
  refererHeader: string | null,
  reqUrl: string,
  configuredOriginsEnv?: string
): OriginCheckResult {
  const allowedOrigins = buildAllowedOrigins(reqUrl, configuredOriginsEnv);

  if (originHeader && originHeader.trim() !== "") {
    try {
      const origin = new URL(originHeader.trim()).origin;
      if (allowedOrigins.has(origin)) {
        return { allowed: true };
      }
      return { allowed: false, reason: "Forbidden: cross-origin request rejected." };
    } catch {
      return { allowed: false, reason: "Forbidden: invalid Origin header." };
    }
  }

  if (refererHeader && refererHeader.trim() !== "") {
    try {
      const refererOrigin = new URL(refererHeader.trim()).origin;
      if (allowedOrigins.has(refererOrigin)) {
        return { allowed: true };
      }
      return { allowed: false, reason: "Forbidden: cross-origin Referer rejected." };
    } catch {
      return { allowed: false, reason: "Forbidden: invalid Referer header." };
    }
  }

  return { allowed: false, reason: "Forbidden: missing Origin or Referer header." };
}
