"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ThemeSwitcher() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = mounted ? theme ?? "system" : "system";
  const effective = mounted ? resolvedTheme : "light";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Switch color theme"
          title={`Theme: ${currentTheme}`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-foreground hover:bg-background-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 transition-colors duration-200 ease-out cursor-pointer"
        >
          {effective === "dark" ? (
            <Moon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {[
          { id: "light", label: "Light", icon: Sun },
          { id: "dark", label: "Dark", icon: Moon },
          { id: "system", label: "System", icon: Monitor },
        ].map((opt) => {
          const Icon = opt.icon;
          const active = currentTheme === opt.id;
          return (
            <DropdownMenuItem
              key={opt.id}
              onClick={() => setTheme(opt.id)}
              className="flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
                <span>{opt.label}</span>
              </span>
              {active && <Check className="h-4 w-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}