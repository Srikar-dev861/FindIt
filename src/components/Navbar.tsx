"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Menu, User, X } from "lucide-react";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavSessionUser {
  id: string;
  name: string;
  email: string;
  role: "student" | "staff" | "admin";
}

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [user, setUser] = useState<NavSessionUser | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        if (!mounted) return;
        setAuthConfigured(Boolean(d?.configured));
        setUser(d?.user ?? null);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [pathname]);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/explore", label: "Explore" },
    { href: "/report/lost", label: "Report Lost" },
    { href: "/report/found", label: "Report Found" },
    { href: "/activity", label: "Activity" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-brand text-on-brand">
            <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="font-display text-base font-semibold tracking-tight text-foreground">
            FindIt
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const active =
              pathname === link.href ||
              (link.href !== "/" && pathname?.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-[8px] px-3 py-2 text-sm font-medium transition-colors duration-150 ease-out",
                  active
                    ? "bg-background-secondary text-foreground"
                    : "text-muted hover:bg-background-secondary/70 hover:text-foreground"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeSwitcher />

          {authConfigured && (
            <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex h-9 px-3">
              <Link href="/login">
                <User className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span className="max-w-[110px] truncate">{user ? user.name : "Sign in"}</span>
              </Link>
            </Button>
          )}

          <Button asChild size="sm" className="hidden sm:inline-flex h-9 px-3.5">
            <Link href="/report/lost">Report Lost</Link>
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-foreground hover:bg-background-secondary transition-colors duration-150 ease-out md:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-surface px-4 py-3 md:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const active = pathname === link.href || pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-[8px] px-3 py-2.5 text-sm font-medium transition-colors duration-150 ease-out",
                    active
                      ? "bg-background-secondary text-foreground"
                      : "text-muted hover:bg-background-secondary hover:text-foreground"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
            {authConfigured && (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-[8px] px-3 py-2.5 text-sm font-medium text-muted hover:bg-background-secondary hover:text-foreground transition-colors duration-150 ease-out"
              >
                {user ? `Account (${user.name})` : "Sign in"}
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
