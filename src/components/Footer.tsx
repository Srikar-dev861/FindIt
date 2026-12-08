"use client";

import React from "react";
import Link from "next/link";
import { Compass, Lock } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-brand text-on-brand">
              <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="font-display text-sm font-semibold text-foreground">
              FindIt
            </span>
            <span className="text-sm text-muted">· Campus Lost &amp; Found</span>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Lock className="h-4 w-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />
            Private ownership details remain strictly server-side and never appear in public listings.
          </p>
        </div>

        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-5 text-xs font-medium text-muted"
        >
          <Link href="/" className="hover:text-foreground transition-colors duration-150 ease-out">
            Home
          </Link>
          <Link href="/explore" className="hover:text-foreground transition-colors duration-150 ease-out">
            Explore
          </Link>
          <Link href="/report/lost" className="hover:text-foreground transition-colors duration-150 ease-out">
            Report Lost
          </Link>
          <Link href="/report/found" className="hover:text-foreground transition-colors duration-150 ease-out">
            Report Found
          </Link>
          <Link href="/activity" className="hover:text-foreground transition-colors duration-150 ease-out">
            Activity
          </Link>
          <Link href="/admin" className="hover:text-foreground transition-colors duration-150 ease-out">
            Admin
          </Link>
        </nav>
      </div>
    </footer>
  );
}