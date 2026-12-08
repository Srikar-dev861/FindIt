"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { PublicClaimSummary, PublicMatch } from "@/lib/types";
import { formatRecordCode } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

export default function VerificationPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { notify } = useToast();

  const [match, setMatch] = useState<PublicMatch | null>(null);
  const [claim, setClaim] = useState<PublicClaimSummary | null>(null);
  const [claimantName, setClaimantName] = useState("Maya Patel");
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMatch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/matches/${matchId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Match not found");
      setMatch(data.match);
      if (data.match?.claim_summary) setClaim(data.match.claim_summary);
      if (data.match?.lost_item?.reporter_name) setClaimantName(data.match.lost_item.reporter_name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load verification context");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  async function handleStartVerification(e: React.FormEvent) {
    e.preventDefault();
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/verification/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId,
          claimantName: claimantName.trim() || "Student Claimant",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start verification");
      setClaim(data.claim);
      notify({
        type: "info",
        title: "Verification questions ready",
        description: `Answer ${data.claim.questions.length} private prompt(s). Max 2 attempts.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to start";
      setError(msg);
      notify({ type: "error", title: "Verification error", description: msg });
    } finally {
      setStarting(false);
    }
  }

  async function handleSubmitAnswers(e: React.FormEvent) {
    e.preventDefault();
    if (!claim) return;
    setSubmitting(true);
    setError(null);

    try {
      const payloadAnswers = claim.questions.map((q) => ({
        question_id: q.id,
        answer: (answers[q.id] || "").trim(),
      }));

      const res = await fetch("/api/verification/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId, answers: payloadAnswers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");

      setClaim(data.claim);
      await loadMatch();

      notify({
        type:
          data.claim.recommendation === "approve_candidate"
            ? "success"
            : data.claim.status === "in_progress"
              ? "error"
              : "info",
        title: "Verification evaluated",
        description: data.claim.decision_reason || "Outcome recorded.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Evaluation failed";
      setError(msg);
      notify({ type: "error", title: "Evaluation error", description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex h-64 items-center justify-center rounded-[16px] border border-border bg-surface text-sm text-muted">
          Loading verification details...
        </div>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-[16px] border border-error/30 bg-error-soft p-6 text-sm text-error-text">
          {error || "Match not found."}
        </div>
      </div>
    );
  }

  const attemptsUsed = claim?.attempts ?? 0;
  const maxAttempts = claim?.max_attempts ?? 2;
  const remainingAttempts = Math.max(0, maxAttempts - attemptsUsed);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 md:py-12 lg:px-8">
      <div className="flex flex-col gap-3">
        <Link
          href={`/matches/${match.id}`}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted transition-colors duration-150 ease-out hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Match {formatRecordCode(match.id)}</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-foreground">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Ownership verification
              </h1>
              <p className="text-sm text-muted">
                {match.found_item?.name || "Matched item"} ·{" "}
                <span className="font-mono">{formatRecordCode(match.found_item?.id)}</span>
              </p>
            </div>
          </div>

          <StatusBadge
            label={`Attempt ${Math.min(attemptsUsed + (claim?.status === "in_progress" ? 1 : 0), maxAttempts)} of ${maxAttempts}`}
            tone="neutral"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-error/30 bg-error-soft p-4 text-sm text-error-text">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!claim && (
        <form
          onSubmit={handleStartVerification}
          className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface"
        >
          <div className="flex flex-col gap-1 p-6">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Confirm your identity &amp; begin private verification
            </h2>
            <p className="text-sm text-muted">
              Up to 3 private prompts are generated from the finder&apos;s sealed note. Expected
              answers are never exposed in browser state.
            </p>
          </div>

          <div className="flex flex-col gap-4 p-6">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-foreground">
                Claimant full name <span className="text-error">*</span>
              </span>
              <Input
                type="text"
                required
                value={claimantName}
                onChange={(e) => setClaimantName(e.target.value)}
                placeholder="Enter your name"
              />
            </label>

            <div className="flex items-start gap-2.5 pt-2 text-xs leading-relaxed text-muted">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
              <span>
                You have up to <strong className="text-foreground">2 verification attempts</strong>.
                Ambiguous responses or high-value items escalate safely to campus staff review.
              </span>
            </div>
          </div>

          <div className="flex justify-end px-6 py-4">
            <Button type="submit" disabled={starting}>
              <span>{starting ? "Generating questions..." : "Generate private questions"}</span>
              {!starting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            </Button>
          </div>
        </form>
      )}

      {claim && claim.status === "in_progress" && (
        <form
          onSubmit={handleSubmitAnswers}
          className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface"
        >
          <div className="flex flex-col gap-2.5 p-6">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>{claim.questions.length} verification question(s)</span>
              <span>Private ownership check</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-background-secondary">
              <div
                className="h-full rounded-full bg-brand transition-all duration-200 ease-out"
                style={{ width: attemptsUsed === 0 ? "50%" : "90%" }}
              />
            </div>
          </div>

          {attemptsUsed > 0 && claim.decision_reason && (
            <div className="bg-warning-soft px-6 py-4 text-xs leading-relaxed text-warning-text">
              <strong>Previous attempt note:</strong> {claim.decision_reason} You have{" "}
              {remainingAttempts} attempt remaining.
            </div>
          )}

          <div className="flex flex-col divide-y divide-border px-6">
            {claim.questions.map((q, idx) => (
              <div key={q.id} className="flex flex-col gap-2 py-5">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-base font-semibold text-foreground">
                    {idx + 1}. {q.prompt}
                  </h2>
                  {q.hint && <p className="text-xs text-muted">{q.hint}</p>}
                </div>
                <Textarea
                  required
                  rows={3}
                  value={answers[q.id] || ""}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Enter your answer here..."
                />
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2.5 px-6 py-4 text-xs leading-relaxed text-muted">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            <span>
              Your response is evaluated privately against the finder&apos;s sealed note. Expected
              answers are never displayed.
            </span>
          </div>

          <div className="flex flex-col-reverse justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center">
            <span className="text-xs text-muted">
              {remainingAttempts} attempt(s) remaining including this submission
            </span>
            <Button type="submit" disabled={submitting}>
              <span>{submitting ? "Evaluating privately..." : "Submit answers"}</span>
              {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            </Button>
          </div>
        </form>
      )}

      {claim && claim.status === "needs_review" && (
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-start gap-3 p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-warning-soft text-warning-text">
              <Clock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-xl font-semibold text-foreground">
                Pending campus staff review
              </h2>
              <p className="max-w-prose text-sm text-muted">
                {claim.decision_reason ||
                  "Your verification answers have been recorded and forwarded to the campus desk queue for manual confirmation."}
              </p>
            </div>
          </div>

          {claim.evaluations.length > 0 && (
            <div className="flex flex-col divide-y divide-border px-6">
              {claim.evaluations.map((ev) => (
                <div key={ev.question_id} className="flex flex-col gap-1 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{ev.prompt}</span>
                    <StatusBadge
                      label={ev.assessment}
                      tone={
                        ev.assessment === "match"
                          ? "success"
                          : ev.assessment === "partial" || ev.assessment === "unclear"
                            ? "warning"
                            : "error"
                      }
                    />
                  </div>
                  <p className="text-xs text-muted">{ev.reasoning}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div className="flex flex-col gap-0.5">
              <p className="font-mono text-xs font-semibold text-foreground">
                Verification ID: {formatRecordCode(claim.id)}
              </p>
              <p className="text-xs text-muted">
                Attempts used: {claim.attempts}/{claim.max_attempts}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href="/admin">Open Demo Admin Review</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/activity">View activity</Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      {claim && claim.status === "approved" && (
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-start gap-3 p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-success-soft text-success-text">
              <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-xl font-semibold text-foreground">
                Ownership verified — ready for pickup
              </h2>
              <p className="max-w-prose text-sm text-muted">
                Your claim has been approved. Proceed to the Recovery &amp; Handover page to confirm
                pickup with your single-use recovery token or desk confirmation.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-0.5">
              <p className="text-xs font-medium text-muted">Pickup location</p>
              <p className="font-display text-base font-semibold text-foreground">
                {match.found_item?.location || "Campus Lost & Found Desk"}
              </p>
            </div>
            <Button asChild>
              <Link href={`/recovery/${match.id}`}>
                <span>Open recovery handover</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      )}

      {claim && claim.status === "rejected" && (
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-start gap-3 p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-error-soft text-error-text">
              <XCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-xl font-semibold text-foreground">
                Verification could not be confirmed
              </h2>
              <p className="max-w-prose text-sm text-muted">
                {claim.decision_reason ||
                  "The submitted details did not match the private record. If you believe this is an error, visit the campus desk with secondary proof of ownership."}
              </p>
            </div>
          </div>
          <div className="flex items-center px-6 py-4">
            <Button asChild>
              <Link href="/explore">Return to Explore</Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
