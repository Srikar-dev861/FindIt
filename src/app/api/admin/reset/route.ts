import { NextResponse } from "next/server";
import { requireStaffOrAdmin } from "@/lib/auth";
import { resetAllDemoData } from "@/lib/repository";

export async function POST(request: Request) {
  try {
    const authCheck = await requireStaffOrAdmin(request);
    if (!authCheck.allowed) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    await resetAllDemoData();
    return NextResponse.json({ ok: true, message: "Demo dataset reset to clean initial state." });
  } catch (err) {
    console.error("POST /api/admin/reset error:", err);
    return NextResponse.json({ error: "Failed to reset demo data." }, { status: 500 });
  }
}
