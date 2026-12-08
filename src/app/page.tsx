import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  EyeOff,
  GitCompare,
  Lock,
  PackageCheck,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { getSystemStatus } from "@/lib/env";
import { listPublicItems, listPublicMatches } from "@/lib/repository";
import { formatRecordCode } from "@/lib/utils";
import { ItemCard } from "@/components/ItemCard";
import { ItemImage } from "@/components/ItemImage";
import { LandingSearch } from "@/components/LandingSearch";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const status = getSystemStatus();
  const [allFound, matches] = await Promise.all([
    listPublicItems({ item_type: "found", sort: "newest" }),
    listPublicMatches(),
  ]);
  const foundItems = allFound.slice(0, 4);
  const featuredMatch = matches[0] ?? null;

  return (
    <div className="bg-background text-foreground">
      {/* Editorial Hero */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          <div className="flex flex-col gap-6 lg:col-span-6">
            <div className="flex flex-col gap-3">
              <h1 className="font-display text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-foreground sm:text-[46px]">
                Lost something? Let's bring it home.
              </h1>
              <p className="max-w-prose text-base leading-relaxed text-muted">
                FindIt connects lost campus belongings with the people looking for them—using
                explainable attribute matching and private-detail ownership verification before
                handover.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/report/lost">
                  <span>Report Lost Item</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/report/found">Report Found Item</Link>
              </Button>
            </div>

            <LandingSearch />

            <p className="font-mono text-xs text-muted">
              {status.storageLabel} · {status.aiLabel}
            </p>
          </div>

          {/* Single Surface Match Preview (No cards inside cards; 16px outer / 8px padding / 8px inner) */}
          <div className="lg:col-span-6">
            <div className="rounded-[var(--findit-radius-outer)] border border-border bg-background p-2">
              <div className="flex flex-col divide-y divide-border">
                {/* Preview Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                    <span className="font-mono text-xs text-muted tabular-nums">
                      MATCH PREVIEW · {formatRecordCode(featuredMatch?.id, "LIVE")}
                    </span>
                  </div>
                  {featuredMatch && (
                    <StatusBadge label={featuredMatch.evidence.band} tone="success" />
                  )}
                </div>

                {featuredMatch && featuredMatch.found_item ? (
                  <>
                    {/* Preview Split Body */}
                    <div className="grid grid-cols-1 gap-4 p-3 sm:grid-cols-12">
                      <div className="flex flex-col gap-2 sm:col-span-5">
                        <div className="overflow-hidden rounded-[var(--findit-radius-inner)] bg-surface">
                          <ItemImage
                            src={featuredMatch.found_item.image_url}
                            alt={featuredMatch.found_item.name}
                            className="h-36 w-full object-cover"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge label="Found" tone="dark" />
                            <span className="font-mono text-xs text-muted">
                              {formatRecordCode(featuredMatch.found_item.id)}
                            </span>
                          </div>
                          <p className="font-display text-sm font-semibold text-foreground line-clamp-1">
                            {featuredMatch.found_item.name}
                          </p>
                          <p className="text-xs text-muted line-clamp-1">
                            {featuredMatch.found_item.location}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between gap-3 sm:col-span-7 sm:border-l sm:border-border sm:pl-4">
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-muted">
                              Heuristic match score
                            </span>
                            <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                              {featuredMatch.score} / 100
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-foreground/85 line-clamp-3">
                            {featuredMatch.explanation}
                          </p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {featuredMatch.evidence.matching_attributes.slice(0, 3).map((attr) => (
                              <span
                                key={attr}
                                className="inline-flex items-center gap-1 text-xs font-medium text-muted"
                              >
                                <Check
                                  className="h-4 w-4 shrink-0 text-success"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span className="truncate max-w-[140px]">{attr}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Preview Footer Action Row */}
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <Lock
                          className="h-4 w-4 shrink-0 text-foreground"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-foreground">
                          Private prompts sealed for owner verification
                        </span>
                      </div>
                      <Link
                        href={`/matches/${featuredMatch.id}`}
                        className="shrink-0 text-xs font-semibold text-foreground hover:underline"
                      >
                        Inspect match
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-sm text-muted">
                    Submit lost and found reports to preview live matching.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Discovery — Recently Found Items */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Recently found on campus
            </h2>
            <p className="text-sm text-muted">
              Public reports turned in across campus buildings. Private verification clues stay
              hidden.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground hover:text-muted transition-colors duration-150 ease-out"
          >
            <span>Browse all items</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {foundItems.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="mb-8 flex max-w-2xl flex-col gap-1">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              How FindIt works
            </h2>
            <p className="text-base text-muted">
              A four-step recovery workflow built to reduce false claims and return belongings
              safely.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            {[
              {
                icon: Camera,
                title: "1. Report an item",
                desc: "Upload a photo of a found item or log what you lost. AI extracts visible traits when configured, with manual fallback.",
              },
              {
                icon: GitCompare,
                title: "2. Find potential matches",
                desc: "A deterministic scoring engine compares category, attributes, description, date, and campus location.",
              },
              {
                icon: ShieldCheck,
                title: "3. Verify ownership",
                desc: "Claimants answer private prompts drawn strictly from sealed finder clues—never exposed publicly.",
              },
              {
                icon: PackageCheck,
                title: "4. Recover the item",
                desc: "High-value or ambiguous claims go through staff review before releasing with a single-use recovery token.",
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="flex flex-col gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[var(--findit-radius-outer)] border border-border bg-background text-foreground">
                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h3 className="mt-1 font-display text-base font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Explainable Matching & Private Verification Split (Single surface each, 1px dividers) */}
      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-16">
        <div className="flex flex-col justify-between gap-6 rounded-[var(--findit-radius-outer)] border border-border bg-surface p-6">
          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Explainable matching</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
              Heuristic evidence, never black-box guesses
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              FindIt breaks down exactly why two reports are paired—highlighting matching
              attributes, conflicting details, and missing context so students and staff can judge
              clearly.
            </p>
          </div>
          <div className="flex flex-col divide-y divide-border border-t border-border text-xs">
            <div className="flex items-center justify-between py-2.5 text-muted">
              <span>Brand &amp; visible attributes</span>
              <span className="font-mono font-medium text-foreground">25% weight</span>
            </div>
            <div className="flex items-center justify-between py-2.5 text-muted">
              <span>Category &amp; campus zone</span>
              <span className="font-mono font-medium text-foreground">40% combined</span>
            </div>
            <div className="flex items-center justify-between pt-2.5 text-muted">
              <span>Description &amp; date compatibility</span>
              <span className="font-mono font-medium text-foreground">35% combined</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 rounded-[var(--findit-radius-outer)] border border-border bg-surface p-6">
          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
              <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Private ownership verification</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
              Knowing what's inside proves it's yours
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Dozens of identical laptops, bottles, and earbuds exist on campus. FindIt seals
              private details—interior contents, hidden marks, or custom tags—strictly off public
              pages for guided verification.
            </p>
          </div>
          <div className="flex items-center gap-3 border-t border-border pt-4">
            <EyeOff className="h-5 w-5 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold text-foreground">Private details stay hidden</p>
              <p className="text-xs text-muted">
                Excluded from Explore listings, match explanations, and activity logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Ready to report or search an item?
              </h2>
              <p className="max-w-xl text-sm text-muted">
                Every action is attempt-limited and logged transparently in the activity trace.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link href="/report/lost">Report Lost Item</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/explore">Explore Reports</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}