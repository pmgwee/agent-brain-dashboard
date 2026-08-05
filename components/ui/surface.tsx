import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * One surface recipe, three variants (spec §7). Retires hand-rolled card
 * strings — use this anywhere a panel/background is needed.
 */
const surfaceVariants = cva("rounded-2xl border border-border/60", {
  variants: {
    variant: {
      flat: "bg-surface/40",
      glass: "glass",
      elevated: "bg-surface/70 card-elevated",
    },
  },
  defaultVariants: {
    variant: "elevated",
  },
});

export interface SurfaceProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof surfaceVariants> {}

const Surface = React.forwardRef<HTMLDivElement, SurfaceProps>(
  ({ className, variant, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(surfaceVariants({ variant }), className)}
      {...props}
    />
  ),
);
Surface.displayName = "Surface";

export { Surface, surfaceVariants };
