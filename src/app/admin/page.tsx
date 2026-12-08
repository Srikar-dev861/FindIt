"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { flexRender, type SortingState } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getSortedRowModel,
  type LegacyColumnDef,
  useLegacyTable,
} from "@tanstack/react-table/legacy";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Lock,
  QrCode,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { AgentLogEntry, PublicItem, PublicMatch } from "@/lib/types";
import { SystemStatus } from "@/lib/env";
import { formatRecordCode } from "@/lib/utils";
import {
  formatMatchStatusLabel,
  getItemStatusTone,
  StatusBadge,
} from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface AdminMetrics {
  totalReports: number;
  openLost: number;
  foundReports: number;
  potentialMatches: number;
  pendingReviews: number;
  recoveredItems: number;
}

interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "student" | "staff" | "admin";
}

export default function AdminDashboardPage() {
  const { notify } = useToast();

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [status, setStatus] = useState<(SystemStatus & { authRequired?: boolean }) | null>(null);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [matches, setMatches] = useState<PublicMatch[]>([]);
  const [items, setItems] = useState<PublicItem[]>([]);
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [issuedRecovery, setIssuedRecovery] = useState<{
    matchId: string;
    token: string;
    qrDataUrl?: string;
  } | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [sysRes, matchRes, itemsRes, actRes] = await Promise.all([
        fetch("/api/system"),
        fetch("/api/matches"),
        fetch("/api/items?sort=newest"),
        fetch("/api/activity?limit=15"),
      ]);
      const [sysData, matchData, itemsData, actData] = await Promise.all([
        sysRes.json(),
        matchRes.json(),
        itemsRes.json(),
        actRes.json(),
      ]);

      setMetrics(sysData.metrics || null);
      setStatus(sysData.status || null);
      setCurrentUser(sysData.user || null);
      setMatches(matchData.matches || []);
      setItems(itemsData.items || []);
      setLogs(actData.logs || []);
    } catch {
      notify({ type: "error", title: "Failed to load admin data" });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function handleReview(matchId: string, decision: "approve" | "reject") {
    setActingId(matchId);
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId,
          decision,
          note: reviewNotes[matchId] || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Review action failed");

      if (decision === "approve" && data.recoveryToken) {
        setIssuedRecovery({
          matchId,
          token: data.recoveryToken,
          qrDataUrl: data.qrDataUrl,
        });
      }

      notify({
        type: decision === "approve" ? "success" : "info",
        title: decision === "approve" ? "Claim approved" : "Claim declined",
        description:
          decision === "approve"
            ? "Single-use recovery token issued."
            : "Items returned to open pool.",
      });
      await loadAdminData();
    } catch (err) {
      notify({
        type: "error",
        title: "Review failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setActingId(null);
    }
  }

  async function handleMarkRecovered(matchId: string) {
    setActingId(matchId);
    try {
      const res = await fetch("/api/recovery/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId, adminConfirmed: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to complete handover");
      notify({
        type: "success",
        title: "Marked as recovered",
        description: "Handover confirmed by Demo Admin.",
      });
      setIssuedRecovery(null);
      await loadAdminData();
    } catch (err) {
      notify({
        type: "error",
        title: "Handover error",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setActingId(null);
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      const res = await fetch("/api/admin/reset", { method: "POST" });
      if (!res.ok) throw new Error("Failed to reset demo data");
      setIssuedRecovery(null);
      setResetOpen(false);
      notify({
        type: "success",
        title: "Demo data reset",
        description: "Restored 20 baseline campus reports.",
      });
      await loadAdminData();
    } catch (err) {
      notify({
        type: "error",
        title: "Reset failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setResetting(false);
    }
  }

  const columns = useMemo<LegacyColumnDef<PublicItem>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Report ID",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted tabular-nums">
            {formatRecordCode(row.original.id)}
          </span>
        ),
      },
      {
        accessorKey: "item_type",
        header: "Type",
        cell: ({ row }) => (
          <StatusBadge
            label={row.original.item_type === "found" ? "Found" : "Lost"}
            tone={row.original.item_type === "found" ? "dark" : "neutral"}
          />
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex items-center gap-1 font-medium text-foreground transition-colors duration-150 ease-out hover:text-muted cursor-pointer"
          >
            <span>Item</span>
            <ArrowUpDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-medium text-foreground">{row.original.name}</span>
        ),
      },
      {
        accessorKey: "location",
        header: "Location",
        cell: ({ row }) => <span className="text-muted">{row.original.location}</span>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusBadge
            label={row.original.status}
            tone={getItemStatusTone(row.original.status)}
          />
        ),
      },
      {
        accessorKey: "event_date",
        header: ({ column }) => (
          <div className="text-right">
            <button
              type="button"
              onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
              className="inline-flex items-center gap-1 font-medium text-foreground transition-colors duration-150 ease-out hover:text-muted cursor-pointer"
            >
              <span>Date</span>
              <ArrowUpDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        ),
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs text-muted tabular-nums">
            {row.original.event_date}
          </div>
        ),
      },
    ],
    []
  );

  const tableData = useMemo(() => items.slice(0, 10), [items]);

  const table = useLegacyTable({
    data: tableData,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const reviewQueue = matches.filter((m) => m.status === "needs_review");
  const matchQueue = matches.filter(
    (m) => m.status !== "rejected" && m.status !== "recovered"
  );

  const authBlocked =
    !status?.authRequired ||
    !currentUser || (currentUser.role !== "staff" && currentUser.role !== "admin");

  if (!loading && authBlocked) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12 sm:px-6">
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-start gap-3 p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-border bg-background text-foreground">
              <Lock className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-lg font-semibold text-foreground">
                {!status?.authRequired
                  ? "Campus Desk is not configured"
                  : currentUser
                    ? "Staff access required"
                    : "Sign in required for Campus Desk"}
              </h1>
              <p className="text-sm text-muted">
                {!status?.authRequired
                  ? "Staff review is disabled until Firebase authentication is configured. Demo data and unauthenticated approvals are not available on this deployment."
                  : currentUser
                    ? `Signed in as ${currentUser.email} (${currentUser.role}). Only authorized staff can approve or reject ownership claims.`
                    : "Sign in with an authorized campus staff account to review claims and approve handovers."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 px-6 py-4">
            {status?.authRequired && <Button asChild size="sm">
              <Link href="/login?next=/admin">
                {currentUser ? "Switch account" : "Sign in as staff"}
              </Link>
            </Button>}
            <Button asChild size="sm" variant="outline">
              <Link href="/explore">Return to Explore</Link>
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 md:py-10 lg:px-8">
      {/* Staff / Demo Admin Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-border bg-surface px-5 py-3.5">
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-warning-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="text-xs text-muted sm:text-sm">
            {currentUser ? (
              <>
                <strong className="text-foreground">Staff Desk ({currentUser.role}):</strong>{" "}
                Signed in as {currentUser.email}.{" "}
                {status && `${status.storageLabel} · ${status.aiLabel}.`}
              </>
            ) : (
              <>
                <strong className="text-foreground">Demo Admin Mode:</strong> Unauthenticated
                hackathon desk review console.{" "}
                {status && `${status.storageLabel} · ${status.aiLabel}.`}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={loadAdminData}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Refresh</span>
          </Button>

          <Dialog open={resetOpen} onOpenChange={setResetOpen}>
            <DialogTrigger asChild>
              <Button type="button" size="sm" variant="secondary">
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Reset demo data</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Reset demo dataset?</DialogTitle>
                <DialogDescription>
                  This clears any live test reports, claims, and handovers and restores the 20
                  baseline campus demo reports.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setResetOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={resetting}
                  onClick={handleResetDemo}
                >
                  {resetting ? "Resetting..." : "Confirm reset"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Campus desk operations
          </h1>
          <p className="text-sm text-muted">
            Monitor incoming reports, review flagged matches, and adjudicate ownership
            verifications.
          </p>
        </div>
        <span className="font-mono text-xs text-muted">Desk: Campus Lost &amp; Found</span>
      </header>

      {/* Metrics Bar */}
      <section
        aria-label="Operations metrics"
        className="grid grid-cols-2 divide-y divide-border rounded-[16px] border border-border bg-surface md:grid-cols-3 md:divide-y-0 md:divide-x lg:grid-cols-6"
      >
        {[
          { label: "Total reports", value: metrics?.totalReports ?? "—" },
          { label: "Open lost reports", value: metrics?.openLost ?? "—" },
          { label: "Found reports", value: metrics?.foundReports ?? "—" },
          { label: "Potential matches", value: metrics?.potentialMatches ?? "—" },
          { label: "Pending reviews", value: metrics?.pendingReviews ?? "—" },
          { label: "Recovered items", value: metrics?.recoveredItems ?? "—" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col gap-1 p-4">
            <span className="text-xs text-muted">{stat.label}</span>
            <span className="font-display text-2xl font-bold text-foreground tabular-nums">
              {stat.value}
            </span>
          </div>
        ))}
      </section>

      {/* Single-Use QR Handover Issued */}
      {issuedRecovery && (
        <section className="flex flex-col items-start justify-between gap-6 rounded-[16px] border border-border bg-success-soft p-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-success-text">
              <QrCode className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Single-use handover token issued</span>
            </div>
            <h2 className="font-display text-base font-semibold text-success-text">
              Ready for pickup ({formatRecordCode(issuedRecovery.matchId)})
            </h2>
            <p className="font-mono text-xs text-success-text">
              Token:{" "}
              <code className="rounded-[6px] border border-border bg-surface px-2 py-0.5 text-foreground">
                {issuedRecovery.token}
              </code>
            </p>
            <Button asChild size="sm" variant="outline" className="mt-1 w-fit">
              <Link href={`/recovery/${issuedRecovery.matchId}?token=${issuedRecovery.token}`}>
                Open recovery handover page
              </Link>
            </Button>
          </div>
          {issuedRecovery.qrDataUrl && (
            <img
              src={issuedRecovery.qrDataUrl}
              alt="Single-use handover QR"
              className="h-36 w-36 shrink-0 rounded-[8px] border border-border bg-white p-1.5"
            />
          )}
        </section>
      )}

      {/* Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-center justify-between px-6 py-5">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-display text-base font-semibold text-foreground">
                Verification review queue
              </h2>
              <p className="text-xs text-muted">Claims awaiting staff confirmation.</p>
            </div>
            <StatusBadge label={`${reviewQueue.length} pending`} tone="warning" />
          </div>

          {loading ? (
            <div className="p-6 text-sm text-muted">Loading review queue...</div>
          ) : reviewQueue.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted">
              No claims currently awaiting manual review.
            </p>
          ) : (
            <div className="divide-y divide-border px-6">
              {reviewQueue.map((m) => (
                <div key={m.id} className="flex flex-col gap-3 py-5">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted">
                        {formatRecordCode(m.claim_summary?.id || m.id)}
                      </span>
                      <Link
                        href={`/matches/${m.id}`}
                        className="font-display text-sm font-semibold text-foreground transition-colors duration-150 ease-out hover:underline"
                      >
                        {m.found_item?.name || "Matched item"}
                      </Link>
                    </div>
                    <p className="text-xs text-muted">
                      Claimant: {m.claim_summary?.claimant_name || "Student"} · Attempts{" "}
                      {m.claim_summary?.attempts ?? 0}/{m.claim_summary?.max_attempts ?? 2}
                    </p>
                  </div>
                  {m.claim_summary?.decision_reason && (
                    <p className="text-xs text-foreground/85">{m.claim_summary.decision_reason}</p>
                  )}

                  <Input
                    type="text"
                    value={reviewNotes[m.id] || ""}
                    onChange={(e) =>
                      setReviewNotes((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    placeholder="Optional staff review note..."
                    className="h-9 text-xs"
                  />

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={actingId === m.id}
                      onClick={() => handleReview(m.id, "approve")}
                    >
                      <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>{actingId === m.id ? "Approving..." : "Approve"}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actingId === m.id}
                      onClick={() => handleReview(m.id, "reject")}
                    >
                      <XCircle className="h-4 w-4 text-error" strokeWidth={1.75} aria-hidden="true" />
                      <span>Decline</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
          <div className="flex items-center justify-between px-6 py-5">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-display text-base font-semibold text-foreground">
                Match &amp; handover queue
              </h2>
              <p className="text-xs text-muted">Active heuristic pairings and approved handovers.</p>
            </div>
            <StatusBadge label={`${matchQueue.length} active`} tone="dark" />
          </div>

          {matchQueue.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted">No active matches.</p>
          ) : (
            <div className="divide-y divide-border px-6">
              {matchQueue.slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted">
                        {formatRecordCode(m.id)}
                      </span>
                      <span className="truncate font-display text-sm font-semibold text-foreground">
                        {m.found_item?.name}
                      </span>
                      <StatusBadge
                        label={`${m.score}/100`}
                        tone={m.score >= 80 ? "success" : "warning"}
                      />
                    </div>
                    <p className="truncate text-xs text-muted">
                      {m.found_item?.location} · {formatMatchStatusLabel(m.status)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/matches/${m.id}`}>Inspect</Link>
                    </Button>
                    {m.status === "approved" && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={actingId === m.id}
                        onClick={() => handleMarkRecovered(m.id)}
                      >
                        {actingId === m.id ? "Updating..." : "Mark recovered"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* TanStack Table: Recent Reports & Recovery Status */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-foreground">
            Recent reports &amp; recovery status
          </h2>
          <Link
            href="/explore"
            className="text-sm font-semibold text-foreground transition-colors duration-150 ease-out hover:underline"
          >
            View all reports
          </Link>
        </div>

        <div className="overflow-x-auto rounded-[16px] border border-border bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="border-b border-border bg-background-secondary">
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      scope="col"
                      className="px-4 py-3 text-xs font-semibold text-muted"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-border">
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors duration-150 ease-out hover:bg-background-secondary/60"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3.5">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Events */}
      <section className="flex flex-col divide-y divide-border rounded-[16px] border border-border bg-surface">
        <div className="flex items-center justify-between px-6 py-4">
          <h2 className="font-display text-base font-semibold text-foreground">
            Recent audit events
          </h2>
          <Link
            href="/activity"
            className="text-xs font-semibold text-foreground transition-colors duration-150 ease-out hover:underline"
          >
            Full activity timeline
          </Link>
        </div>
        <div className="divide-y divide-border px-6">
          {logs.slice(0, 6).map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 font-mono font-semibold text-foreground">
                  {log.service}
                </span>
                <span className="truncate text-muted">{log.safe_output}</span>
              </div>
              <time className="font-mono text-xs text-muted tabular-nums">
                {new Date(log.created_at).toLocaleTimeString()}
              </time>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
