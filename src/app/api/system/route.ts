import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getSystemStatus } from "@/lib/env";
import { getAdminMetrics } from "@/lib/repository";

export async function GET(request: Request) {
  try {
    const status = getSystemStatus();
    const [metrics, user] = await Promise.all([
      getAdminMetrics(),
      getAuthenticatedUser(request),
    ]);
    return NextResponse.json({ status, metrics, user });
  } catch (err) {
    console.error("GET /api/system error:", err);
    return NextResponse.json({ error: "Failed to read system status." }, { status: 500 });
  }
}
