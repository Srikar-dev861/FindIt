import crypto from "node:crypto";
import { getDb } from "./db";
import { ensureSeeded } from "./seed";
import { computeMatch } from "./matching";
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

export function sqliteLogAgentEvent(params: {
  related_item_id?: string | null;
  related_match_id?: string | null;
  service: ServiceName;
  event_type: string;
  status: AgentLogEntry["status"];
  safe_output: string;
}): AgentLogEntry {
  ensureSeeded();
  const db = getDb();
  const id = newId("log");
  const created_at = new Date().toISOString();

  db.prepare(`
    INSERT INTO agent_logs (id, related_item_id, related_match_id, service, event_type, status, safe_output, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    id,
    params.related_item_id ?? null,
    params.related_match_id ?? null,
    params.service,
    params.event_type,
    params.status,
    params.safe_output,
    created_at
  );

  return {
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
}

export function sqliteListActivityLogs(limit = 60): AgentLogEntry[] {
  ensureSeeded();
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM agent_logs ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];

  return rows.map(mapLogRow);
}

export function sqliteListPublicItems(filters?: {
  q?: string;
  item_type?: ItemType | "all";
  category?: string;
  location?: string;
  status?: string;
  sort?: "newest" | "oldest";
}): PublicItem[] {
  ensureSeeded();
  const db = getDb();

  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.item_type && filters.item_type !== "all") {
    clauses.push("item_type = ?");
    params.push(filters.item_type);
  }
  if (filters?.category && filters.category !== "all") {
    clauses.push("category = ?");
    params.push(filters.category);
  }
  if (filters?.location && filters.location !== "all") {
    clauses.push("location = ?");
    params.push(filters.location);
  }
  if (filters?.status && filters.status !== "all") {
    clauses.push("status = ?");
    params.push(filters.status);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const orderSql = filters?.sort === "oldest" ? "ORDER BY created_at ASC" : "ORDER BY created_at DESC";

  const rows = db
    .prepare(`SELECT * FROM items ${whereSql} ${orderSql}`)
    .all(...params) as Record<string, unknown>[];

  return filterItemsBySearchQuery(rows.map(mapItemRow), filters?.q);
}

export function sqliteGetPublicItemById(id: string): PublicItem | null {
  ensureSeeded();
  const db = getDb();
  const row = db.prepare("SELECT * FROM items WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return row ? mapItemRow(row) : null;
}

function ensureGuestUser(name: string, role: "student" | "staff" | "admin" = "student"): string {
  const db = getDb();
  const cleanName = name.trim() || "Campus User";
  const id = `user-${crypto.createHash("md5").update(`${cleanName.toLowerCase()}-${role}`).digest("hex").slice(0, 10)}`;
  const existing = db.prepare("SELECT id FROM users WHERE id = ?").get(id) as { id: string } | undefined;
  if (!existing) {
    db.prepare("INSERT INTO users (id, name, email, role, created_at) VALUES (?, ?, ?, ?, ?)").run(
      id,
      cleanName,
      `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, ".")}@campus.edu`,
      role,
      new Date().toISOString()
    );
  }
  return id;
}

export function sqliteCreateItemReport(input: {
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
}): { item: PublicItem; matches: PublicMatch[] } {
  ensureSeeded();
  const db = getDb();
  const now = new Date().toISOString();
  const itemId = newId(input.item_type);
  const reporterId =
    input.reporter_id ||
    ensureGuestUser(input.reporter_name, input.item_type === "found" ? "staff" : "student");

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO items (
        id, reporter_id, reporter_name, item_type, name, category, brand, color, secondary_color,
        description, identifying_features, location, event_date, event_time, image_url,
        status, ai_assisted, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, 0, ?)
    `).run(
      itemId,
      reporterId,
      input.reporter_name.trim() || "Campus Student",
      input.item_type,
      input.name.trim(),
      input.category,
      input.brand?.trim() || null,
      input.color?.trim() || null,
      input.secondary_color?.trim() || null,
      input.description.trim(),
      input.identifying_features?.trim() || null,
      input.location,
      input.event_date,
      input.event_time?.trim() || null,
      input.image_url || null,
      input.ai_assisted ? 1 : 0,
      now
    );

    if (input.item_type === "found" && input.private_details && input.private_details.length > 0) {
      const cleanSecrets = input.private_details.map((d) => d.trim()).filter(Boolean).slice(0, 5);
      if (cleanSecrets.length > 0) {
        db.prepare(`
          INSERT INTO private_item_details (id, item_id, private_details, created_at)
          VALUES (?, ?, ?, ?)
        `).run(newId("priv"), itemId, JSON.stringify(cleanSecrets), now);
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  sqliteLogAgentEvent({
    related_item_id: itemId,
    service: input.item_type === "found" ? "Intake AI" : "Matching Engine",
    event_type: `${input.item_type}_report_received`,
    status: "info",
    safe_output: `${input.item_type === "found" ? "Found" : "Lost"} report saved: "${input.name}" (${input.category}) at ${input.location}.${input.private_details?.length ? " Private ownership clues stored securely." : ""}`,
  });

  const savedItem = sqliteGetPublicItemById(itemId)!;
  const matches = sqliteRunMatchingForItem(itemId);

  return { item: savedItem, matches };
}

export function sqliteRunMatchingForItem(itemId?: string): PublicMatch[] {
  ensureSeeded();
  const db = getDb();
  const allOpenOrMatched = db
    .prepare("SELECT * FROM items WHERE status IN ('open', 'matched') ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];

  const items = allOpenOrMatched.map(mapItemRow);
  const lostItems = itemId
    ? items.filter((i) => i.item_type === "lost" && (i.id === itemId || items.find((x) => x.id === itemId)?.item_type === "found"))
    : items.filter((i) => i.item_type === "lost");
  const foundItems = itemId
    ? items.filter((i) => i.item_type === "found" && (i.id === itemId || items.find((x) => x.id === itemId)?.item_type === "lost"))
    : items.filter((i) => i.item_type === "found");

  const upsertMatch = db.prepare(`
    INSERT INTO matches (id, lost_item_id, found_item_id, score, explanation, evidence, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    ON CONFLICT(lost_item_id, found_item_id) DO UPDATE SET
      score = excluded.score,
      explanation = excluded.explanation,
      evidence = excluded.evidence
  `);
  const markMatched = db.prepare("UPDATE items SET status = 'matched' WHERE id = ? AND status = 'open'");

  const createdOrUpdatedIds: string[] = [];
  const now = new Date().toISOString();

  for (const lost of lostItems) {
    for (const found of foundItems) {
      if (itemId && lost.id !== itemId && found.id !== itemId) continue;
      const computed = computeMatch(lost, found);
      if (computed.compatible && computed.score >= 55) {
        const existing = db
          .prepare("SELECT id FROM matches WHERE lost_item_id = ? AND found_item_id = ?")
          .get(lost.id, found.id) as { id: string } | undefined;
        const matchId = existing?.id ?? newId("match");

        upsertMatch.run(
          matchId,
          lost.id,
          found.id,
          computed.score,
          computed.explanation,
          JSON.stringify(computed.evidence),
          now
        );
        markMatched.run(lost.id);
        markMatched.run(found.id);
        createdOrUpdatedIds.push(matchId);

        if (!existing) {
          sqliteLogAgentEvent({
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
    sqliteLogAgentEvent({
      related_item_id: itemId,
      service: "Matching Engine",
      event_type: "matching_executed",
      status: "info",
      safe_output: "Matching engine evaluated open reports; no strong matches above threshold yet.",
    });
  }

  return createdOrUpdatedIds
    .map((id) => sqliteGetPublicMatchById(id))
    .filter((m): m is PublicMatch => m !== null)
    .sort((a, b) => b.score - a.score);
}

function enrichMatch(match: PublicMatch): PublicMatch {
  const db = getDb();
  const lost = sqliteGetPublicItemById(match.lost_item_id) ?? undefined;
  const found = sqliteGetPublicItemById(match.found_item_id) ?? undefined;

  const claimRow = db
    .prepare("SELECT * FROM claims WHERE match_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(match.id) as Record<string, unknown> | undefined;

  const recoveryRow = db
    .prepare("SELECT * FROM recoveries WHERE match_id = ?")
    .get(match.id) as Record<string, unknown> | undefined;

  return {
    ...match,
    lost_item: lost,
    found_item: found,
    claim_summary: claimRow ? mapClaimRow(claimRow) : null,
    recovery_summary: recoveryRow ? mapRecoveryRow(recoveryRow) : null,
  };
}

export function sqliteListPublicMatches(filters?: { status?: string; itemId?: string }): PublicMatch[] {
  ensureSeeded();
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM matches ORDER BY score DESC, created_at DESC")
    .all() as Record<string, unknown>[];

  let matches = rows.map(mapMatchRow);

  if (filters?.status && filters.status !== "all") {
    matches = matches.filter((m) => m.status === filters.status);
  }
  if (filters?.itemId) {
    matches = matches.filter(
      (m) => m.lost_item_id === filters.itemId || m.found_item_id === filters.itemId
    );
  }

  return matches.map((m) => enrichMatch(m));
}

export function sqliteGetPublicMatchById(matchId: string): PublicMatch | null {
  ensureSeeded();
  const db = getDb();
  const row = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return enrichMatch(mapMatchRow(row));
}

export function sqliteGetPrivateItemDetailsInternal(foundItemId: string): string[] {
  ensureSeeded();
  const db = getDb();
  const row = db
    .prepare("SELECT private_details FROM private_item_details WHERE item_id = ?")
    .get(foundItemId) as { private_details: string } | undefined;

  if (!row) return [];
  try {
    const parsed = JSON.parse(row.private_details);
    return Array.isArray(parsed) ? parsed.map(String) : [String(parsed)];
  } catch {
    return [row.private_details];
  }
}

export function sqliteGetLatestClaimForMatch(matchId: string): PublicClaimSummary | null {
  ensureSeeded();
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM claims WHERE match_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(matchId) as Record<string, unknown> | undefined;
  return row ? mapClaimRow(row) : null;
}

export function sqliteSaveInitialClaim(params: {
  matchId: string;
  claimantId?: string;
  claimantName: string;
  questions: VerificationQuestion[];
  aiUsed: boolean;
}): PublicClaimSummary {
  ensureSeeded();
  const db = getDb();
  const now = new Date().toISOString();
  const claimantId = params.claimantId || ensureGuestUser(params.claimantName, "student");
  const claimId = newId("claim");

  db.exec("BEGIN");
  try {
    db.prepare(`
      INSERT INTO claims (
        id, match_id, claimant_id, claimant_name, status, attempts, max_attempts,
        questions, evaluations, review_required, ai_used, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'in_progress', 0, 2, ?, '[]', 0, ?, ?, ?)
    `).run(
      claimId,
      params.matchId,
      claimantId,
      params.claimantName.trim() || "Student Claimant",
      JSON.stringify(params.questions),
      params.aiUsed ? 1 : 0,
      now,
      now
    );

    db.prepare("UPDATE matches SET status = 'verification_in_progress' WHERE id = ? AND status = 'pending'").run(
      params.matchId
    );
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  sqliteLogAgentEvent({
    related_match_id: params.matchId,
    service: "Verification Agent",
    event_type: "verification_questions_generated",
    status: "info",
    safe_output: `Generated ${params.questions.length} private-detail verification question(s) for match ${params.matchId} (${params.aiUsed ? "Gemini AI" : "Deterministic fallback"}).`,
  });

  return sqliteGetLatestClaimForMatch(params.matchId)!;
}

export function sqliteRecordClaimEvaluation(params: {
  claimId: string;
  matchId: string;
  evaluations: VerificationEvaluationItem[];
  recommendation: "approve_candidate" | "manual_review" | "reject_candidate";
  reason: string;
  aiUsed: boolean;
  isHighValueCategory: boolean;
}): PublicClaimSummary {
  ensureSeeded();
  const db = getDb();
  const now = new Date().toISOString();

  const current = db.prepare("SELECT * FROM claims WHERE id = ?").get(params.claimId) as Record<
    string,
    unknown
  >;

  const outcome = computeVerificationOutcome({
    currentAttempts: Number(current.attempts ?? 0),
    maxAttempts: Number(current.max_attempts ?? 2),
    recommendation: params.recommendation,
    reason: params.reason,
    isHighValueCategory: params.isHighValueCategory,
  });

  db.exec("BEGIN");
  try {
    db.prepare(`
      UPDATE claims SET
        status = ?,
        attempts = ?,
        evaluations = ?,
        recommendation = ?,
        decision_reason = ?,
        review_required = ?,
        ai_used = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      outcome.nextStatus,
      outcome.attempts,
      JSON.stringify(params.evaluations),
      params.recommendation,
      outcome.finalReason,
      outcome.reviewRequired ? 1 : 0,
      params.aiUsed ? 1 : 0,
      now,
      params.claimId
    );

    db.prepare("UPDATE matches SET status = ? WHERE id = ?").run(
      outcome.nextMatchStatus,
      params.matchId
    );
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  sqliteLogAgentEvent({
    related_match_id: params.matchId,
    service: "Verification Agent",
    event_type: "claim_evaluated",
    status: params.recommendation === "approve_candidate" ? "success" : "warning",
    safe_output: `Attempt ${outcome.attempts}/${outcome.maxAttempts} evaluated -> recommendation: ${params.recommendation}. Status: ${outcome.nextStatus}.`,
  });

  return sqliteGetLatestClaimForMatch(params.matchId)!;
}

export function sqliteAdminReviewClaim(params: {
  matchId: string;
  decision: "approve" | "reject";
  note?: string;
  reviewerLabel?: string;
}): { match: PublicMatch; recoveryToken?: string } {
  ensureSeeded();
  const db = getDb();
  const now = new Date().toISOString();

  const match = sqliteGetPublicMatchById(params.matchId);
  if (!match) {
    throw new Error("Match not found");
  }

  const nextMatchStatus: MatchStatus = params.decision === "approve" ? "approved" : "rejected";
  const nextClaimStatus: ClaimStatus = params.decision === "approve" ? "approved" : "rejected";
  let rawToken: string | undefined;

  db.exec("BEGIN");
  try {
    db.prepare("UPDATE matches SET status = ? WHERE id = ?").run(nextMatchStatus, params.matchId);

    const existingClaim = db
      .prepare("SELECT id FROM claims WHERE match_id = ? ORDER BY created_at DESC LIMIT 1")
      .get(params.matchId) as { id: string } | undefined;

    if (existingClaim) {
      db.prepare(`
        UPDATE claims SET status = ?, decision_reason = COALESCE(?, decision_reason), updated_at = ?
        WHERE id = ?
      `).run(
        nextClaimStatus,
        params.note?.trim() ||
          (params.decision === "approve"
            ? "Approved by campus desk admin."
            : "Rejected by campus desk admin."),
        now,
        existingClaim.id
      );
    }

    if (params.decision === "approve") {
      db.prepare("UPDATE items SET status = 'claimed' WHERE id IN (?, ?)").run(
        match.lost_item_id,
        match.found_item_id
      );

      rawToken = crypto.randomBytes(20).toString("hex");
      const tokenHash = hashToken(rawToken);
      const existingRecovery = db
        .prepare("SELECT id FROM recoveries WHERE match_id = ?")
        .get(params.matchId) as { id: string } | undefined;

      if (existingRecovery) {
        db.prepare(`
          UPDATE recoveries SET token_hash = ?, status = 'issued', completed_at = NULL, created_at = ?
          WHERE match_id = ?
        `).run(tokenHash, now, params.matchId);
      } else {
        db.prepare(`
          INSERT INTO recoveries (id, match_id, token_hash, status, created_at)
          VALUES (?, ?, ?, 'issued', ?)
        `).run(newId("rec"), params.matchId, tokenHash, now);
      }
    } else {
      db.prepare(
        "UPDATE items SET status = 'open' WHERE id IN (?, ?) AND status != 'recovered'"
      ).run(match.lost_item_id, match.found_item_id);
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const actor = params.reviewerLabel || "Demo admin";
  sqliteLogAgentEvent({
    related_match_id: params.matchId,
    service: "Admin Review",
    event_type: params.decision === "approve" ? "claim_approved" : "claim_rejected",
    status: params.decision === "approve" ? "success" : "warning",
    safe_output: `${actor} ${params.decision}d claim for match ${params.matchId}.${params.decision === "approve" ? " Single-use recovery token issued." : ""}`,
  });

  return {
    match: sqliteGetPublicMatchById(params.matchId)!,
    recoveryToken: rawToken,
  };
}

export function sqliteCompleteHandover(params: {
  matchId: string;
  token?: string;
  adminConfirmed?: boolean;
}): PublicMatch {
  ensureSeeded();
  const db = getDb();
  const now = new Date().toISOString();

  const match = sqliteGetPublicMatchById(params.matchId);
  if (!match) {
    throw new Error("Match not found.");
  }
  if (match.status === "recovered") {
    throw new Error("This item has already been marked recovered.");
  }
  if (match.status !== "approved") {
    throw new Error("Match must be approved before handover can be completed.");
  }

  const recovery = db
    .prepare("SELECT * FROM recoveries WHERE match_id = ?")
    .get(params.matchId) as { id: string; token_hash: string; status: string } | undefined;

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

  db.exec("BEGIN");
  try {
    db.prepare("UPDATE recoveries SET status = 'completed', completed_at = ? WHERE match_id = ?").run(
      now,
      params.matchId
    );
    db.prepare("UPDATE matches SET status = 'recovered' WHERE id = ?").run(params.matchId);
    db.prepare("UPDATE items SET status = 'recovered' WHERE id IN (?, ?)").run(
      match.lost_item_id,
      match.found_item_id
    );
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  sqliteLogAgentEvent({
    related_item_id: match.found_item_id,
    related_match_id: params.matchId,
    service: "Recovery Service",
    event_type: "handover_completed",
    status: "success",
    safe_output: `Handover completed for match ${params.matchId} via ${params.adminConfirmed ? "admin desk confirmation" : "single-use QR token"}.`,
  });

  return sqliteGetPublicMatchById(params.matchId)!;
}

export function sqliteGetAdminMetrics() {
  ensureSeeded();
  const db = getDb();

  const totalReports = (db.prepare("SELECT COUNT(*) as c FROM items").get() as { c: number }).c;
  const openLost = (
    db
      .prepare("SELECT COUNT(*) as c FROM items WHERE item_type = 'lost' AND status IN ('open', 'matched')")
      .get() as { c: number }
  ).c;
  const foundReports = (
    db.prepare("SELECT COUNT(*) as c FROM items WHERE item_type = 'found'").get() as { c: number }
  ).c;
  const potentialMatches = (
    db.prepare("SELECT COUNT(*) as c FROM matches WHERE status != 'rejected'").get() as { c: number }
  ).c;
  const pendingReviews = (
    db.prepare("SELECT COUNT(*) as c FROM matches WHERE status = 'needs_review'").get() as { c: number }
  ).c;
  const recoveredItems = (
    db.prepare("SELECT COUNT(*) as c FROM matches WHERE status = 'recovered'").get() as { c: number }
  ).c;

  return {
    totalReports,
    openLost,
    foundReports,
    potentialMatches,
    pendingReviews,
    recoveredItems,
  };
}

export function sqliteResetAllDemoData() {
  ensureSeeded(true);
}
