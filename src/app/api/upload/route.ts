import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getFirebaseBucket, isFirebaseConfigured } from "@/lib/env";
import { getFirebaseAdminStorage } from "@/lib/firebase/admin";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported image format. Please upload a PNG, JPG, WEBP, or GIF image." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    if (isFirebaseConfigured()) {
      const bucketName = getFirebaseBucket();
      const objectPath = `reports/${filename}`;
      const downloadToken = crypto.randomUUID();
      const storage = await getFirebaseAdminStorage();
      const bucket = storage.bucket(bucketName);
      await bucket.file(objectPath).save(bytes, {
        resumable: false,
        metadata: {
          contentType: file.type,
          metadata: { firebaseStorageDownloadTokens: downloadToken },
        },
      });
      const imageUrl = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucketName)}/o/${encodeURIComponent(objectPath)}?alt=media&token=${downloadToken}`;

      return NextResponse.json(
        {
          image_url: imageUrl,
          storage: "firebase",
          mime_type: file.type,
          size: file.size,
        },
        { status: 201 }
      );
    }

    const isVercel = process.env.VERCEL === "1";
    const uploadsDir = isVercel
      ? path.join(os.tmpdir(), "findit-uploads")
      : path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, filename), bytes);

    return NextResponse.json(
      {
          image_url: isVercel ? `/api/uploads/${filename}` : `/uploads/${filename}`,
          storage: isVercel ? "vercel-temp" : "local",
        mime_type: file.type,
        size: file.size,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/upload error:", err);
    return NextResponse.json({ error: "Failed to store uploaded image." }, { status: 500 });
  }
}
