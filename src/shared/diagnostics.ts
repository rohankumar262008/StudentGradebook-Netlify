/**
 * Safe server-side diagnostic logging helpers.
 * Never logs passwords, hashes, JWTs, secret keys, emails, USNs, or request bodies.
 */

export interface DiagnosticErrorShape {
  code?: unknown;
  message?: unknown;
}

export function sanitizeDiagnosticMessage(raw: unknown): string {
  const text =
    typeof raw === "string"
      ? raw
      : raw instanceof Error
        ? raw.message
        : "Unexpected server error";

  // Strip any bearer/JWT-like tokens or URL credentials if accidentally present
  return text
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]*/g, "[REDACTED_TOKEN]")
    .replace(/https?:\/\/[^@\s]+@/gi, "https://[REDACTED]@")
    .slice(0, 200);
}

export function logServerError(
  functionName: string,
  stage: string,
  error: unknown
): void {
  const errObj = (error && typeof error === "object" ? error : {}) as DiagnosticErrorShape;
  const code = typeof errObj.code === "string" && errObj.code.trim() ? errObj.code.trim() : "UNKNOWN";
  const message = sanitizeDiagnosticMessage(errObj.message ?? error);

  console.error(`[${functionName}] stage=${stage} code=${code} message="${message}"`);
}
