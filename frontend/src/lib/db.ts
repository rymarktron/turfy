import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
}

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL environment variable is not set");
  return new Pool({ connectionString: url, ssl: { rejectUnauthorized: false } });
}

// Reuse pool across hot-reloads in dev
const pool = global._pgPool ?? createPool();
if (process.env.NODE_ENV !== "production") global._pgPool = pool;

export async function query<T extends object = Record<string, unknown>>(
  sql: string,
  values?: unknown[]
): Promise<T[]> {
  const result = await pool.query<T>(sql, values);
  return result.rows;
}
