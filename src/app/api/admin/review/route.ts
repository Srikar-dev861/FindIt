import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { requireStaffOrAdmin } from "@/lib/auth";
import { adminReviewClaim } from "@/lib/repository";

const AdminReviewSchema = z.object({
  matchId: z.string().min(3),
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(400).optional(),
});

export async function POST(request: Request) {
  try {
    const authCheck = await requireStaffOrAdmin(request);
    if (!authCheck.allowed) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const body = await request.json();
    const parsed = AdminReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid review payload." },
        { status: 400 }
      );
    }

    const reviewerLabel = authCheck.user
      ? `${authCheck.user.name} (${authCheck.user.role})`
      : "Demo admin";

    const result = await adminReviewClaim({
      ...parsed.data,
      reviewerLabel,
    });

    let qrDataUrl: string | undefined;
    if (result.recoveryToken) {
      const origin = new URL(request.url).origin;
      const recoveryUrl = `${origin}/recovery/${result.match.id}?token=${result.recoveryToken}`;
      qrDataUrl = await QRCode.toDataURL(recoveryUrl, {
        width: 240,
        margin: 2,
        color: { dark: "#111827", light: "#FFFFFF" },
      });
    }

    return NextResponse.json({
      match: result.match,
      recoveryToken: result.recoveryToken,
      qrDataUrl,
    });
  } catch (err) {
    console.error("POST /api/admin/review error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin review failed." },
      { status: 400 }
    );
  }
}
