"use client";

import Link from "next/link";
import { BrainCircuit, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { startRouteProgress } from "@/components/ui/route-progress";
import { navItems } from "./nav-links";

/**
 * Fixed desktop sidebar (spec §6). Glass shell, logo mark, section anchors.
 * Hidden below `lg`; bottom nav takes over on mobile.
 */
export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-border/60 glass px-4 py-6 lg:flex">
      <Link
        href="/"
        onClick={() => startRouteProgress()}
        className="group mb-8 flex items-center gap-3 px-2"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/25">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight text-foreground">
            Agent Brain
          </span>
          <span className="text-xs text-muted-foreground">Dashboard</span>
        </span>
      </Link>

      <nav className="flex flex-1 flex-col gap-1">
        <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Monitoring
        </p>
        {navItems.map((item, i) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => startRouteProgress()}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
              i === 0
                ? "bg-accent text-foreground"
                : "text-muted-foreground hover-capable:hover:bg-accent/60 hover-capable:hover:text-foreground",
            )}
          >
            <item.icon
              className={cn(
                "size-[18px] transition-colors",
                i === 0
                  ? "text-primary"
                  : "text-muted-foreground group-hover:text-foreground",
              )}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-6 flex items-center gap-2 rounded-xl border border-border/60 bg-surface-2/60 px-3 py-2.5 text-xs text-muted-foreground">
        <BrainCircuit className="size-4 text-primary" aria-hidden="true" />
        <span>Auto-refresh · 30s</span>
      </div>
    </aside>
  );
}
