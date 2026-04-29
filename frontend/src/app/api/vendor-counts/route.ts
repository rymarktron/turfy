import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

interface VendorRow {
  vendor: string;
  contract_count: string;
}

export async function GET() {
  try {
    const rows = await query<VendorRow>(`
      SELECT
        vendor,
        COUNT(*) AS contract_count
      FROM ab.ab_sole_source
      WHERE vendor IS NOT NULL AND amount > 0
      GROUP BY vendor
      ORDER BY contract_count DESC
      LIMIT 200
    `);

    const data = rows.map((r) => ({
      vendor: r.vendor,
      count: Number(r.contract_count),
    }));

    return NextResponse.json(data);
  } catch (err) {
    console.error("vendor-counts error:", err);
    return NextResponse.json({ error: "Failed to fetch vendor counts" }, { status: 500 });
  }
}
