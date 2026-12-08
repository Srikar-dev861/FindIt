"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  GitCompare,
  HelpCircle,
  Info,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { PublicMatch } from "@/lib/types";
import { formatRecordCode } from "@/lib/utils";
import {
  formatMatchStatusLabel,
  getMatchStatusTone,
  StatusBadge,
} from "@/components/StatusBadge";
import { ItemImage } from "@/components/ItemImage";
import { Button } from "@/components/ui/button";

export default function MatchDetailsPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;

  const [match, setMatch] = useState<PublicMatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/matches/${matchId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Match not found");
      setMatch(data.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load match");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-72 rounded-[16px] border border-border bg-surface" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-[16px] border border-error/30 bg-error-soft p-6 text-sm text-error-text">
          {error || "Match not found."}
        </div>
        <Link
          href="/explore"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Explore</span>
        </Link>
      </div>
    );
  }

  const lost = match.lost_item;
  const found = match.found_item;
  const breakdown = match.evidence.signal_breakdown;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:py-10 lg:px-8">
      <div className="flex flex-col gap-4">
        <Link
          href="/explore"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground transition-colors duration-150 ease-out"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Explore</span>
        </Link>

        {/* Header Surface */}
        <div className="flex flex-col justify-between gap-4 rounded-[16px] border border-border bg-surface p-6 md:flex-row md:items-center">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted">{formatRecordCode(match.id)}</span>
              <StatusBadge
                label={match.evidence.band}
                tone={match.score >= 80 ? "success" : "neutral"}
                dot
              />
              <StatusBadge
                label={formatMatchStatusLabel(match.status)}
                tone={getMatchStatusTone(match.status)}
              />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {found?.name || lost?.name || "Matched Item"}
            </h1>
          </div>

          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-col items-start gap-0.5 sm:items-end sm:pr-2">
              <span className="text-xs text-muted">Heuristic score</span>
              <span className="font-mono text-xl font-bold text-foreground tabular-nums">
                {match.score} <span className="text-sm font-normal text-muted">/ 100</span>
              </span>
            </div>

            {match.status === "approved" || match.status === "recovered" ? (
              <Button asChild size="lg">
                <Link href={`/recovery/${match.id}`}>
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {match.status === "recovered" ? "View recovery receipt" : "Proceed to handover"}
                  </span>
                </Link>
              </Button>
            ) : (
              <Button asChild size="lg">
                <Link href={`/verification/${match.id}`}>
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {match.claim_summary
                      ? "Continue Ownership Verification"
                      : "Start Ownership Verification"}
                  </span>
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5 px-1 text-sm text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
          <p>
            <strong className="text-foreground">Heuristic indicator only:</strong> This score
            reflects attribute similarity between public report fields—it is not proof of ownership.
            Private ownership clues are never displayed here.
          </p>
        </div>
      </div>

      {/* Split Comparison (outer 16px, p-2 -> inner image 8px; no inner nested cards) */}
      <section aria-label="Report comparison" className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-11">
        {/* Lost Report */}
        <article className="flex flex-col justify-between rounded-[16px] border border-border bg-surface p-2 lg:col-span-5">
          <div>
            <div className="overflow-hidden rounded-[8px] bg-background-secondary">
              <ItemImage
                src={lost?.image_url}
                alt={lost?.name || "Lost item"}
                className="h-52 w-full object-cover"
                fallbackLabel="No reference photo attached"
              />
            </div>
            <div className="flex flex-col gap-4 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <StatusBadge label="Lost report" tone="warning" />
                <span className="font-mono text-xs text-muted">
                  {formatRecordCode(lost?.id)}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {lost?.name || "Lost report"}
                </h2>
                <p className="text-sm leading-relaxed text-muted">{lost?.description}</p>
              </div>

              <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Category</dt>
                  <dd className="font-medium text-foreground">{lost?.category}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Color / Brand</dt>
                  <dd className="font-medium text-foreground">
                    {lost?.color || "—"} {lost?.brand ? `· ${lost.brand}` : ""}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Location</dt>
                  <dd className="font-medium text-foreground">{lost?.location}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Reported</dt>
                  <dd className="font-mono text-xs text-foreground tabular-nums">
                    {lost?.event_date} {lost?.event_time || ""}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </article>

        {/* Visual Connection Bridge */}
        <div className="flex items-center justify-center gap-2 py-2 lg:col-span-1 lg:flex-col">
          <div className="h-px w-full flex-1 bg-border lg:h-full lg:w-px" />
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground">
            <GitCompare className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="h-px w-full flex-1 bg-border lg:h-full lg:w-px" />
        </div>

        {/* Found Report */}
        <article className="flex flex-col justify-between rounded-[16px] border border-border bg-surface p-2 lg:col-span-5">
          <div>
            <div className="overflow-hidden rounded-[8px] bg-background-secondary">
              <ItemImage
                src={found?.image_url}
                alt={found?.name || "Found item"}
                className="h-52 w-full object-cover"
              />
            </div>
            <div className="flex flex-col gap-4 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <StatusBadge label="Found report" tone="dark" />
                <span className="font-mono text-xs text-muted">
                  {formatRecordCode(found?.id)}
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {found?.name || "Found report"}
                </h2>
                <p className="text-sm leading-relaxed text-muted">{found?.description}</p>
              </div>

              <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Category</dt>
                  <dd className="font-medium text-foreground">{found?.category}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Color / Brand</dt>
                  <dd className="font-medium text-foreground">
                    {found?.color || "—"} {found?.brand ? `· ${found.brand}` : ""}
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Location</dt>
                  <dd className="font-medium text-foreground">{found?.location}</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted">Found</dt>
                  <dd className="font-mono text-xs text-foreground tabular-nums">
                    {found?.event_date} {found?.event_time || ""}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="mx-4 mb-3 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted">
            <Lock className="h-4 w-4 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            <span>Private ownership clues held securely server-side</span>
          </div>
        </article>
      </section>

      {/* Explainable Evidence — ONE surface separated by 1px dividers */}
      <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
        <div className="flex flex-col justify-between gap-2 p-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Explainable matching summary
            </h2>
            <p className="text-sm text-muted">{match.explanation}</p>
          </div>
          <span className="shrink-0 font-mono text-xs text-muted">
            Deterministic Heuristic · {new Date(match.created_at).toLocaleDateString()}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-8 p-6 md:grid-cols-3">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-foreground">
                Matching attributes ({match.evidence.matching_attributes.length})
              </h3>
            </div>
            {match.evidence.matching_attributes.length === 0 ? (
              <p className="text-sm text-muted">None recorded.</p>
            ) : (
              <ul className="space-y-2 text-sm text-foreground/85">
                {match.evidence.matching_attributes.map((attr) => (
                  <li key={attr} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
                    <span>{attr}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-foreground">
                Conflicting attributes ({match.evidence.conflicting_attributes.length})
              </h3>
            </div>
            {match.evidence.conflicting_attributes.length === 0 ? (
              <p className="text-sm text-muted">
                No direct contradictions detected between public attributes.
              </p>
            ) : (
              <ul className="space-y-2 text-sm text-warning-text">
                {match.evidence.conflicting_attributes.map((attr) => (
                  <li key={attr}>{attr}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-foreground">
                Missing information ({match.evidence.missing_information.length})
              </h3>
            </div>
            {match.evidence.missing_information.length === 0 ? (
              <p className="text-sm text-muted">All primary matching fields were provided.</p>
            ) : (
              <ul className="space-y-2 text-sm text-muted">
                {match.evidence.missing_information.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          {[
            { label: "Category (20%)", val: breakdown.category },
            { label: "Attributes (25%)", val: breakdown.attributes },
            { label: "Description (20%)", val: breakdown.description },
            { label: "Time (15%)", val: breakdown.time },
            { label: "Location (20%)", val: breakdown.location },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-0.5 px-5 py-4">
              <span className="text-xs text-muted">{s.label}</span>
              <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                {s.val} pts
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
