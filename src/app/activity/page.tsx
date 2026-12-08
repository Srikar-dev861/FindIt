"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Cpu,
  FileText,
  GitCompare,
  Lock,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AgentLogEntry, ServiceName } from "@/lib/types";
import { SystemStatus } from "@/lib/env";
import { formatRecordCode } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

const SERVICES: Array<ServiceName | "All"> = [
  "All",
  "Intake AI",
  "Matching Engine",
  "Verification Agent",
  "Recovery Service",
  "Admin Review",
];

function getEventVisual(log: AgentLogEntry) {
  if (log.event_type.includes("handover") || log.event_type.includes("recovery")) {
    return {
      icon: PackageCheck,
      iconTone: "bg-success-soft text-success-text",
      actionBadge: { label: "Completed", tone: "success" as const },
    };
  }
  if (log.status === "warning") {
    return {
      icon: UserCheck,
      iconTone: "bg-warning-soft text-warning-text",
      actionBadge: { label: "Action: Staff review", tone: "warning" as const },
    };
  }
  if (log.service === "Admin Review") {
    return {
      icon: UserCheck,
      iconTone: "bg-background-secondary text-foreground",
      actionBadge: null,
    };
  }
  if (log.service === "Verification Agent") {
    return {
      icon: ShieldCheck,
      iconTone: "bg-background-secondary text-foreground",
      actionBadge: null,
    };
  }
  if (log.event_type.includes("match_detected")) {
    return {
      icon: GitCompare,
      iconTone: "bg-success-soft text-success-text",
      actionBadge: { label: "Match found", tone: "success" as const },
    };
  }
  if (log.service === "Intake AI" && log.event_type.includes("extract")) {
    return {
      icon: Sparkles,
      iconTone: "bg-background-secondary text-foreground",
      actionBadge: null,
    };
  }
  if (log.service === "Matching Engine") {
    return {
      icon: Cpu,
      iconTone: "bg-background-secondary text-foreground",
      actionBadge: null,
    };
  }
  return {
    icon: FileText,
    iconTone: "bg-background-secondary text-foreground",
    actionBadge: null,
  };
}

export default function ActivityPage() {
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [serviceFilter, setServiceFilter] = useState<ServiceName | "All">("All");
  const [liveOnly, setLiveOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/activity?limit=80");
      const data = await res.json();
      setLogs(data.logs || []);
      setStatus(data.status || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter((l) => {
    if (serviceFilter !== "All" && l.service !== serviceFilter) return false;
    if (liveOnly && l.is_demo) return false;
    return true;
  });

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 md:py-10 lg:px-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            System activity
          </h1>
          <p className="text-sm text-muted">
            Chronological log of reports, AI extractions, match evaluations, and recoveries.
            Private details are never logged.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="whitespace-nowrap font-mono text-xs text-muted tabular-nums">
            {filtered.length} event{filtered.length === 1 ? "" : "s"}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={loadLogs}>
            <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </Button>
        </div>
      </header>

      {status && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-border bg-surface px-5 py-3 text-xs text-muted">
          <span>
            Storage: <strong className="text-foreground">{status.storageLabel}</strong> · AI:{" "}
            <strong className="text-foreground">{status.aiLabel}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Privacy filter active</span>
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {SERVICES.map((svc) => (
            <button
              key={svc}
              type="button"
              onClick={() => setServiceFilter(svc)}
              className={`rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
                serviceFilter === svc
                  ? "bg-brand text-on-brand"
                  : "border border-border bg-surface text-muted hover:bg-background-secondary hover:text-foreground"
              }`}
            >
              {svc}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            checked={liveOnly}
            onChange={(e) => setLiveOnly(e.target.checked)}
            className="h-4 w-4 rounded-[4px] border-border accent-[var(--brand)]"
          />
          <span>Live actions only</span>
        </label>
      </div>

      <section className="rounded-[16px] border border-border bg-surface p-6">
        {loading ? (
          <div className="py-10 text-center text-sm text-muted">Loading activity timeline...</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center">
            <p className="font-display text-base font-semibold text-foreground">
              No events match this filter
            </p>
            <p className="mt-1 text-sm text-muted">
              Submit a report, run matching, or start verification to capture live events.
            </p>
          </div>
        ) : (
          <ol className="flex flex-col divide-y divide-border">
            {filtered.map((log) => {
              const vis = getEventVisual(log);
              const Icon = vis.icon;
              return (
                <li key={log.id} className="flex items-start gap-4 py-4 first:pt-0 last:pb-0">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] ${vis.iconTone}`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-sm font-semibold text-foreground">
                          {log.service}
                        </h2>
                        <span className="font-mono text-xs text-muted">{log.event_type}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {vis.actionBadge && (
                          <StatusBadge
                            label={vis.actionBadge.label}
                            tone={vis.actionBadge.tone}
                          />
                        )}
                        <time className="font-mono text-xs text-muted tabular-nums">
                          {new Date(log.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-muted">{log.safe_output}</p>

                    {log.related_match_id && (
                      <Link
                        href={`/matches/${log.related_match_id}`}
                        className="mt-0.5 inline-block w-fit text-xs font-semibold text-foreground transition-colors duration-150 ease-out hover:underline"
                      >
                        Inspect match {formatRecordCode(log.related_match_id)}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
