import { NextResponse } from "next/server";
import { getPublicMatchById } from "@/lib/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const match = await getPublicMatchById(id);
    if (!match) {
      return NextResponse.json({ error: "Match record not found." }, { status: 404 });
    }
    return NextResponse.json({ match });
  } catch (err) {
    console.error("GET /api/matches/[id] error:", err);
    return NextResponse.json({ error: "Failed to load match details." }, { status: 500 });
  }
}
