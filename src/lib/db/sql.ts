import "server-only";
import postgres from "postgres";

// Direct, server-only connection to Postgres. The `social` schema is deliberately
// NOT exposed through PostgREST, so supabase-js can't reach it — this can.
// Use the Supavisor *transaction* pooler URL (port 6543) on Vercel; prepare:false is required there.
// Always schema-qualify tables (social.x) in queries.
const g = globalThis as unknown as { __socialSql?: postgres.Sql };

export function db(): postgres.Sql {
  if (g.__socialSql) return g.__socialSql;
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("SUPABASE_DB_URL is not set");
  g.__socialSql = postgres(url, {
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connection: { application_name: "teela-social" },
    transform: { undefined: null },
  });
  return g.__socialSql;
}
