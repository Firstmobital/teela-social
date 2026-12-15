import "server-only";
import postgres from "postgres";

// Direct, server-only connection to Postgres. The `social` schema is deliberately
// NOT exposed through PostgREST, so supabase-js can't reach it — this can.
// Use the Supavisor *transaction* pooler URL (port 6543) on Vercel; prepare:false is required there.
// Always schema-qualify tables (social.x) in queries.
const MAX = 3;
const g = globalThis as unknown as { __socialSql?: postgres.Sql };

// postgres.js pipelines extra queries onto busy connections once all MAX are in use,
// and Supavisor's transaction pooler stalls on that (seen in production: 7 parallel
// queries → 4 hung forever). So never have more than MAX queries in flight.
let active = 0;
const waiting: (() => void)[] = [];
async function acquire() {
  if (active < MAX) { active++; return; }
  await new Promise<void>((r) => waiting.push(r)); // slot handed over by release()
}
function release() {
  const next = waiting.shift();
  if (next) next(); else active--;
}

export function limited(sql: postgres.Sql): postgres.Sql {
  return new Proxy(sql, {
    apply(target, thisArg, args) {
      const first = args[0];
      // helpers like sql(values, keys) / sql("col") build fragments: pass through untouched
      if (!(Array.isArray(first) && "raw" in first)) return Reflect.apply(target, thisArg, args);
      const query = Reflect.apply(target, thisArg, args) as postgres.PendingQuery<postgres.Row[]>;
      // queries are lazy until awaited, so only start one once a slot is free
      const run = (async () => {
        await acquire();
        try { return await query; } finally { release(); }
      })();
      return run;
    },
  }) as postgres.Sql;
}

export function db(): postgres.Sql {
  if (g.__socialSql) return g.__socialSql;
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error("SUPABASE_DB_URL is not set");
  g.__socialSql = limited(
    postgres(url, {
      prepare: false,
      max: MAX,
      idle_timeout: 20,
      connection: { application_name: "teela-social" },
      transform: { undefined: null },
    }),
  );
  return g.__socialSql;
}
