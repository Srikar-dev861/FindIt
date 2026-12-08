"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  PackageCheck,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { PublicMatch } from "@/lib/types";
import { formatRecordCode } from "@/lib/utils";
import {
  formatMatchStatusLabel,
  getMatchStatusTone,
  StatusBadge,
} from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { ItemImage } from "@/components/ItemImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function RecoveryContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const matchId = params.id;
  const initialToken = searchParams.get("token") || "";
  const { notify } = useToast();

  const [match, setMatch] = useState<PublicMatch | null>(null);
  const [token, setToken] = useState(initialToken);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMatch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/matches/${matchId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Match not found");
      setMatch(data.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load recovery record");
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  useEffect(() => {
    if (!initialToken || !matchId) return;
    fetch("/api/recovery/qr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchId, token: initialToken }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.qrDataUrl) setQrDataUrl(data.qrDataUrl);
      })
      .catch(() => {});
  }, [matchId, initialToken]);

  async function handleComplete(adminConfirmed: boolean) {
    setCompleting(true);
    setError(null);
    try {
      const res = await fetch("/api/recovery/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId,
          token: adminConfirmed ? undefined : token,
          adminConfirmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not complete handover");
      setMatch(data.match);
      setQrDataUrl(null);
      notify({
        type: "success",
        title: "Recovery completed",
        description: "Item status updated to Recovered.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Handover failed";
      setError(msg);
      notify({ type: "error", title: "Handover failed", description: msg });
    } finally {
      setCompleting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex h-64 items-center justify-center rounded-[16px] border border-border bg-surface text-sm text-muted">
          Loading handover details...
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

  const isRecovered = match.status === "recovered";
  const isApproved = match.status === "approved";
  const stepIndex = isRecovered ? 3 : isApproved ? 2 : 1;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 md:py-12 lg:px-8">
      <Link
        href={`/matches/${matchId}`}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted transition-colors duration-150 ease-out hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        <span>Back to Match {formatRecordCode(matchId)}</span>
      </Link>

      <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
        {/* Progress Stepper */}
        <div className="grid grid-cols-3 divide-x divide-border text-center text-xs font-medium">
          {[
            { idx: 1, label: "1. Verification" },
            { idx: 2, label: "2. Desk Approval" },
            { idx: 3, label: "3. Recovered" },
          ].map((s) => {
            const active = stepIndex >= s.idx;
            return (
              <div
                key={s.idx}
                className={`px-3 py-3 transition-colors duration-150 ease-out ${
                  active ? "font-semibold text-foreground" : "text-muted"
                }`}
              >
                {s.label}
              </div>
            );
          })}
        </div>

        {/* Item Header */}
        <div className="flex items-start gap-4 p-6">
          <ItemImage
            src={match.found_item?.image_url}
            alt={match.found_item?.name || "Found item"}
            className="h-20 w-20 shrink-0 rounded-[8px] border border-border object-cover"
          />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted">
                {formatRecordCode(match.recovery_summary?.id, "HANDOVER")}
              </span>
              <StatusBadge
                label={formatMatchStatusLabel(match.status)}
                tone={getMatchStatusTone(match.status)}
                dot
              />
            </div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              {match.found_item?.name || "Found Item"}
            </h1>
            <p className="text-sm text-muted">
              Pickup desk:{" "}
              <span className="font-medium text-foreground">{match.found_item?.location}</span>
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 bg-error-soft px-6 py-4 text-sm text-error-text">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {isRecovered ? (
          <>
            <div className="flex items-start gap-3 bg-success-soft px-6 py-6">
              <PackageCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-success-text"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-base font-semibold text-success-text">
                  Recovered &amp; returned to owner
                </h2>
                <p className="text-sm text-success-text/90">
                  Handover has been logged and the single-use recovery token is invalidated. Both
                  lost and found reports are closed.
                </p>
                {match.recovery_summary?.completed_at && (
                  <p className="mt-1 font-mono text-xs text-success-text tabular-nums">
                    Completed: {new Date(match.recovery_summary.completed_at).toLocaleString()}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 px-6 py-4">
              <Button asChild>
                <Link href="/activity">View activity log</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/explore">Return to Explore</Link>
              </Button>
            </div>
          </>
        ) : !isApproved ? (
          <div className="flex flex-col gap-3 bg-warning-soft px-6 py-5">
            <div className="flex flex-col gap-1">
              <p className="font-display text-sm font-semibold text-warning-text">
                Handover requires verification &amp; staff approval
              </p>
              <p className="text-xs leading-relaxed text-warning-text">
                Current status is <strong>{formatMatchStatusLabel(match.status)}</strong>. Complete
                ownership verification and approve the claim in Demo Admin before handover.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link href={`/verification/${match.id}`}>Go to verification</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/admin">Open Demo Admin</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            {qrDataUrl && (
              <div className="flex flex-col items-center p-6 text-center">
                <img
                  src={qrDataUrl}
                  alt="Opaque Single-Use Recovery QR Code"
                  className="h-44 w-44 rounded-[8px] border border-border bg-white p-2"
                />
                <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <QrCode className="h-4 w-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />
                  <span>Single-use opaque handover QR</span>
                </div>
                <p className="mt-1 max-w-md text-xs text-muted">
                  Contains only a random one-time recovery token — no personal data or private item
                  clues are encoded.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-3 p-6">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-foreground">
                    Validate single-use recovery token
                  </h2>
                </div>
                <p className="text-xs text-muted">
                  Paste the opaque token issued upon admin approval (or opened from the QR link).
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste single-use recovery token..."
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  disabled={completing || !token.trim()}
                  onClick={() => handleComplete(false)}
                  className="shrink-0"
                >
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{completing ? "Completing..." : "Validate & complete"}</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-sm font-semibold text-foreground">
                  Campus desk confirmation (Demo Admin)
                </h2>
                <p className="text-xs text-muted">
                  Confirm handover directly after checking student ID in person at the desk.
                </p>
              </div>
              <Button
                type="button"
                disabled={completing}
                onClick={() => handleComplete(true)}
              >
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{completing ? "Confirming..." : "Confirm handover as admin"}</span>
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default function RecoveryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-muted sm:px-6 lg:px-8">
          Loading handover page...
        </div>
      }
    >
      <RecoveryContent />
    </Suspense>
  );
}
