"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";
import { startRouteProgress } from "@/components/ui/route-progress";
import { navItems } from "./nav-links";

/** Mobile bottom nav (spec §6) — swaps in below `lg`. */
export function BottomNav() {
  // Show the first four sections on mobile to avoid crowding.
  const items = navItems.slice(0, 4);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-border/60 glass px-2 py-2 lg:hidden">
      {items.map((item, i) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => startRouteProgress()}
          className={cn(
            "flex flex-1 flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[11px] transition-colors",
            i === 0
              ? "text-primary"
              : "text-muted-foreground hover-capable:hover:text-foreground",
          )}
        >
          <item.icon className="size-5" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}
