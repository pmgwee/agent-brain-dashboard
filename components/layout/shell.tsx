import * as React from "react";

import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { BottomNav } from "./bottom-nav";

/**
 * App frame (spec §6): fixed left sidebar (desktop) + sticky glass header +
 * mobile bottom nav. Content column offsets for the sidebar at `lg`.
 */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <div className="lg:pl-[248px]">
        <Header />
        <main className="px-4 pb-28 pt-6 sm:px-6 lg:pb-10">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
