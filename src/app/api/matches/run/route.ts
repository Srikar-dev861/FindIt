import { NextResponse } from "next/server";
import { z } from "zod";
import { runMatchingForItem } from "@/lib/repository";

const RunMatchSchema = z.object({
  itemId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = RunMatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const matches = await runMatchingForItem(parsed.data.itemId);
    return NextResponse.json({ matches });
  } catch (err) {
    console.error("POST /api/matches/run error:", err);
    return NextResponse.json({ error: "Matching engine failed." }, { status: 500 });
  }
}
