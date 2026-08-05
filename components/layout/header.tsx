"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

import { ThemeToggle } from "@/components/ui/theme-toggle";
import { startRouteProgress } from "@/components/ui/route-progress";

/**
 * Sticky glass header (spec §6). Mobile shows the brand title (lg:hidden);
 * desktop leaves titling to the sidebar. Actions right-aligned.
 */
export function Header() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border/60 glass px-4 sm:px-6">
      <Link
        href="/"
        onClick={() => startRouteProgress()}
        className="flex items-center gap-2 lg:hidden"
      >
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/25">
          <Sparkles className="size-4" aria-hidden="true" />
        </span>
        <span className="text-sm font-semibold tracking-tight text-foreground">
          Agent Brain
        </span>
      </Link>

      <div className="ml-auto flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-border/60 bg-surface-2/60 px-3 py-1.5 text-xs text-muted-foreground sm:flex">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/60" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          Live
        </span>
        <ThemeToggle />
      </div>
    </header>
  );
}
