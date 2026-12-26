import type { Config, Context } from "@netlify/functions";
import { logServerError } from "../../src/shared/diagnostics";
import { getSupabaseAdmin } from "./_lib/supabase";

export interface HealthQueryResult {
  error: { code?: string; message?: string } | null;
}

export async function runHealthResponse(
  querySemesters: () => Promise<HealthQueryResult>
): Promise<Response> {
  try {
    const { error } = await querySemesters();
    if (error) {
      logServerError("health", "semesters_query", error);
      return Response.json(
        {
          status: "DOWN",
          database: "UNAVAILABLE",
          supabaseConfigured: false
        },
        {
          status: 503,
          headers: { "Cache-Control": "no-store" }
        }
      );
    }

    return Response.json(
      {
        status: "UP",
        database: "CONNECTED",
        supabaseConfigured: true
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" }
      }
    );
  } catch (error) {
    logServerError("health", "connectivity_check", error);
    return Response.json(
      {
        status: "DOWN",
        database: "UNAVAILABLE",
        supabaseConfigured: false
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" }
      }
    );
  }
}

export default async (_req: Request, _context: Context) => {
  return runHealthResponse(async () => {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("semesters").select("id").limit(1);
    return { error };
  });
};

export const config: Config = {
  path: "/api/health"
};
