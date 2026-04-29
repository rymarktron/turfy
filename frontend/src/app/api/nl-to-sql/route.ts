import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const dynamic = "force-dynamic";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SCHEMA_CONTEXT = `
PostgreSQL database with the following relevant tables:

TABLE: ab.ab_sole_source
  id                  uuid
  ministry            text        -- Alberta government ministry name
  vendor              text        -- vendor / supplier name
  vendor_city         text
  vendor_province     text
  start_date          date
  end_date            date
  amount              numeric     -- contract value in CAD dollars
  contract_number     text
  contract_services   text        -- description of services
  permitted_situations text       -- justification code: 'a','b','c','d','f','g','h','i','j','k','l','z'
                                  -- 'z' = non-compliant (outside permitted situations)
  display_fiscal_year text        -- e.g. '2023 - 2024'
  special             text

Justification codes:
  a = Philanthropic/Prison/Disabilities
  b = Public Body / Non-Profit
  c = Promo/Outside Alberta
  d = Health & Social Services
  f = Sporting/Convention Facility
  g = Only One Supplier
  h = Emergency/Urgency
  i = Confidential/Privileged
  j = Lawyers & Notaries
  k = Treasury Services
  l = No Bids Received
  z = NON-COMPLIANT (outside all permitted situations)

All amounts are in CAD. Use amount > 0 to filter out zero/negative values.
`.trim();

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const question: string = body?.question ?? "";

  if (!question || question.trim().length < 3) {
    return NextResponse.json({ error: "Question is required" }, { status: 400 });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      max_tokens: 600,
      temperature: 0.1,
      messages: [
        {
          role: "system",
          content: `You are a PostgreSQL expert writing read-only analytical queries for a government procurement transparency tool.
${SCHEMA_CONTEXT}

Rules:
- Return ONLY valid JSON with keys: "sql" (string), "explanation" (1 sentence plain English), "warning" (string or null if query looks safe)
- Only write SELECT statements. Never use INSERT, UPDATE, DELETE, DROP, TRUNCATE, CREATE, or any DDL/DML.
- Always include LIMIT (max 200 rows for detail queries, no limit for aggregations)
- Use amount > 0 in WHERE clauses
- Format SQL with clear indentation
- If the question is ambiguous, pick the most useful interpretation`,
        },
        {
          role: "user",
          content: `Write a PostgreSQL SELECT query to answer: "${question}"`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const jsonStr = raw.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();

    let parsed: { sql: string; explanation: string; warning: string | null };
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      return NextResponse.json({ error: "Failed to parse AI response", raw }, { status: 502 });
    }

    // Safety check — strip any non-SELECT statements server-side
    const firstKeyword = parsed.sql.trim().split(/\s+/)[0].toUpperCase();
    if (firstKeyword !== "SELECT") {
      return NextResponse.json({ error: "Only SELECT queries are permitted" }, { status: 400 });
    }

    return NextResponse.json(parsed);
  } catch (err) {
    console.error("nl-to-sql error:", err);
    return NextResponse.json({ error: "OpenAI request failed" }, { status: 500 });
  }
}
