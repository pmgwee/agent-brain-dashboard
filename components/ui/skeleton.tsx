import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Theme-aware shimmer placeholder. Callers size/shape it (e.g. `h-4 w-24`).
 * Rule (spec §5.2): a skeleton must match the shape of the loaded content.
 */
function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("skeleton", className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export { Skeleton };
