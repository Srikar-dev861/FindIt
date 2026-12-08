"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

const SAMPLE_QUERIES = [
  "Black wallet near Main Library",
  "Blue water bottle",
  "White earbuds",
];

export function LandingSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push("/explore");
      return;
    }
    router.push(`/explore?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <div className="flex w-full flex-col gap-2.5">
      {/* Outer 12px, padding 4px -> inner button 8px */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center rounded-[12px] border border-border bg-background p-1 transition-colors duration-200 ease-out focus-within:border-brand focus-within:bg-surface"
      >
        <Search
          className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-muted"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search e.g. 'black wallet near Main Library'"
          aria-label="Search lost and found reports"
          className="w-full bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none"
        />
        <Button type="submit" size="sm" variant="secondary" className="shrink-0 rounded-[8px]">
          <span>Search</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>Try:</span>
        {SAMPLE_QUERIES.map((sq) => (
          <button
            key={sq}
            type="button"
            onClick={() => router.push(`/explore?q=${encodeURIComponent(sq)}`)}
            className="rounded-[6px] border border-border bg-surface px-2.5 py-1 font-medium text-foreground hover:bg-background-secondary transition-colors duration-150 ease-out cursor-pointer"
          >
            {sq}
          </button>
        ))}
      </div>
    </div>
  );
}
