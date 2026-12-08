import crypto from "node:crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { getDb } from "@/lib/db";

const QrRequestSchema = z.object({
  matchId: z.string().min(3),
  token: z.string().trim().min(10),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = QrRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid matchId and recovery token required." }, { status: 400 });
    }

    const db = getDb();
    const recovery = db
      .prepare("SELECT token_hash, status FROM recoveries WHERE match_id = ?")
      .get(parsed.data.matchId) as { token_hash: string; status: string } | undefined;

    if (!recovery || recovery.status !== "issued") {
      return NextResponse.json({ error: "No active recovery token for this match." }, { status: 404 });
    }

    const hash = crypto.createHash("sha256").update(parsed.data.token).digest("hex");
    if (hash !== recovery.token_hash) {
      return NextResponse.json({ error: "Token does not match active recovery record." }, { status: 403 });
    }

    const origin = new URL(request.url).origin;
    const recoveryUrl = `${origin}/recovery/${parsed.data.matchId}?token=${parsed.data.token}`;
    const qrDataUrl = await QRCode.toDataURL(recoveryUrl, {
      width: 240,
      margin: 2,
      color: { dark: "#111827", light: "#FFFFFF" },
    });

    return NextResponse.json({ qrDataUrl, recoveryUrl });
  } catch (err) {
    console.error("POST /api/recovery/qr error:", err);
    return NextResponse.json({ error: "Failed to generate QR code." }, { status: 500 });
  }
}
