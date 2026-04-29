import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

interface YearRow {
  fiscal_year: string;
  contracts: string;
  total_m: string;
  non_compliant: string;
  vendors: string;
  ministries: string;
  avg_value: string;
  pct_non_compliant: string;
}

interface CodeYearRow {
  fiscal_year: string;
  code: string;
  contracts: string;
  total_m: string;
}

export async function GET() {
  try {
    const [yearRows, codeRows] = await Promise.all([
      query<YearRow>(`
        SELECT
          display_fiscal_year                                              AS fiscal_year,
          COUNT(*)                                                         AS contracts,
          ROUND(SUM(amount) / 1e6, 1)                                     AS total_m,
          COUNT(CASE WHEN permitted_situations = 'z' THEN 1 END)          AS non_compliant,
          COUNT(DISTINCT vendor)                                           AS vendors,
          COUNT(DISTINCT ministry)                                         AS ministries,
          ROUND(AVG(amount))                                               AS avg_value,
          ROUND(
            COUNT(CASE WHEN permitted_situations = 'z' THEN 1 END) * 100.0
            / NULLIF(COUNT(*), 0), 2
          )                                                                AS pct_non_compliant
        FROM ab.ab_sole_source
        WHERE amount > 0
          AND display_fiscal_year >= '2015 - 2016'
        GROUP BY 1
        ORDER BY 1
      `),
      query<CodeYearRow>(`
        SELECT
          display_fiscal_year  AS fiscal_year,
          permitted_situations AS code,
          COUNT(*)             AS contracts,
          ROUND(SUM(amount) / 1e6, 1) AS total_m
        FROM ab.ab_sole_source
        WHERE amount > 0
          AND display_fiscal_year >= '2015 - 2016'
          AND permitted_situations IN ('d', 'b', 'g', 'z', 'h', 'k', 'j')
        GROUP BY 1, 2
        ORDER BY 1, 3 DESC
      `),
    ]);

    // Build per-year rows with code breakdown
    const yearMap: Record<string, Record<string, unknown>> = {};
    for (const r of yearRows) {
      yearMap[r.fiscal_year] = {
        year: r.fiscal_year,
        // Short label: "2015–16"
        label: r.fiscal_year.replace(/(\d{4}) - \d{2}(\d{2})/, "$1–$2"),
        contracts: Number(r.contracts),
        totalM: Number(r.total_m),
        nonCompliant: Number(r.non_compliant),
        vendors: Number(r.vendors),
        ministries: Number(r.ministries),
        avgValue: Number(r.avg_value),
        pctNonCompliant: Number(r.pct_non_compliant),
      };
    }

    for (const r of codeRows) {
      const y = yearMap[r.fiscal_year];
      if (!y) continue;
      y[`code_${r.code}_count`] = Number(r.contracts);
      y[`code_${r.code}_m`] = Number(r.total_m);
    }

    return NextResponse.json(Object.values(yearMap));
  } catch (err) {
    console.error("trend-over-time error:", err);
    return NextResponse.json({ error: "Failed to fetch trend data" }, { status: 500 });
  }
}
