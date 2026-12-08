import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createItemReport } from "@/lib/repository";
import { ITEM_CATEGORIES } from "@/lib/types";

const LostReportSchema = z.object({
  reporter_name: z.string().trim().min(2, "Please provide your name.").max(80).default("Student Reporter"),
  name: z.string().trim().min(2, "Item name must be at least 2 characters.").max(120),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().min(2, "Primary color helps matching.").max(60).optional().nullable(),
  identifying_features: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().min(10, "Please describe the lost item (at least 10 characters).").max(1200),
  location: z.string().trim().min(2, "Please select a campus location.").max(120),
  event_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Please provide a valid date (YYYY-MM-DD)."),
  event_time: z.string().trim().max(20).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = LostReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.errors[0]?.message || "Validation failed.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const authUser = await getAuthenticatedUser(request);

    const result = await createItemReport({
      item_type: "lost",
      ...parsed.data,
      reporter_id: authUser?.id,
      reporter_name: parsed.data.reporter_name || authUser?.name || "Student Reporter",
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/items/lost error:", err);
    return NextResponse.json({ error: "Failed to save lost item report." }, { status: 500 });
  }
}
