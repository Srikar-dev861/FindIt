import { NextResponse } from "next/server";
import { getSystemStatus } from "@/lib/env";
import { listActivityLogs } from "@/lib/repository";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(100, Math.max(10, Number(searchParams.get("limit") || 60)));
    const logs = await listActivityLogs(limit);
    const status = getSystemStatus();
    return NextResponse.json({ logs, status });
  } catch (err) {
    console.error("GET /api/activity error:", err);
    return NextResponse.json({ error: "Failed to load activity timeline." }, { status: 500 });
  }
}
