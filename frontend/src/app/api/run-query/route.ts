import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";

export const dynamic = "force-dynamic";

// Dedicated read-only pool for Trust and Verify Lab — always uses SET TRANSACTION READ ONLY
function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set");
  return new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 3 });
}

declare global {
  // eslint-disable-next-line no-var
  var _queryLabPool: Pool | undefined;
}
const pool = global._queryLabPool ?? createPool();
if (process.env.NODE_ENV !== "production") global._queryLabPool = pool;

const MAX_ROWS = 200;

// Block any non-SELECT and any dangerous patterns
function isSafeSelect(sql: string): { safe: boolean; reason?: string } {
  const normalized = sql.trim().replace(/\s+/g, " ").toUpperCase();

  if (!normalized.startsWith("SELECT")) {
    return { safe: false, reason: "Only SELECT statements are allowed." };
  }

  const banned = [
    /\bINSERT\b/, /\bUPDATE\b/, /\bDELETE\b/, /\bDROP\b/, /\bTRUNCATE\b/,
    /\bCREATE\b/, /\bALTER\b/, /\bGRANT\b/, /\bREVOKE\b/, /\bEXECUTE\b/,
    /\bPG_SLEEP\b/, /\bPG_READ_FILE\b/, /\bCOPY\b/, /\bLO_\w+/,
    /;\s*SELECT/,   // stacked queries
    /--.*\bpassword\b/i,
  ];

  for (const pattern of banned) {
    if (pattern.test(normalized)) {
      return { safe: false, reason: `Disallowed keyword or pattern detected.` };
    }
  }

  return { safe: true };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const sql: string = body?.sql ?? "";

  if (!sql || sql.trim().length === 0) {
    return NextResponse.json({ error: "No SQL provided" }, { status: 400 });
  }

  const { safe, reason } = isSafeSelect(sql);
  if (!safe) {
    return NextResponse.json({ error: reason }, { status: 400 });
  }

  const client = await pool.connect();
  try {
    // Force read-only transaction
    await client.query("BEGIN TRANSACTION READ ONLY");

    // Enforce row limit by wrapping the query
    const limited = `SELECT * FROM (${sql.replace(/;+\s*$/, "")}) _q LIMIT ${MAX_ROWS}`;
    const result = await client.query(limited);

    await client.query("ROLLBACK");

    return NextResponse.json({
      columns: result.fields.map((f) => f.name),
      rows: result.rows,
      rowCount: result.rowCount,
      capped: (result.rowCount ?? 0) >= MAX_ROWS,
    });
  } catch (err: unknown) {
    await client.query("ROLLBACK").catch(() => {});
    const msg = err instanceof Error ? err.message : "Query failed";
    return NextResponse.json({ error: msg }, { status: 422 });
  } finally {
    client.release();
  }
}
