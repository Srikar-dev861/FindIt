export const ITEM_CATEGORIES = [
  "Electronics",
  "Wallets",
  "ID cards",
  "Books",
  "Clothing",
  "Bags",
  "Keys",
  "Accessories",
  "Other",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const CAMPUS_LOCATIONS = [
  "Main Library",
  "Student Union & Cafeteria",
  "Engineering Building",
  "Science Complex",
  "Lecture Hall A–C",
  "Campus Recreation Center",
  "North Residence Quad",
  "Bus Loop & Transit Hub",
  "Arts & Humanities Wing",
  "Security & Campus Desk",
] as const;

export type ItemType = "lost" | "found";

export type ItemStatus = "open" | "matched" | "claimed" | "recovered";

export type MatchStatus =
  | "pending"
  | "verification_in_progress"
  | "needs_review"
  | "approved"
  | "rejected"
  | "recovered";

export type ClaimStatus =
  | "pending"
  | "in_progress"
  | "needs_review"
  | "approved"
  | "rejected";

export type ServiceName =
  | "Intake AI"
  | "Matching Engine"
  | "Verification Agent"
  | "Recovery Service"
  | "Admin Review";

export interface PublicItem {
  id: string;
  reporter_id: string;
  reporter_name: string;
  item_type: ItemType;
  name: string;
  category: ItemCategory;
  brand: string | null;
  color: string | null;
  secondary_color: string | null;
  description: string;
  identifying_features: string | null;
  location: string;
  event_date: string;
  event_time: string | null;
  image_url: string | null;
  status: ItemStatus;
  ai_assisted: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface MatchEvidence {
  matching_attributes: string[];
  conflicting_attributes: string[];
  missing_information: string[];
  signal_breakdown: {
    category: number;
    attributes: number;
    description: number;
    time: number;
    location: number;
  };
  band: "Strong potential match" | "Possible match" | "Low confidence";
}

export interface PublicMatch {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  score: number;
  explanation: string;
  evidence: MatchEvidence;
  status: MatchStatus;
  created_at: string;
  lost_item?: PublicItem;
  found_item?: PublicItem;
  claim_summary?: PublicClaimSummary | null;
  recovery_summary?: PublicRecoverySummary | null;
}

export interface VerificationQuestion {
  id: string;
  prompt: string;
  hint: string;
}

export interface VerificationEvaluationItem {
  question_id: string;
  prompt: string;
  claimant_answer: string;
  assessment: "match" | "partial" | "mismatch" | "unclear";
  reasoning: string;
}

export interface PublicClaimSummary {
  id: string;
  match_id: string;
  claimant_name: string;
  status: ClaimStatus;
  attempts: number;
  max_attempts: number;
  questions: VerificationQuestion[];
  evaluations: VerificationEvaluationItem[];
  recommendation: "approve_candidate" | "manual_review" | "reject_candidate" | null;
  decision_reason: string | null;
  review_required: boolean;
  ai_used: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicRecoverySummary {
  id: string;
  match_id: string;
  status: "issued" | "completed";
  created_at: string;
  completed_at: string | null;
}

export interface AgentLogEntry {
  id: string;
  related_item_id: string | null;
  related_match_id: string | null;
  service: ServiceName;
  event_type: string;
  status: "success" | "warning" | "error" | "info";
  safe_output: string;
  is_demo: boolean;
  created_at: string;
}

export interface ExtractedAttributes {
  category: ItemCategory | "Unknown";
  object_name: string | null;
  brand: string | null;
  main_color: string | null;
  secondary_color: string | null;
  visible_identifying_features: string | null;
  visible_text: string | null;
  physical_condition: string | null;
  confidence: {
    category: number;
    object_name: number;
    brand: number;
    colors: number;
    overall: number;
  };
  ai_used: boolean;
  model: string | null;
  notice?: string;
}

export const HIGH_VALUE_CATEGORIES = new Set<ItemCategory>([
  "Electronics",
  "Wallets",
  "ID cards",
  "Keys",
]);
