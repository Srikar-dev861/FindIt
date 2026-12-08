import { GoogleGenAI, Type } from "@google/genai";
import { getGeminiApiKey, getGeminiModel } from "./env";
import {
  ExtractedAttributes,
  ITEM_CATEGORIES,
  ItemCategory,
  VerificationEvaluationItem,
  VerificationQuestion,
} from "./types";

const EXTRACT_TIMEOUT_MS = 18000;
const VERIFY_TIMEOUT_MS = 18000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function withTransientRetries<T>(operation: () => Promise<T>, label: string): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await withTimeout(operation(), EXTRACT_TIMEOUT_MS, label);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const transient = /\b503\b|UNAVAILABLE|\b429\b|RESOURCE_EXHAUSTED/i.test(message);
      if (!transient || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw new Error(`${label} failed after retries.`);
}

function normalizeCategory(raw: string | null | undefined): ItemCategory | "Unknown" {
  if (!raw) return "Unknown";
  const match = ITEM_CATEGORIES.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
  return match ?? "Unknown";
}

export async function extractFoundItemAttributes(params: {
  imageBase64?: string;
  mimeType?: string;
  description?: string;
}): Promise<ExtractedAttributes> {
  const apiKey = getGeminiApiKey();
  const model = getGeminiModel();

  if (!apiKey) {
    return {
      category: "Unknown",
      object_name: null,
      brand: null,
      main_color: null,
      secondary_color: null,
      visible_identifying_features: null,
      visible_text: null,
      physical_condition: null,
      confidence: {
        category: 0,
        object_name: 0,
        brand: 0,
        colors: 0,
        overall: 0,
      },
      ai_used: false,
      model: null,
      notice:
        "Gemini API key is not configured on the server. Please enter the item details manually below.",
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
      {
        text: [
          "You are an intake assistant for a campus Lost & Found platform called FindIt.",
          "Inspect the provided found-item photo (if any) and optional finder description.",
          "Extract ONLY clearly visible or explicitly stated attributes.",
          "STRICT RULES:",
          "- Never invent or guess details that are not visible or stated.",
          "- Return null if brand, secondary color, visible text, or condition is uncertain.",
          "- Do not assume an unbranded item has a particular brand.",
          "- Do not treat visible text/OCR as proof of ownership.",
          `- Category must be one of: ${ITEM_CATEGORIES.join(", ")}, or "Unknown".`,
          params.description ? `Finder description: ${params.description}` : "No text description provided.",
        ].join("\n"),
      },
    ];

    if (params.imageBase64 && params.mimeType) {
      parts.push({
        inlineData: {
          data: params.imageBase64,
          mimeType: params.mimeType,
        },
      });
    }

    const response = await withTransientRetries(
      () => ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              object_name: { type: Type.STRING, nullable: true },
              brand: { type: Type.STRING, nullable: true },
              main_color: { type: Type.STRING, nullable: true },
              secondary_color: { type: Type.STRING, nullable: true },
              visible_identifying_features: { type: Type.STRING, nullable: true },
              visible_text: { type: Type.STRING, nullable: true },
              physical_condition: { type: Type.STRING, nullable: true },
              confidence: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.NUMBER },
                  object_name: { type: Type.NUMBER },
                  brand: { type: Type.NUMBER },
                  colors: { type: Type.NUMBER },
                  overall: { type: Type.NUMBER },
                },
                required: ["category", "object_name", "brand", "colors", "overall"],
              },
            },
            required: ["category", "confidence"],
          },
        },
      }),
      "Gemini attribute extraction"
    );

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new Error("Empty response from Gemini.");
    }

    const parsed = JSON.parse(rawText);
    return {
      category: normalizeCategory(parsed.category),
      object_name: parsed.object_name ?? null,
      brand: parsed.brand ?? null,
      main_color: parsed.main_color ?? null,
      secondary_color: parsed.secondary_color ?? null,
      visible_identifying_features: parsed.visible_identifying_features ?? null,
      visible_text: parsed.visible_text ?? null,
      physical_condition: parsed.physical_condition ?? null,
      confidence: {
        category: Number(parsed.confidence?.category ?? 0),
        object_name: Number(parsed.confidence?.object_name ?? 0),
        brand: Number(parsed.confidence?.brand ?? 0),
        colors: Number(parsed.confidence?.colors ?? 0),
        overall: Number(parsed.confidence?.overall ?? 0),
      },
      ai_used: true,
      model,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown Gemini error";
    return {
      category: "Unknown",
      object_name: null,
      brand: null,
      main_color: null,
      secondary_color: null,
      visible_identifying_features: null,
      visible_text: null,
      physical_condition: null,
      confidence: {
        category: 0,
        object_name: 0,
        brand: 0,
        colors: 0,
        overall: 0,
      },
      ai_used: false,
      model,
      notice: `AI extraction is temporarily unavailable (${message}). You can still fill out the form manually.`,
    };
  }
}

/**
 * Generates up to 3 ownership verification questions derived strictly from the private details.
 * Never reveals the expected answer inside the question or hint.
 */
export async function generateVerificationQuestions(params: {
  itemName: string;
  category: string;
  privateDetails: string[];
}): Promise<{ questions: VerificationQuestion[]; aiUsed: boolean }> {
  const cleanDetails = params.privateDetails.map((d) => d.trim()).filter(Boolean).slice(0, 3);
  if (cleanDetails.length === 0) {
    return {
      questions: [
        {
          id: "q-fallback-1",
          prompt: `Describe any specific personal mark, sticker, or contents inside this ${params.itemName} that wasn't shown in the public listing.`,
          hint: "Include anything distinctive only the owner would know.",
        },
      ],
      aiUsed: false,
    };
  }

  const apiKey = getGeminiApiKey();
  const model = getGeminiModel();

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: [
                    "You are FindIt's Ownership Verification Agent.",
                    `Item: ${params.itemName} (${params.category})`,
                    "Private ownership details known only to the finder/desk:",
                    ...cleanDetails.map((d, i) => `${i + 1}. ${d}`),
                    "",
                    "Generate up to 3 concise, clear questions that ask the claimant about those exact private details.",
                    "CRITICAL SECURITY RULES:",
                    "- NEVER reveal, quote, or hint at the expected secret answer in the question or hint.",
                    "- Ask open-ended specific questions rather than yes/no questions.",
                    "- Base questions ONLY on the provided private details; do not invent new details.",
                  ].join("\n"),
                },
              ],
            },
          ],
          config: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      prompt: { type: Type.STRING },
                      hint: { type: Type.STRING },
                    },
                    required: ["id", "prompt", "hint"],
                  },
                },
              },
              required: ["questions"],
            },
          },
        }),
        VERIFY_TIMEOUT_MS,
        "Gemini question generation"
      );

      const raw = response.text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          return {
            questions: parsed.questions.slice(0, 3).map((q: VerificationQuestion, idx: number) => ({
              id: q.id || `q-${idx + 1}`,
              prompt: q.prompt,
              hint: q.hint || "Be as specific as possible.",
            })),
            aiUsed: true,
          };
        }
      }
    } catch {
      // Fall back to deterministic safe question phrasing below
    }
  }

  // Deterministic safe fallback question builder that never exposes the secret text
  const fallbackQuestions: VerificationQuestion[] = cleanDetails.map((detail, idx) => {
    const lower = detail.toLowerCase();
    let prompt = `What specific hidden marking, accessory, or detail is associated with this ${params.itemName} (detail #${idx + 1})?`;
    let hint = "Mention colors, placement, text, or items inside if applicable.";

    if (lower.includes("zipper") || lower.includes("thread") || lower.includes("clasp")) {
      prompt = `What unusual detail or attachment is on the ${params.itemName}'s zipper, strap, or clasp?`;
      hint = "Describe material, color, or attachment.";
    } else if (lower.includes("sticker") || lower.includes("decal")) {
      prompt = `Describe any sticker or decal on the ${params.itemName}, including what it depicts or where it is placed.`;
      hint = "Mention the subject/text and location.";
    } else if (lower.includes("scratch") || lower.includes("dent") || lower.includes("crack")) {
      prompt = `Where is the notable wear, scratch, or cosmetic mark located on this ${params.itemName}?`;
      hint = "Specify the side, corner, or surface.";
    } else if (lower.includes("inside") || lower.includes("pocket") || lower.includes("card") || lower.includes("receipt") || lower.includes("key")) {
      prompt = `Name a specific item, card, or note kept inside the ${params.itemName}.`;
      hint = "No sensitive numbers needed—just describe what is inside.";
    } else if (lower.includes("initial") || lower.includes("name") || lower.includes("engraving")) {
      prompt = `What initials, handwriting, or custom engraving appear inside or underneath the ${params.itemName}?`;
      hint = "Share the exact letters or symbol.";
    }

    return {
      id: `q-det-${idx + 1}`,
      prompt,
      hint,
    };
  });

  return { questions: fallbackQuestions, aiUsed: false };
}

function deterministicEvaluateAnswers(
  privateDetails: string[],
  questions: VerificationQuestion[],
  answers: Record<string, string>
): {
  evaluations: VerificationEvaluationItem[];
  recommendation: "approve_candidate" | "manual_review" | "reject_candidate";
  reason: string;
} {
  const stopWords = new Set(["the", "and", "with", "that", "this", "from", "inside", "near", "have", "has", "was", "are", "for", "small"]);
  const evaluations: VerificationEvaluationItem[] = [];
  let matchCount = 0;
  let partialCount = 0;

  questions.forEach((q, idx) => {
    const answer = (answers[q.id] || "").trim();
    const secret = (privateDetails[idx] || privateDetails.join(" ")).toLowerCase();
    const secretTokens = Array.from(
      new Set(
        secret
          .replace(/[^a-z0-9\s]/g, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !stopWords.has(w))
      )
    );
    const answerTokens = new Set(
      answer
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 2)
    );

    const hits = secretTokens.filter((t) => answerTokens.has(t));
    const ratio = secretTokens.length > 0 ? hits.length / Math.min(secretTokens.length, 4) : 0;

    let assessment: VerificationEvaluationItem["assessment"] = "mismatch";
    let reasoning = "Submitted response did not align with the recorded private verification detail.";

    if (!answer) {
      assessment = "unclear";
      reasoning = "No answer was provided for this verification prompt.";
    } else if (ratio >= 0.5 || hits.length >= 2) {
      assessment = "match";
      reasoning = "Response aligns closely with the recorded private detail (exact detail withheld for security).";
      matchCount++;
    } else if (hits.length === 1) {
      assessment = "partial";
      reasoning = "Response shows partial overlap or requires human desk comparison.";
      partialCount++;
    }

    evaluations.push({
      question_id: q.id,
      prompt: q.prompt,
      claimant_answer: answer,
      assessment,
      reasoning,
    });
  });

  if (matchCount >= Math.max(1, Math.ceil(questions.length * 0.6))) {
    return {
      evaluations,
      recommendation: "approve_candidate",
      reason:
        "Claimant answers aligned with the private verification details. Ready for admin/desk confirmation.",
    };
  }

  if (matchCount > 0 || partialCount > 0) {
    return {
      evaluations,
      recommendation: "manual_review",
      reason:
        "Answers are partially consistent or ambiguous; escalated to campus admin manual review.",
    };
  }

  return {
    evaluations,
    recommendation: "reject_candidate",
    reason:
      "Claimant answers did not match the private verification details on record.",
  };
}

export async function evaluateVerificationAnswers(params: {
  itemName: string;
  privateDetails: string[];
  questions: VerificationQuestion[];
  answers: Record<string, string>;
}): Promise<{
  evaluations: VerificationEvaluationItem[];
  recommendation: "approve_candidate" | "manual_review" | "reject_candidate";
  reason: string;
  aiUsed: boolean;
}> {
  const apiKey = getGeminiApiKey();
  const model = getGeminiModel();

  if (apiKey && params.privateDetails.length > 0) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const qaPairs = params.questions.map((q) => ({
        question_id: q.id,
        prompt: q.prompt,
        claimant_answer: params.answers[q.id] || "",
      }));

      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: [
                    "You are FindIt's Ownership Verification Evaluator.",
                    `Item: ${params.itemName}`,
                    "Ground-truth private ownership details (CONFIDENTIAL):",
                    ...params.privateDetails.map((d, i) => `${i + 1}. ${d}`),
                    "",
                    "Claimant Q&A:",
                    JSON.stringify(qaPairs, null, 2),
                    "",
                    "Evaluate each answer against the ground-truth private details.",
                    "CRITICAL SECURITY RULES:",
                    "- NEVER reveal, quote, or leak the ground-truth private details in your reasoning or decision_reason.",
                    "- If an answer is ambiguous or partially right, mark assessment as 'partial' or 'unclear' and recommend 'manual_review'.",
                    "- Only recommend 'approve_candidate' when answers clearly corroborate the private details.",
                  ].join("\n"),
                },
              ],
            },
          ],
          config: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                evaluations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      question_id: { type: Type.STRING },
                      assessment: { type: Type.STRING },
                      reasoning: { type: Type.STRING },
                    },
                    required: ["question_id", "assessment", "reasoning"],
                  },
                },
                recommendation: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ["evaluations", "recommendation", "reason"],
            },
          },
        }),
        VERIFY_TIMEOUT_MS,
        "Gemini answer evaluation"
      );

      const raw = response.text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.evaluations)) {
          const evals: VerificationEvaluationItem[] = params.questions.map((q) => {
            const found = parsed.evaluations.find(
              (e: { question_id: string }) => e.question_id === q.id
            );
            const rawAssessment = String(found?.assessment || "unclear").toLowerCase();
            const assessment: VerificationEvaluationItem["assessment"] =
              rawAssessment === "match" ||
              rawAssessment === "partial" ||
              rawAssessment === "mismatch" ||
              rawAssessment === "unclear"
                ? rawAssessment
                : "unclear";
            return {
              question_id: q.id,
              prompt: q.prompt,
              claimant_answer: params.answers[q.id] || "",
              assessment,
              reasoning: found?.reasoning || "Evaluated against private ownership record.",
            };
          });

          const rawRec = String(parsed.recommendation || "manual_review").toLowerCase();
          const recommendation =
            rawRec === "approve_candidate" ||
            rawRec === "manual_review" ||
            rawRec === "reject_candidate"
              ? rawRec
              : "manual_review";

          return {
            evaluations: evals,
            recommendation,
            reason: parsed.reason || "Verification evaluated by Gemini Verification Agent.",
            aiUsed: true,
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  const fallback = deterministicEvaluateAnswers(
    params.privateDetails,
    params.questions,
    params.answers
  );
  return { ...fallback, aiUsed: false };
}
