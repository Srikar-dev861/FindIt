import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { generateVerificationQuestions } from "@/lib/gemini";
import {
  getLatestClaimForMatch,
  getPrivateItemDetailsInternal,
  getPublicMatchById,
  saveInitialClaim,
} from "@/lib/repository";

const StartVerificationSchema = z.object({
  matchId: z.string().min(3),
  claimantName: z.string().trim().min(2, "Please enter your name.").max(80).default("Student Claimant"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = StartVerificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Invalid verification request." },
        { status: 400 }
      );
    }

    const { matchId, claimantName } = parsed.data;
    const match = await getPublicMatchById(matchId);
    if (!match || !match.found_item) {
      return NextResponse.json({ error: "Match or found item not found." }, { status: 404 });
    }

    // If a claim already exists and has generated questions, return it (never regenerate to bypass attempts)
    const existingClaim = await getLatestClaimForMatch(matchId);
    if (existingClaim && existingClaim.questions.length > 0) {
      return NextResponse.json({ claim: existingClaim });
    }

    // Retrieve private details STRICTLY server-side; never include them in the API response
    const privateDetails = await getPrivateItemDetailsInternal(match.found_item.id);
    if (privateDetails.length === 0) {
      return NextResponse.json(
        {
          error:
            "This found report has no private verification details recorded. Please request manual admin review.",
        },
        { status: 422 }
      );
    }

    const generated = await generateVerificationQuestions({
      itemName: match.found_item.name,
      category: match.found_item.category,
      privateDetails,
    });

    const authUser = await getAuthenticatedUser(request);

    const claim = await saveInitialClaim({
      matchId,
      claimantId: authUser?.id,
      claimantName: authUser?.name || claimantName,
      questions: generated.questions,
      aiUsed: generated.aiUsed,
    });

    return NextResponse.json({ claim }, { status: 201 });
  } catch (err) {
    console.error("POST /api/verification/start error:", err);
    return NextResponse.json({ error: "Failed to start ownership verification." }, { status: 500 });
  }
}
