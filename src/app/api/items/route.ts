import { NextResponse } from "next/server";
import { listPublicItems } from "@/lib/repository";
import { ItemType } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || undefined;
    const itemTypeParam = searchParams.get("item_type");
    const item_type: ItemType | "all" =
      itemTypeParam === "lost" || itemTypeParam === "found" ? itemTypeParam : "all";
    const category = searchParams.get("category") || undefined;
    const location = searchParams.get("location") || undefined;
    const status = searchParams.get("status") || undefined;
    const sort = searchParams.get("sort") === "oldest" ? "oldest" : "newest";

    const items = await listPublicItems({ q, item_type, category, location, status, sort });
    return NextResponse.json({ items });
  } catch (err) {
    console.error("GET /api/items error:", err);
    return NextResponse.json({ error: "Failed to load items." }, { status: 500 });
  }
}
