import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

interface StatsRow {
  code: string;
  contract_count: string;
  total_value_m: string;
  avg_value: string;
  min_value: string;
  max_value: string;
  median_value: string;
  vendor_count: string;
  ministry_count: string;
  pct_contracts: string;
  pct_value: string;
}

export async function GET() {
  try {
    const rows = await query<StatsRow>(`
      SELECT
        permitted_situations                                        AS code,
        COUNT(*)                                                    AS contract_count,
        ROUND(SUM(amount) / 1e6, 2)                                 AS total_value_m,
        ROUND(AVG(amount))                                          AS avg_value,
        MIN(amount)                                                 AS min_value,
        MAX(amount)                                                 AS max_value,
        ROUND(PERCENTILE_CONT(0.5)
          WITHIN GROUP (ORDER BY amount)::numeric)                  AS median_value,
        COUNT(DISTINCT vendor)                                      AS vendor_count,
        COUNT(DISTINCT ministry)                                    AS ministry_count,
        ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2)         AS pct_contracts,
        ROUND(SUM(amount) * 100.0 / SUM(SUM(amount)) OVER (), 2)   AS pct_value
      FROM ab.ab_sole_source
      WHERE amount > 0
        AND permitted_situations IS NOT NULL
      GROUP BY 1
      ORDER BY contract_count DESC
    `);

    const data = rows.map((r) => ({
      code: r.code,
      contractCount: Number(r.contract_count),
      totalValueM: Number(r.total_value_m),
      avgValue: Number(r.avg_value),
      minValue: Number(r.min_value),
      maxValue: Number(r.max_value),
      medianValue: Number(r.median_value),
      vendorCount: Number(r.vendor_count),
      ministryCount: Number(r.ministry_count),
      pctContracts: Number(r.pct_contracts),
      pctValue: Number(r.pct_value),
    }));

    return NextResponse.json(data);
  } catch (err) {
    console.error("justification-stats error:", err);
    return NextResponse.json({ error: "Failed to fetch justification stats" }, { status: 500 });
  }
}
