"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, GitCompare, RefreshCw, Search } from "lucide-react";
import { CAMPUS_LOCATIONS, PublicItem, PublicMatch } from "@/lib/types";
import { formatRecordCode } from "@/lib/utils";
import { ItemCard } from "@/components/ItemCard";
import {
  formatMatchStatusLabel,
  getMatchStatusTone,
  StatusBadge,
} from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";

const QUICK_CATEGORIES = [
  "Electronics",
  "Wallets",
  "Bags",
  "Keys",
  "Accessories",
  "Books",
  "Clothing",
  "ID cards",
  "Other",
];

function ExploreContent() {
  const searchParams = useSearchParams();
  const { notify } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [itemType, setItemType] = useState(searchParams.get("item_type") || "all");
  const [category, setCategory] = useState("all");
  const [location, setLocation] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const [items, setItems] = useState<PublicItem[]>([]);
  const [matches, setMatches] = useState<PublicMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningMatch, setRunningMatch] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (itemType !== "all") params.set("item_type", itemType);
      if (category !== "all") params.set("category", category);
      if (location !== "all") params.set("location", location);
      if (status !== "all") params.set("status", status);
      params.set("sort", sort);

      const [itemsRes, matchesRes] = await Promise.all([
        fetch(`/api/items?${params.toString()}`),
        fetch("/api/matches"),
      ]);
      const itemsData = await itemsRes.json();
      const matchesData = await matchesRes.json();
      setItems(itemsData.items || []);
      setMatches(matchesData.matches || []);
    } catch {
      notify({ type: "error", title: "Failed to load reports" });
    } finally {
      setLoading(false);
    }
  }, [q, itemType, category, location, status, sort, notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleRunMatchingSweep() {
    setRunningMatch(true);
    try {
      const res = await fetch("/api/matches/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Matching failed");
      notify({
        type: "success",
        title: "Matching engine updated",
        description: `Evaluated open reports (${data.matches?.length ?? 0} active matches).`,
      });
      await loadData();
    } catch (err) {
      notify({
        type: "error",
        title: "Matching failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setRunningMatch(false);
    }
  }

  const bestMatchByItemId = new Map<string, PublicMatch>();
  for (const m of matches) {
    for (const id of [m.lost_item_id, m.found_item_id]) {
      const existing = bestMatchByItemId.get(id);
      if (!existing || m.score > existing.score) {
        bestMatchByItemId.set(id, m);
      }
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:py-10 lg:px-8">
      {/* Header & Controls */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Explore campus reports
            </h1>
            <p className="text-sm text-muted">
              Browse lost and found items visually. Private ownership details remain hidden.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-muted tabular-nums">
              {items.length} report{items.length === 1 ? "" : "s"}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRunMatchingSweep}
              disabled={runningMatch}
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{runningMatch ? "Running..." : "Run matching"}</span>
            </Button>
          </div>
        </div>

        {/* Search & Filter Surface (outer 16px, p-2 8px -> inner controls 8px) */}
        <div className="flex flex-col items-stretch gap-2 rounded-[var(--findit-radius-outer)] border border-border bg-surface p-2 lg:flex-row lg:items-center">
          <label className="relative flex flex-1 items-center">
            <span className="sr-only">Search campus items</span>
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search e.g. 'black wallet near Main Library' or 'AirPods'"
              className="h-10 w-full rounded-[8px] border border-border bg-background pl-9 pr-4 text-sm text-foreground placeholder:text-muted transition-colors duration-150 ease-out focus:border-brand focus:bg-surface focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
            <Select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="Filter by location"
              className="lg:w-44"
            >
              <option value="all">All locations</option>
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </Select>

            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="lg:w-36"
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="matched">Matched</option>
              <option value="claimed">Claimed</option>
              <option value="recovered">Recovered</option>
            </Select>

            <Select
              value={sort}
              onChange={(e) => setSort(e.target.value === "oldest" ? "oldest" : "newest")}
              aria-label="Sort reports"
              className="lg:w-36"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </Select>
          </div>
        </div>

        {/* Type & Category Filters */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Report type and category filters"
        >
          {[
            { id: "all", label: "All items" },
            { id: "found", label: "Found" },
            { id: "lost", label: "Lost" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setItemType(t.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
                itemType === t.id
                  ? "bg-brand text-on-brand"
                  : "border border-border bg-surface text-muted hover:bg-background-secondary hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}

          <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`rounded-[var(--findit-radius-outer)] px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
              category === "all"
                ? "bg-brand text-on-brand"
                : "border border-border bg-surface text-muted hover:bg-background-secondary hover:text-foreground"
            }`}
          >
            All categories
          </button>

          {QUICK_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat === category ? "all" : cat)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150 ease-out cursor-pointer ${
                category === cat
                  ? "bg-brand text-on-brand"
                  : "border border-border bg-surface text-muted hover:bg-background-secondary hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Active Potential Matches — ONE surface separated by 1px dividers (no cards inside cards) */}
      {matches.length > 0 && (
        <section className="rounded-[var(--findit-radius-outer)] border border-border bg-surface">
          <div className="flex items-center gap-2.5 border-b border-border px-5 py-4">
            <GitCompare className="h-4 w-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <h2 className="font-display text-sm font-semibold text-foreground">
                Detected potential matches ({matches.length})
              </h2>
              <p className="text-xs text-muted">
                Compare matched pairs and begin private ownership verification.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
            {matches.slice(0, 3).map((m) => (
              <Link
                key={m.id}
                href={`/matches/${m.id}`}
                className="flex flex-col justify-between gap-3 p-5 transition-colors duration-150 ease-out hover:bg-background-secondary/60"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                      {m.score} / 100
                    </span>
                    <StatusBadge
                      label={formatMatchStatusLabel(m.status)}
                      tone={getMatchStatusTone(m.status)}
                    />
                  </div>
                  <p className="font-display text-sm font-semibold text-foreground line-clamp-1">
                    {m.lost_item?.name || "Lost"} ↔ {m.found_item?.name || "Found"}
                  </p>
                  <p className="text-xs text-muted line-clamp-2">{m.explanation}</p>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                    <span>Inspect match</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-muted">{formatRecordCode(m.id)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Visual Discovery Grid */}
      {loading ? (
        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-76 rounded-[var(--findit-radius-outer)] border border-border bg-surface p-2"
            >
              <div className="h-44 rounded-[var(--findit-radius-inner)] bg-background-secondary" />
              <div className="space-y-2.5 p-3">
                <div className="h-3 w-1/3 rounded bg-background-secondary" />
                <div className="h-4 w-3/4 rounded bg-background-secondary" />
                <div className="h-3 w-1/2 rounded bg-background-secondary" />
              </div>
            </div>
          ))}
        </section>
      ) : items.length === 0 ? (
        <div className="rounded-[var(--findit-radius-outer)] border border-dashed border-border-strong bg-surface p-12 text-center">
          <p className="font-display text-base font-semibold text-foreground">
            No reports match those filters
          </p>
          <p className="mt-1 text-sm text-muted">
            Clear your search query or reset the category and location filters.
          </p>
          <Button
            type="button"
            size="sm"
            className="mt-4"
            onClick={() => {
              setQ("");
              setItemType("all");
              setCategory("all");
              setLocation("all");
              setStatus("all");
            }}
          >
            Reset filters
          </Button>
        </div>
      ) : (
        <section
          aria-label="Reported items"
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {items.map((item) => {
            const best = bestMatchByItemId.get(item.id);
            return (
              <ItemCard
                key={item.id}
                item={item}
                matchHref={best ? `/matches/${best.id}` : undefined}
                matchScore={best?.score}
              />
            );
          })}
        </section>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-muted sm:px-6 lg:px-8">
          Loading campus reports...
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}