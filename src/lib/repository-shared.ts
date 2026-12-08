import crypto from "node:crypto";
import {
  AgentLogEntry,
  ClaimStatus,
  ItemCategory,
  ItemType,
  MatchEvidence,
  MatchStatus,
  PublicClaimSummary,
  PublicItem,
  PublicMatch,
  PublicRecoverySummary,
  ServiceName,
  VerificationEvaluationItem,
  VerificationQuestion,
} from "./types";

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function parseJsonValue<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

export function mapItemRow(row: Record<string, unknown>): PublicItem {
  return {
    id: String(row.id),
    reporter_id: String(row.reporter_id),
    reporter_name: String(row.reporter_name || "Campus Student"),
    item_type: row.item_type as ItemType,
    name: String(row.name),
    category: row.category as ItemCategory,
    brand: row.brand ? String(row.brand) : null,
    color: row.color ? String(row.color) : null,
    secondary_color: row.secondary_color ? String(row.secondary_color) : null,
    description: String(row.description),
    identifying_features: row.identifying_features ? String(row.identifying_features) : null,
    location: String(row.location),
    event_date: String(row.event_date),
    event_time: row.event_time ? String(row.event_time) : null,
    image_url: row.image_url ? String(row.image_url) : null,
    status: row.status as PublicItem["status"],
    ai_assisted: Boolean(row.ai_assisted),
    is_demo: Boolean(row.is_demo),
    created_at: String(row.created_at),
  };
}

export function mapClaimRow(row: Record<string, unknown>): PublicClaimSummary {
  return {
    id: String(row.id),
    match_id: String(row.match_id),
    claimant_name: String(row.claimant_name || "Student Claimant"),
    status: row.status as ClaimStatus,
    attempts: Number(row.attempts ?? 0),
    max_attempts: Number(row.max_attempts ?? 2),
    questions: parseJsonValue<VerificationQuestion[]>(row.questions, []),
    evaluations: parseJsonValue<VerificationEvaluationItem[]>(row.evaluations, []),
    recommendation: row.recommendation
      ? (String(row.recommendation) as PublicClaimSummary["recommendation"])
      : null,
    decision_reason: row.decision_reason ? String(row.decision_reason) : null,
    review_required: Boolean(row.review_required),
    ai_used: Boolean(row.ai_used),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function mapRecoveryRow(row: Record<string, unknown>): PublicRecoverySummary {
  return {
    id: String(row.id),
    match_id: String(row.match_id),
    status: row.status as "issued" | "completed",
    created_at: String(row.created_at),
    completed_at: row.completed_at ? String(row.completed_at) : null,
  };
}

export function mapMatchRow(row: Record<string, unknown>): PublicMatch {
  return {
    id: String(row.id),
    lost_item_id: String(row.lost_item_id),
    found_item_id: String(row.found_item_id),
    score: Number(row.score),
    explanation: String(row.explanation),
    evidence: parseJsonValue<MatchEvidence>(row.evidence, {
      matching_attributes: [],
      conflicting_attributes: [],
      missing_information: [],
      signal_breakdown: {
        category: 0,
        attributes: 0,
        description: 0,
        time: 0,
        location: 0,
      },
      band: "Low confidence",
    }),
    status: row.status as MatchStatus,
    created_at: String(row.created_at),
  };
}

export function mapLogRow(r: Record<string, unknown>): AgentLogEntry {
  return {
    id: String(r.id),
    related_item_id: r.related_item_id ? String(r.related_item_id) : null,
    related_match_id: r.related_match_id ? String(r.related_match_id) : null,
    service: r.service as ServiceName,
    event_type: String(r.event_type),
    status: r.status as AgentLogEntry["status"],
    safe_output: String(r.safe_output),
    is_demo: Boolean(r.is_demo),
    created_at: String(r.created_at),
  };
}

export function filterItemsBySearchQuery(items: PublicItem[], q?: string): PublicItem[] {
  if (!q || q.trim().length === 0) return items;

  const terms = q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (terms.length === 0) return items;

  return items.filter((item) => {
    const haystack = [
      item.name,
      item.category,
      item.brand || "",
      item.color || "",
      item.secondary_color || "",
      item.description,
      item.identifying_features || "",
      item.location,
    ]
      .join(" ")
      .toLowerCase();

    const hits = terms.filter((t) => haystack.includes(t)).length;
    return hits >= Math.max(1, Math.ceil(terms.length * 0.4));
  });
}

export function computeVerificationOutcome(params: {
  currentAttempts: number;
  maxAttempts: number;
  recommendation: "approve_candidate" | "manual_review" | "reject_candidate";
  reason: string;
  isHighValueCategory: boolean;
}) {
  const attempts = params.currentAttempts + 1;
  const maxAttempts = params.maxAttempts || 2;

  let nextStatus: ClaimStatus = "needs_review";
  let nextMatchStatus: MatchStatus = "needs_review";
  let reviewRequired = true;

  if (params.recommendation === "approve_candidate") {
    nextStatus = "needs_review";
    nextMatchStatus = "needs_review";
    reviewRequired = true;
  } else if (params.recommendation === "reject_candidate") {
    if (attempts >= maxAttempts) {
      nextStatus = "needs_review";
      nextMatchStatus = "needs_review";
      reviewRequired = true;
    } else {
      nextStatus = "in_progress";
      nextMatchStatus = "verification_in_progress";
      reviewRequired = false;
    }
  } else {
    nextStatus = "needs_review";
    nextMatchStatus = "needs_review";
    reviewRequired = true;
  }

  const finalReason =
    params.recommendation === "approve_candidate" && params.isHighValueCategory
      ? `${params.reason} High-value category requires final admin/desk confirmation.`
      : attempts >= maxAttempts && params.recommendation === "reject_candidate"
        ? `${params.reason} Maximum verification attempts (${maxAttempts}) reached; routed to admin review.`
        : params.reason;

  return {
    attempts,
    maxAttempts,
    nextStatus,
    nextMatchStatus,
    reviewRequired,
    finalReason,
  };
}
