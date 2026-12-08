import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getFirebaseBucket } from "@/lib/env";
import { extractFoundItemAttributes } from "@/lib/gemini";
import { logAgentEvent } from "@/lib/repository";

const ExtractSchema = z.object({
  imageBase64: z.string().optional(),
  mimeType: z.string().optional(),
  imageUrl: z.string().optional(),
  description: z.string().max(1000).optional(),
});

function inferMimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ExtractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid extraction request.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    let imageBase64 = parsed.data.imageBase64;
    let mimeType = parsed.data.mimeType;

    // Safely read local uploaded image from public/uploads/ if imageUrl was supplied
    if (!imageBase64 && parsed.data.imageUrl && parsed.data.imageUrl.startsWith("/uploads/")) {
      const safeName = path.basename(parsed.data.imageUrl);
      const localPath = path.join(process.cwd(), "public", "uploads", safeName);
      if (fs.existsSync(localPath)) {
        imageBase64 = fs.readFileSync(localPath).toString("base64");
        mimeType = inferMimeFromExt(localPath);
      }
    }

    if (!imageBase64 && parsed.data.imageUrl?.startsWith("/api/uploads/")) {
      const safeName = path.basename(parsed.data.imageUrl);
      const localPath = path.join(os.tmpdir(), "findit-uploads", safeName);
      if (fs.existsSync(localPath)) {
        imageBase64 = fs.readFileSync(localPath).toString("base64");
        mimeType = inferMimeFromExt(localPath);
      }
    }

    // Only fetch app-owned Firebase Storage images; never allow arbitrary URL fetches.
    const bucket = getFirebaseBucket();
    let imageUrl: URL | null = null;
    try { imageUrl = parsed.data.imageUrl ? new URL(parsed.data.imageUrl) : null; } catch { imageUrl = null; }
    const firebaseObjectPrefix = `/v0/b/${encodeURIComponent(bucket)}/o/`;
    if (!imageBase64 && imageUrl && bucket && imageUrl.hostname === "firebasestorage.googleapis.com" && imageUrl.pathname.startsWith(firebaseObjectPrefix)) {
      const imgResp = await fetch(imageUrl);
      if (imgResp.ok) {
        const arrBuf = await imgResp.arrayBuffer();
        imageBase64 = Buffer.from(arrBuf).toString("base64");
        mimeType =
          imgResp.headers.get("content-type")?.split(";")[0] ||
          inferMimeFromExt(imageUrl.href);
      }
    }

    if (!imageBase64 && !parsed.data.description?.trim()) {
      return NextResponse.json(
        { error: "Please upload an image or enter a short description before running AI extraction." },
        { status: 400 }
      );
    }

    await logAgentEvent({
      service: "Intake AI",
      event_type: "image_extraction_started",
      status: "info",
      safe_output: `Started attribute extraction${imageBase64 ? " with uploaded image" : " from text description"}.`,
    });

    const result = await extractFoundItemAttributes({
      imageBase64,
      mimeType,
      description: parsed.data.description,
    });

    await logAgentEvent({
      service: "Intake AI",
      event_type: result.ai_used ? "attributes_extracted" : "extraction_manual_fallback",
      status: result.ai_used ? "success" : "warning",
      safe_output: result.ai_used
        ? `Extracted attributes (${result.category}, ${result.object_name || "unnamed"}) using ${result.model}.`
        : result.notice || "AI extraction unavailable; manual fallback active.",
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/ai/extract error:", err);
    return NextResponse.json(
      { error: "AI extraction failed unexpectedly. Manual entry remains available." },
      { status: 500 }
    );
  }
}
