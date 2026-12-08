import { isFirebaseConfigured } from "./env";
import {
  sqliteAdminReviewClaim,
  sqliteCompleteHandover,
  sqliteCreateItemReport,
  sqliteGetAdminMetrics,
  sqliteGetLatestClaimForMatch,
  sqliteGetPrivateItemDetailsInternal,
  sqliteGetPublicItemById,
  sqliteGetPublicMatchById,
  sqliteListActivityLogs,
  sqliteListPublicItems,
  sqliteListPublicMatches,
  sqliteLogAgentEvent,
  sqliteRecordClaimEvaluation,
  sqliteResetAllDemoData,
  sqliteRunMatchingForItem,
  sqliteSaveInitialClaim,
} from "./repository-sqlite";
import {
  firebaseAdminReviewClaim,
  firebaseCompleteHandover,
  firebaseCreateItemReport,
  firebaseGetAdminMetrics,
  firebaseGetLatestClaimForMatch,
  firebaseGetPrivateItemDetailsInternal,
  firebaseGetPublicItemById,
  firebaseGetPublicMatchById,
  firebaseListActivityLogs,
  firebaseListPublicItems,
  firebaseListPublicMatches,
  firebaseLogAgentEvent,
  firebaseRecordClaimEvaluation,
  firebaseResetAllDemoData,
  firebaseRunMatchingForItem,
  firebaseSaveInitialClaim,
} from "./repository-firebase";
import {
  AgentLogEntry,
  ItemCategory,
  ItemType,
  PublicClaimSummary,
  PublicItem,
  PublicMatch,
  ServiceName,
  VerificationEvaluationItem,
  VerificationQuestion,
} from "./types";

export async function logAgentEvent(params: {
  related_item_id?: string | null;
  related_match_id?: string | null;
  service: ServiceName;
  event_type: string;
  status: AgentLogEntry["status"];
  safe_output: string;
}): Promise<AgentLogEntry> {
  if (isFirebaseConfigured()) return firebaseLogAgentEvent(params);
  return sqliteLogAgentEvent(params);
}

export async function listActivityLogs(limit = 60): Promise<AgentLogEntry[]> {
  if (isFirebaseConfigured()) return firebaseListActivityLogs(limit);
  return sqliteListActivityLogs(limit);
}

export async function listPublicItems(filters?: {
  q?: string;
  item_type?: ItemType | "all";
  category?: string;
  location?: string;
  status?: string;
  sort?: "newest" | "oldest";
}): Promise<PublicItem[]> {
  if (isFirebaseConfigured()) return firebaseListPublicItems(filters);
  return sqliteListPublicItems(filters);
}

export async function getPublicItemById(id: string): Promise<PublicItem | null> {
  if (isFirebaseConfigured()) return firebaseGetPublicItemById(id);
  return sqliteGetPublicItemById(id);
}

export async function createItemReport(input: {
  item_type: ItemType;
  reporter_id?: string;
  reporter_name: string;
  name: string;
  category: ItemCategory;
  brand?: string | null;
  color?: string | null;
  secondary_color?: string | null;
  description: string;
  identifying_features?: string | null;
  location: string;
  event_date: string;
  event_time?: string | null;
  image_url?: string | null;
  ai_assisted?: boolean;
  private_details?: string[];
}): Promise<{ item: PublicItem; matches: PublicMatch[] }> {
  if (isFirebaseConfigured()) return firebaseCreateItemReport(input);
  return sqliteCreateItemReport(input);
}

export async function runMatchingForItem(itemId?: string): Promise<PublicMatch[]> {
  if (isFirebaseConfigured()) return firebaseRunMatchingForItem(itemId);
  return sqliteRunMatchingForItem(itemId);
}

export async function listPublicMatches(filters?: {
  status?: string;
  itemId?: string;
}): Promise<PublicMatch[]> {
  if (isFirebaseConfigured()) return firebaseListPublicMatches(filters);
  return sqliteListPublicMatches(filters);
}

export async function getPublicMatchById(matchId: string): Promise<PublicMatch | null> {
  if (isFirebaseConfigured()) return firebaseGetPublicMatchById(matchId);
  return sqliteGetPublicMatchById(matchId);
}

/**
 * STRICTLY INTERNAL SERVER-ONLY ACCESSOR.
 * Never call from public GET item/match routes or pass directly to frontend props.
 */
export async function getPrivateItemDetailsInternal(foundItemId: string): Promise<string[]> {
  if (isFirebaseConfigured()) return firebaseGetPrivateItemDetailsInternal(foundItemId);
  return sqliteGetPrivateItemDetailsInternal(foundItemId);
}

export async function getLatestClaimForMatch(
  matchId: string
): Promise<PublicClaimSummary | null> {
  if (isFirebaseConfigured()) return firebaseGetLatestClaimForMatch(matchId);
  return sqliteGetLatestClaimForMatch(matchId);
}

export async function saveInitialClaim(params: {
  matchId: string;
  claimantId?: string;
  claimantName: string;
  questions: VerificationQuestion[];
  aiUsed: boolean;
}): Promise<PublicClaimSummary> {
  if (isFirebaseConfigured()) return firebaseSaveInitialClaim(params);
  return sqliteSaveInitialClaim(params);
}

export async function recordClaimEvaluation(params: {
  claimId: string;
  matchId: string;
  evaluations: VerificationEvaluationItem[];
  recommendation: "approve_candidate" | "manual_review" | "reject_candidate";
  reason: string;
  aiUsed: boolean;
  isHighValueCategory: boolean;
}): Promise<PublicClaimSummary> {
  if (isFirebaseConfigured()) return firebaseRecordClaimEvaluation(params);
  return sqliteRecordClaimEvaluation(params);
}

export async function adminReviewClaim(params: {
  matchId: string;
  decision: "approve" | "reject";
  note?: string;
  reviewerLabel?: string;
}): Promise<{ match: PublicMatch; recoveryToken?: string }> {
  if (isFirebaseConfigured()) return firebaseAdminReviewClaim(params);
  return sqliteAdminReviewClaim(params);
}

export async function completeHandover(params: {
  matchId: string;
  token?: string;
  adminConfirmed?: boolean;
}): Promise<PublicMatch> {
  if (isFirebaseConfigured()) return firebaseCompleteHandover(params);
  return sqliteCompleteHandover(params);
}

export async function getAdminMetrics() {
  if (isFirebaseConfigured()) return firebaseGetAdminMetrics();
  return sqliteGetAdminMetrics();
}

export async function resetAllDemoData() {
  if (isFirebaseConfigured()) return firebaseResetAllDemoData();
  sqliteResetAllDemoData();
}

