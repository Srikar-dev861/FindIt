import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const safeName = path.basename(filename);
  const extension = path.extname(safeName).slice(1).toLowerCase();
  const contentType = CONTENT_TYPES[extension];
  if (!contentType || safeName !== filename) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }
  const imagePath = path.join(os.tmpdir(), "findit-uploads", safeName);
  try {
    const bytes = fs.readFileSync(imagePath);
    return new NextResponse(bytes, {
      headers: { "Content-Type": contentType, "Cache-Control": "private, max-age=300" },
    });
  } catch {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }
}
