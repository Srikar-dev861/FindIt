import { NextResponse } from "next/server";
import { listPublicMatches } from "@/lib/repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const itemId = searchParams.get("itemId") || undefined;
    const matches = await listPublicMatches({ status, itemId });
    return NextResponse.json({ matches });
  } catch (err) {
    console.error("GET /api/matches error:", err);
    return NextResponse.json({ error: "Failed to load matches." }, { status: 500 });
  }
}
