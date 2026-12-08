import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateVerificationAnswers } from "@/lib/gemini";
import {
  getLatestClaimForMatch,
  getPrivateItemDetailsInternal,
  getPublicMatchById,
  recordClaimEvaluation,
} from "@/lib/repository";
import { HIGH_VALUE_CATEGORIES } from "@/lib/types";

const SubmitVerificationSchema = z.object({
  matchId: z.string().min(3),
  answers: z.union([
    z
      .array(
        z.object({
          question_id: z.string().min(1),
          answer: z.string().trim().min(1, "Please answer all verification questions.").max(500),
        })
      )
      .min(1),
    z.record(z.string().trim().min(1).max(500)),
  ]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SubmitVerificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Please provide answers to all questions." },
        { status: 400 }
      );
    }

    const { matchId, answers } = parsed.data;
    const answersMap: Record<string, string> = Array.isArray(answers)
      ? Object.fromEntries(answers.map((a) => [a.question_id, a.answer]))
      : answers;

    const match = await getPublicMatchById(matchId);
    if (!match || !match.found_item) {
      return NextResponse.json({ error: "Match not found." }, { status: 404 });
    }

    const claim = await getLatestClaimForMatch(matchId);
    if (!claim) {
      return NextResponse.json(
        { error: "Verification session has not been started yet." },
        { status: 400 }
      );
    }

    if (claim.status === "approved" || claim.status === "rejected" || claim.status === "needs_review") {
      return NextResponse.json(
        { error: `Claim is already finalized or pending admin review (status: ${claim.status}).` },
        { status: 409 }
      );
    }

    if (claim.attempts >= claim.max_attempts) {
      return NextResponse.json(
        { error: "Maximum verification attempts (2) reached. Routed to admin review." },
        { status: 403 }
      );
    }

    const privateDetails = await getPrivateItemDetailsInternal(match.found_item.id);
    const evalResult = await evaluateVerificationAnswers({
      itemName: match.found_item.name,
      privateDetails,
      questions: claim.questions,
      answers: answersMap,
    });

    const isHighValue = HIGH_VALUE_CATEGORIES.has(match.found_item.category);

    const updatedClaim = await recordClaimEvaluation({
      claimId: claim.id,
      matchId,
      evaluations: evalResult.evaluations,
      recommendation: evalResult.recommendation,
      reason: evalResult.reason,
      aiUsed: evalResult.aiUsed,
      isHighValueCategory: isHighValue,
    });

    return NextResponse.json({ claim: updatedClaim });
  } catch (err) {
    console.error("POST /api/verification/submit error:", err);
    return NextResponse.json({ error: "Failed to evaluate verification answers." }, { status: 500 });
  }
}
