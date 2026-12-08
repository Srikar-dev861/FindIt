import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffOrAdmin } from "@/lib/auth";
import { completeHandover } from "@/lib/repository";

const RecoveryCompleteSchema = z.object({
  matchId: z.string().min(3),
  token: z.string().trim().optional(),
  adminConfirmed: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RecoveryCompleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid recovery completion payload." }, { status: 400 });
    }

    if (parsed.data.adminConfirmed) {
      const authCheck = await requireStaffOrAdmin(request);
      if (!authCheck.allowed) {
        return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
      }
    }

    const match = await completeHandover(parsed.data);
    return NextResponse.json({ match });
  } catch (err) {
    console.error("POST /api/recovery/complete error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to complete handover." },
      { status: 400 }
    );
  }
}
