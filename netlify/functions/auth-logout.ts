import type { Config, Context } from "@netlify/functions";
import { buildClearAuthCookie, jsonError, requireSameOrigin } from "./_lib/auth";

export default async (req: Request, _context: Context) => {
  if (req.method !== "POST") {
    return jsonError(405, "Method not allowed.");
  }

  const originError = requireSameOrigin(req);
  if (originError) {
    return originError;
  }

  return Response.json(
    { message: "Logged out successfully." },
    {
      status: 200,
      headers: {
        "Set-Cookie": buildClearAuthCookie(req),
        "Cache-Control": "no-store"
      }
    }
  );
};

export const config: Config = {
  path: "/api/auth-logout"
};
