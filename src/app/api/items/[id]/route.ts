import { NextResponse } from "next/server";
import { getPublicItemById, listPublicMatches } from "@/lib/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const item = await getPublicItemById(id);
    if (!item) {
      return NextResponse.json({ error: "Item report not found." }, { status: 404 });
    }
    const matches = await listPublicMatches({ itemId: id });
    return NextResponse.json({ item, matches });
  } catch (err) {
    console.error("GET /api/items/[id] error:", err);
    return NextResponse.json({ error: "Failed to fetch item report." }, { status: 500 });
  }
}
