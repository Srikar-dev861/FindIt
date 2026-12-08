import crypto from "node:crypto";
import { computeMatch } from "./matching";
import { buildBaselineSeedPayload } from "./seed-data";
import { getFirebaseAdminClient } from "./firebase/admin";
import {
  computeVerificationOutcome,
  filterItemsBySearchQuery,
  hashToken,
  mapClaimRow,
  mapItemRow,
  mapLogRow,
  mapMatchRow,
  mapRecoveryRow,
  newId,
} from "./repository-shared";
import {
  AgentLogEntry,
  ClaimStatus,
  ItemCategory,
  ItemType,
  MatchStatus,
  PublicClaimSummary,
  PublicItem,
  PublicMatch,
  ServiceName,
  VerificationEvaluationItem,
  VerificationQuestion,
} from "./types";

let activeSeedPromise: Promise<void> | null = null;
let firebaseSeededOnce = false;

async function ensureFirebaseSeeded(forceReset = false): Promise<void> {
  if (!forceReset && firebaseSeededOnce) return;
  if (!forceReset && activeSeedPromise) return activeSeedPromise;

  const task = (async () => {
    const firebase = getFirebaseAdminClient();

    if (!forceReset) {
      const { count, error } = await firebase
        .from("items")
        .select("id", { count: "exact", head: true });

      if (error) {
        throw new Error(`Firebase schema query failed: ${error.message}`);
      }
      if ((count ?? 0) > 0) {
        firebaseSeededOnce = true;
        return;
      }
    }

    const { now, users, items, privateDetails, matches, logs } = buildBaselineSeedPayload();

    if (forceReset) {
      await firebase.from("recoveries").delete().neq("id", "");
      await firebase.from("claims").delete().neq("id", "");
      await firebase.from("matches").delete().neq("id", "");
      await firebase.from("private_item_details").delete().neq("id", "");
      await firebase.from("agent_logs").delete().neq("id", "");
      await firebase.from("items").delete().neq("id", "");
      await firebase.from("users").delete().like("id", "user-demo-%");
    }

    await firebase.from("users").upsert(
      users.map((u) => ({ ...u, created_at: now })),
      { onConflict: "id" }
    );

    await firebase.from("items").upsert(items, { onConflict: "id" });

    if (privateDetails.length > 0) {
      await firebase
        .from("private_item_details")
        .upsert(privateDetails, { onConflict: "id" });
    }

    if (matches.length > 0) {
      await firebase.from("matches").upsert(matches, { onConflict: "id" });
    }

    if (logs.length > 0) {
      await firebase.from("agent_logs").upsert(logs, { onConflict: "id" });
    }

    firebaseSeededOnce = true;
  })();

  if (!forceReset) {
    activeSeedPromise = task;
  }
  try {
    await task;
  } finally {
    if (!forceReset) {
      activeSeedPromise = null;
    }
  }
}

export async function firebaseLogAgentEvent(params: {
  related_item_id?: string | null;
  related_match_id?: string | null;
  service: ServiceName;
  event_type: string;
  status: AgentLogEntry["status"];
  safe_output: string;
}): Promise<AgentLogEntry> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const id = newId("log");
  const created_at = new Date().toISOString();

  const payload = {
    id,
    related_item_id: params.related_item_id ?? null,
    related_match_id: params.related_match_id ?? null,
    service: params.service,
    event_type: params.event_type,
    status: params.status,
    safe_output: params.safe_output,
    is_demo: false,
    created_at,
  };

  await firebase.from("agent_logs").insert(payload);

  return payload;
}

export async function firebaseListActivityLogs(limit = 60): Promise<AgentLogEntry[]> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const { data, error } = await firebase
    .from("agent_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data || []).map((row: Record<string, unknown>) => mapLogRow(row));
}

export async function firebaseListPublicItems(filters?: {
  q?: string;
  item_type?: ItemType | "all";
  category?: string;
  location?: string;
  status?: string;
  sort?: "newest" | "oldest";
}): Promise<PublicItem[]> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();

  let query = firebase.from("items").select("*");

  if (filters?.item_type && filters.item_type !== "all") {
    query = query.eq("item_type", filters.item_type);
  }
  if (filters?.category && filters.category !== "all") {
    query = query.eq("category", filters.category);
  }
  if (filters?.location && filters.location !== "all") {
    query = query.eq("location", filters.location);
  }
  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  query = query.order("created_at", { ascending: filters?.sort === "oldest" });

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const items = (data || []).map((row: Record<string, unknown>) => mapItemRow(row));
  return filterItemsBySearchQuery(items, filters?.q);
}

export async function firebaseGetPublicItemById(id: string): Promise<PublicItem | null> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const { data, error } = await firebase.from("items").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapItemRow(data as Record<string, unknown>) : null;
}

async function ensureGuestUserFirebase(
  name: string,
  role: "student" | "staff" | "admin" = "student"
): Promise<string> {
  const firebase = getFirebaseAdminClient();
  const cleanName = name.trim() || "Campus User";
  const id = `user-${crypto.createHash("md5").update(`${cleanName.toLowerCase()}-${role}`).digest("hex").slice(0, 10)}`;

  const { data: existing } = await firebase
    .from("users")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    await firebase.from("users").insert({
      id,
      name: cleanName,
      email: `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, ".")}@campus.edu`,
      role,
      created_at: new Date().toISOString(),
    });
  }

  return id;
}

export async function firebaseCreateItemReport(input: {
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
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const now = new Date().toISOString();
  const itemId = newId(input.item_type);
  const reporterId =
    input.reporter_id ||
    (await ensureGuestUserFirebase(
      input.reporter_name,
      input.item_type === "found" ? "staff" : "student"
    ));

  const { error: insertErr } = await firebase.from("items").insert({
    id: itemId,
    reporter_id: reporterId,
    reporter_name: input.reporter_name.trim() || "Campus Student",
    item_type: input.item_type,
    name: input.name.trim(),
    category: input.category,
    brand: input.brand?.trim() || null,
    color: input.color?.trim() || null,
    secondary_color: input.secondary_color?.trim() || null,
    description: input.description.trim(),
    identifying_features: input.identifying_features?.trim() || null,
    location: input.location,
    event_date: input.event_date,
    event_time: input.event_time?.trim() || null,
    image_url: input.image_url || null,
    status: "open",
    ai_assisted: Boolean(input.ai_assisted),
    is_demo: false,
    created_at: now,
  });

  if (insertErr) throw new Error(insertErr.message);

  if (input.item_type === "found" && input.private_details && input.private_details.length > 0) {
    const cleanSecrets = input.private_details.map((d) => d.trim()).filter(Boolean).slice(0, 5);
    if (cleanSecrets.length > 0) {
      const { error: privErr } = await firebase.from("private_item_details").insert({
        id: newId("priv"),
        item_id: itemId,
        private_details: cleanSecrets,
        created_at: now,
      });
      if (privErr) throw new Error(privErr.message);
    }
  }

  await firebaseLogAgentEvent({
    related_item_id: itemId,
    service: input.item_type === "found" ? "Intake AI" : "Matching Engine",
    event_type: `${input.item_type}_report_received`,
    status: "info",
    safe_output: `${input.item_type === "found" ? "Found" : "Lost"} report saved: "${input.name}" (${input.category}) at ${input.location}.${input.private_details?.length ? " Private ownership clues stored securely." : ""}`,
  });

  const savedItem = (await firebaseGetPublicItemById(itemId))!;
  const matches = await firebaseRunMatchingForItem(itemId);

  return { item: savedItem, matches };
}

export async function firebaseRunMatchingForItem(itemId?: string): Promise<PublicMatch[]> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();

  const { data: openRows, error } = await firebase
    .from("items")
    .select("*")
    .in("status", ["open", "matched"])
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  const items: PublicItem[] = (openRows || []).map((r: Record<string, unknown>) => mapItemRow(r));
  const targetItem = itemId ? items.find((x) => x.id === itemId) : undefined;

  const lostItems = itemId
    ? items.filter((i) => i.item_type === "lost" && (i.id === itemId || targetItem?.item_type === "found"))
    : items.filter((i) => i.item_type === "lost");
  const foundItems = itemId
    ? items.filter((i) => i.item_type === "found" && (i.id === itemId || targetItem?.item_type === "lost"))
    : items.filter((i) => i.item_type === "found");

  const { data: existingMatches } = await firebase
    .from("matches")
    .select("id, lost_item_id, found_item_id");

  const existingByPair = new Map<string, string>();
  for (const row of existingMatches || []) {
    existingByPair.set(`${row.lost_item_id}::${row.found_item_id}`, String(row.id));
  }

  const createdOrUpdatedIds: string[] = [];
  const now = new Date().toISOString();

  for (const lost of lostItems) {
    for (const found of foundItems) {
      if (itemId && lost.id !== itemId && found.id !== itemId) continue;
      const computed = computeMatch(lost, found);
      if (computed.compatible && computed.score >= 55) {
        const pairKey = `${lost.id}::${found.id}`;
        const existingId = existingByPair.get(pairKey);
        const matchId = existingId ?? newId("match");

        if (existingId) {
          await firebase
            .from("matches")
            .update({
              score: computed.score,
              explanation: computed.explanation,
              evidence: computed.evidence,
            })
            .eq("id", existingId);
        } else {
          await firebase.from("matches").insert({
            id: matchId,
            lost_item_id: lost.id,
            found_item_id: found.id,
            score: computed.score,
            explanation: computed.explanation,
            evidence: computed.evidence,
            status: "pending",
            created_at: now,
          });
        }

        await firebase
          .from("items")
          .update({ status: "matched" })
          .in("id", [lost.id, found.id])
          .eq("status", "open");

        createdOrUpdatedIds.push(matchId);

        if (!existingId) {
          await firebaseLogAgentEvent({
            related_item_id: itemId ?? found.id,
            related_match_id: matchId,
            service: "Matching Engine",
            event_type: "potential_match_detected",
            status: "success",
            safe_output: `Match (${computed.score}/100) detected between "${lost.name}" and "${found.name}".`,
          });
        }
      }
    }
  }

  if (createdOrUpdatedIds.length === 0 && itemId) {
    await firebaseLogAgentEvent({
      related_item_id: itemId,
      service: "Matching Engine",
      event_type: "matching_executed",
      status: "info",
      safe_output: "Matching engine evaluated open reports; no strong matches above threshold yet.",
    });
  }

  const enriched = await Promise.all(createdOrUpdatedIds.map((id) => firebaseGetPublicMatchById(id)));
  return enriched
    .filter((m): m is PublicMatch => m !== null)
    .sort((a, b) => b.score - a.score);
}

async function enrichMatchesBatch(matches: PublicMatch[]): Promise<PublicMatch[]> {
  if (matches.length === 0) return [];
  const firebase = getFirebaseAdminClient();

  const itemIds = Array.from(
    new Set(matches.flatMap((m) => [m.lost_item_id, m.found_item_id]))
  );
  const matchIds = matches.map((m) => m.id);

  const [{ data: itemRows }, { data: claimRows }, { data: recoveryRows }] = await Promise.all([
    firebase.from("items").select("*").in("id", itemIds),
    firebase
      .from("claims")
      .select("*")
      .in("match_id", matchIds)
      .order("created_at", { ascending: false }),
    firebase.from("recoveries").select("*").in("match_id", matchIds),
  ]);

  const itemMap = new Map<string, PublicItem>();
  for (const r of itemRows || []) {
    const item = mapItemRow(r as Record<string, unknown>);
    itemMap.set(item.id, item);
  }

  const latestClaimMap = new Map<string, PublicClaimSummary>();
  for (const r of claimRows || []) {
    const claim = mapClaimRow(r as Record<string, unknown>);
    if (!latestClaimMap.has(claim.match_id)) {
      latestClaimMap.set(claim.match_id, claim);
    }
  }

  const recoveryMap = new Map<string, ReturnType<typeof mapRecoveryRow>>();
  for (const r of recoveryRows || []) {
    const rec = mapRecoveryRow(r as Record<string, unknown>);
    recoveryMap.set(rec.match_id, rec);
  }

  return matches.map((m) => ({
    ...m,
    lost_item: itemMap.get(m.lost_item_id),
    found_item: itemMap.get(m.found_item_id),
    claim_summary: latestClaimMap.get(m.id) ?? null,
    recovery_summary: recoveryMap.get(m.id) ?? null,
  }));
}

export async function firebaseListPublicMatches(filters?: {
  status?: string;
  itemId?: string;
}): Promise<PublicMatch[]> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();

  let query = firebase
    .from("matches")
    .select("*")
    .order("score", { ascending: false })
    .order("created_at", { ascending: false });

  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters?.itemId) {
    query = query.or(`lost_item_id.eq.${filters.itemId},found_item_id.eq.${filters.itemId}`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const baseMatches = (data || []).map((r: Record<string, unknown>) => mapMatchRow(r));
  return enrichMatchesBatch(baseMatches);
}

export async function firebaseGetPublicMatchById(matchId: string): Promise<PublicMatch | null> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const { data, error } = await firebase
    .from("matches")
    .select("*")
    .eq("id", matchId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const [enriched] = await enrichMatchesBatch([mapMatchRow(data as Record<string, unknown>)]);
  return enriched ?? null;
}

export async function firebaseGetPrivateItemDetailsInternal(foundItemId: string): Promise<string[]> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const { data, error } = await firebase
    .from("private_item_details")
    .select("private_details")
    .eq("item_id", foundItemId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return [];

  const raw = data.private_details;
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [String(parsed)];
    } catch {
      return [raw];
    }
  }
  return [];
}

export async function firebaseGetLatestClaimForMatch(
  matchId: string
): Promise<PublicClaimSummary | null> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const { data, error } = await firebase
    .from("claims")
    .select("*")
    .eq("match_id", matchId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapClaimRow(data as Record<string, unknown>) : null;
}

export async function firebaseSaveInitialClaim(params: {
  matchId: string;
  claimantId?: string;
  claimantName: string;
  questions: VerificationQuestion[];
  aiUsed: boolean;
}): Promise<PublicClaimSummary> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const now = new Date().toISOString();
  const claimantId =
    params.claimantId || (await ensureGuestUserFirebase(params.claimantName, "student"));
  const claimId = newId("claim");

  const { error } = await firebase.from("claims").insert({
    id: claimId,
    match_id: params.matchId,
    claimant_id: claimantId,
    claimant_name: params.claimantName.trim() || "Student Claimant",
    status: "in_progress",
    attempts: 0,
    max_attempts: 2,
    questions: params.questions,
    evaluations: [],
    review_required: false,
    ai_used: Boolean(params.aiUsed),
    created_at: now,
    updated_at: now,
  });

  if (error) throw new Error(error.message);

  await firebase
    .from("matches")
    .update({ status: "verification_in_progress" })
    .eq("id", params.matchId)
    .eq("status", "pending");

  await firebaseLogAgentEvent({
    related_match_id: params.matchId,
    service: "Verification Agent",
    event_type: "verification_questions_generated",
    status: "info",
    safe_output: `Generated ${params.questions.length} private-detail verification question(s) for match ${params.matchId} (${params.aiUsed ? "Gemini AI" : "Deterministic fallback"}).`,
  });

  return (await firebaseGetLatestClaimForMatch(params.matchId))!;
}

export async function firebaseRecordClaimEvaluation(params: {
  claimId: string;
  matchId: string;
  evaluations: VerificationEvaluationItem[];
  recommendation: "approve_candidate" | "manual_review" | "reject_candidate";
  reason: string;
  aiUsed: boolean;
  isHighValueCategory: boolean;
}): Promise<PublicClaimSummary> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const now = new Date().toISOString();

  const { data: current, error: fetchErr } = await firebase
    .from("claims")
    .select("*")
    .eq("id", params.claimId)
    .single();

  if (fetchErr || !current) throw new Error("Claim not found.");

  const outcome = computeVerificationOutcome({
    currentAttempts: Number(current.attempts ?? 0),
    maxAttempts: Number(current.max_attempts ?? 2),
    recommendation: params.recommendation,
    reason: params.reason,
    isHighValueCategory: params.isHighValueCategory,
  });

  const { error: updErr } = await firebase
    .from("claims")
    .update({
      status: outcome.nextStatus,
      attempts: outcome.attempts,
      evaluations: params.evaluations,
      recommendation: params.recommendation,
      decision_reason: outcome.finalReason,
      review_required: outcome.reviewRequired,
      ai_used: Boolean(params.aiUsed),
      updated_at: now,
    })
    .eq("id", params.claimId);

  if (updErr) throw new Error(updErr.message);

  await firebase
    .from("matches")
    .update({ status: outcome.nextMatchStatus })
    .eq("id", params.matchId);

  await firebaseLogAgentEvent({
    related_match_id: params.matchId,
    service: "Verification Agent",
    event_type: "claim_evaluated",
    status: params.recommendation === "approve_candidate" ? "success" : "warning",
    safe_output: `Attempt ${outcome.attempts}/${outcome.maxAttempts} evaluated -> recommendation: ${params.recommendation}. Status: ${outcome.nextStatus}.`,
  });

  return (await firebaseGetLatestClaimForMatch(params.matchId))!;
}

export async function firebaseAdminReviewClaim(params: {
  matchId: string;
  decision: "approve" | "reject";
  note?: string;
  reviewerLabel?: string;
}): Promise<{ match: PublicMatch; recoveryToken?: string }> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const now = new Date().toISOString();

  const match = await firebaseGetPublicMatchById(params.matchId);
  if (!match) {
    throw new Error("Match not found");
  }

  const nextMatchStatus: MatchStatus = params.decision === "approve" ? "approved" : "rejected";
  const nextClaimStatus: ClaimStatus = params.decision === "approve" ? "approved" : "rejected";
  let rawToken: string | undefined;

  await firebase.from("matches").update({ status: nextMatchStatus }).eq("id", params.matchId);

  const { data: existingClaim } = await firebase
    .from("claims")
    .select("id")
    .eq("match_id", params.matchId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingClaim) {
    await firebase
      .from("claims")
      .update({
        status: nextClaimStatus,
        decision_reason:
          params.note?.trim() ||
          (params.decision === "approve"
            ? "Approved by campus desk staff."
            : "Rejected by campus desk staff."),
        updated_at: now,
      })
      .eq("id", existingClaim.id);
  }

  if (params.decision === "approve") {
    await firebase
      .from("items")
      .update({ status: "claimed" })
      .in("id", [match.lost_item_id, match.found_item_id]);

    rawToken = crypto.randomBytes(20).toString("hex");
    const tokenHash = hashToken(rawToken);

    const { data: existingRec } = await firebase
      .from("recoveries")
      .select("id")
      .eq("match_id", params.matchId)
      .maybeSingle();

    if (existingRec) {
      await firebase
        .from("recoveries")
        .update({
          token_hash: tokenHash,
          status: "issued",
          completed_at: null,
          created_at: now,
        })
        .eq("match_id", params.matchId);
    } else {
      await firebase.from("recoveries").insert({
        id: newId("rec"),
        match_id: params.matchId,
        token_hash: tokenHash,
        status: "issued",
        created_at: now,
      });
    }
  } else {
    await firebase
      .from("items")
      .update({ status: "open" })
      .in("id", [match.lost_item_id, match.found_item_id])
      .neq("status", "recovered");
  }

  const actor = params.reviewerLabel || "Campus staff";
  await firebaseLogAgentEvent({
    related_match_id: params.matchId,
    service: "Admin Review",
    event_type: params.decision === "approve" ? "claim_approved" : "claim_rejected",
    status: params.decision === "approve" ? "success" : "warning",
    safe_output: `${actor} ${params.decision}d claim for match ${params.matchId}.${params.decision === "approve" ? " Single-use recovery token issued." : ""}`,
  });

  return {
    match: (await firebaseGetPublicMatchById(params.matchId))!,
    recoveryToken: rawToken,
  };
}

export async function firebaseCompleteHandover(params: {
  matchId: string;
  token?: string;
  adminConfirmed?: boolean;
}): Promise<PublicMatch> {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();
  const now = new Date().toISOString();

  const match = await firebaseGetPublicMatchById(params.matchId);
  if (!match) {
    throw new Error("Match not found.");
  }
  if (match.status === "recovered") {
    throw new Error("This item has already been marked recovered.");
  }
  if (match.status !== "approved") {
    throw new Error("Match must be approved before handover can be completed.");
  }

  const { data: recovery } = await firebase
    .from("recoveries")
    .select("*")
    .eq("match_id", params.matchId)
    .maybeSingle();

  if (!recovery) {
    throw new Error("No recovery record exists for this match.");
  }
  if (recovery.status === "completed") {
    throw new Error("Recovery token has already been used.");
  }

  if (!params.adminConfirmed) {
    if (!params.token || !params.token.trim()) {
      throw new Error("A valid single-use recovery token or admin confirmation is required.");
    }
    const providedHash = hashToken(params.token.trim());
    if (providedHash !== recovery.token_hash) {
      throw new Error(
        "Invalid recovery token. Please verify the QR code or request admin confirmation."
      );
    }
  }

  await firebase
    .from("recoveries")
    .update({ status: "completed", completed_at: now })
    .eq("match_id", params.matchId);
  await firebase.from("matches").update({ status: "recovered" }).eq("id", params.matchId);
  await firebase
    .from("items")
    .update({ status: "recovered" })
    .in("id", [match.lost_item_id, match.found_item_id]);

  await firebaseLogAgentEvent({
    related_item_id: match.found_item_id,
    related_match_id: params.matchId,
    service: "Recovery Service",
    event_type: "handover_completed",
    status: "success",
    safe_output: `Handover completed for match ${params.matchId} via ${params.adminConfirmed ? "admin desk confirmation" : "single-use QR token"}.`,
  });

  return (await firebaseGetPublicMatchById(params.matchId))!;
}

export async function firebaseGetAdminMetrics() {
  await ensureFirebaseSeeded();
  const firebase = getFirebaseAdminClient();

  const [
    totalReportsRes,
    openLostRes,
    foundReportsRes,
    potentialMatchesRes,
    pendingReviewsRes,
    recoveredItemsRes,
  ] = await Promise.all([
    firebase.from("items").select("id", { count: "exact", head: true }),
    firebase
      .from("items")
      .select("id", { count: "exact", head: true })
      .eq("item_type", "lost")
      .in("status", ["open", "matched"]),
    firebase
      .from("items")
      .select("id", { count: "exact", head: true })
      .eq("item_type", "found"),
    firebase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .neq("status", "rejected"),
    firebase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("status", "needs_review"),
    firebase
      .from("matches")
      .select("id", { count: "exact", head: true })
      .eq("status", "recovered"),
  ]);

  return {
    totalReports: totalReportsRes.count ?? 0,
    openLost: openLostRes.count ?? 0,
    foundReports: foundReportsRes.count ?? 0,
    potentialMatches: potentialMatchesRes.count ?? 0,
    pendingReviews: pendingReviewsRes.count ?? 0,
    recoveredItems: recoveredItemsRes.count ?? 0,
  };
}

export async function firebaseResetAllDemoData() {
  await ensureFirebaseSeeded(true);
}

