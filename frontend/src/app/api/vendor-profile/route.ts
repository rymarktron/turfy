import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const dynamic = "force-dynamic";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get("name");
  const count = req.nextUrl.searchParams.get("count") ?? "unknown";
  const totalValue = req.nextUrl.searchParams.get("totalValue") ?? null;
  const topCode = req.nextUrl.searchParams.get("topCode") ?? null;

  if (!name || name.trim().length === 0) {
    return NextResponse.json({ error: "Missing vendor name" }, { status: 400 });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 600,
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            "You are a procurement transparency analyst specialising in Canadian government contracting. " +
            "Given a vendor name and contracting data, return a concise JSON object. Be factual and brief. " +
            "If you are not confident about a field, use null rather than guessing.",
        },
        {
          role: "user",
          content:
            `Vendor: "${name}"\n` +
            `Sole-source contract count in Alberta government data: ${count}\n` +
            (totalValue ? `Approximate total contract value: ${totalValue}\n` : "") +
            (topCode ? `Most common justification code used: ${topCode}\n` : "") +
            `\nReturn ONLY valid JSON with these fields:\n` +
            `{\n` +
            `  "orgType": "nonprofit" | "law firm" | "crown corporation" | "private company" | "government body" | "university" | "indigenous organization" | "other",\n` +
            `  "description": "1-2 sentences on what this organisation does",\n` +
            `  "suspicionFlags": ["array of specific reasons this vendor's sole-source usage might warrant scrutiny — e.g. high contract count, private company with no-bid contracts, concentration with single ministry, emergency codes for non-emergency services. Empty array if patterns look routine."],\n` +
            `  "clearanceNotes": ["array of reasons the sole-source usage might be legitimate or expected — e.g. sole electricity provider, crown mandate, registered charity, genuine emergency responder. Empty array if none apply."],\n` +
            `  "riskFlags": ["array of any public concerns, e.g. audit findings, controversies — empty array if none"],\n` +
            `  "dueDiligenceSteps": ["2-4 concrete steps an investigator could take to verify whether these contracts were appropriate"],\n` +
            `  "province": "AB" | "other province abbrev" | null,\n` +
            `  "isCharity": true | false | null,\n` +
            `  "craCharityNumber": "string or null",\n` +
            `  "verifyUrl": "best public URL to verify this organisation (charity registry, corporate registry, official website) or null"\n` +
            `}`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    // Strip markdown code fences if present
    const jsonStr = raw.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();

    let profile: Record<string, unknown>;
    try {
      profile = JSON.parse(jsonStr);
    } catch {
      return NextResponse.json({ error: "Failed to parse AI response", raw }, { status: 502 });
    }

    return NextResponse.json(profile);
  } catch (err) {
    console.error("vendor-profile error:", err);
    return NextResponse.json({ error: "OpenAI request failed" }, { status: 500 });
  }
}
