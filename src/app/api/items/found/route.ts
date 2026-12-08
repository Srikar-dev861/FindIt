import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { createItemReport } from "@/lib/repository";
import { ITEM_CATEGORIES } from "@/lib/types";

const FoundReportSchema = z.object({
  reporter_name: z.string().trim().min(2, "Please provide your name or desk.").max(80).default("Campus Finder"),
  name: z.string().trim().min(2, "Item name must be at least 2 characters.").max(120),
  category: z.enum(ITEM_CATEGORIES),
  brand: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().min(2, "Main color is required.").max(60),
  secondary_color: z.string().trim().max(60).optional().nullable(),
  identifying_features: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().min(8, "Please provide a brief description of the found item.").max(1200),
  location: z.string().trim().min(2, "Please select where the item was found.").max(120),
  event_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Please provide a valid date (YYYY-MM-DD)."),
  event_time: z.string().trim().max(20).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
  ai_assisted: z.boolean().optional().default(false),
  private_details: z
    .array(z.string().trim().min(4, "Each private detail must be at least 4 characters.").max(280))
    .min(1, "Please add at least 1 private ownership detail (kept hidden from public).")
    .max(5),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = FoundReportSchema.safeParse(body);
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
    const { private_details, ...publicFields } = parsed.data;
    const result = await createItemReport({
      item_type: "found",
      ...publicFields,
      reporter_id: authUser?.id,
      reporter_name: publicFields.reporter_name || authUser?.name || "Campus Finder",
      private_details,
    });

    // Explicitly return only public item and matches (never private_details)
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/items/found error:", err);
    return NextResponse.json({ error: "Failed to save found item report." }, { status: 500 });
  }
}
