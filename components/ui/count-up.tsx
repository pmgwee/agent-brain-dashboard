"use client";

import * as React from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";

export interface CountUpProps {
  value: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  /** Override the default locale formatting. */
  format?: (n: number) => string;
}

/**
 * Animates 0 → value when scrolled into view (once), respects reduced-motion
 * (snaps), tabular figures (spec §5.4). On live value changes it animates from
 * the current display value to the new one — no jarring reset to zero.
 */
export function CountUp({
  value,
  duration = 1,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
  format,
}: CountUpProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const [display, setDisplay] = React.useState(0);
  const latestRef = React.useRef(0);

  React.useEffect(() => {
    if (!inView) return;
    if (reduce) {
      // Reduced motion: snap to the final value at render (see `shown`) — no
      // animation, no setState in the effect body. Track latest for changes.
      latestRef.current = value;
      return;
    }
    const controls = animate(latestRef.current, value, {
      duration,
      ease: "easeOut",
      onUpdate: (v) => {
        setDisplay(v);
        latestRef.current = v;
      },
    });
    return () => controls.stop();
  }, [inView, value, duration, reduce]);

  const shown = reduce ? value : display;
  const text = format
    ? format(shown)
    : `${prefix}${shown.toLocaleString("en", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;

  return (
    <span
      ref={ref}
      className={className}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {text}
    </span>
  );
}

export interface CountUpMoneyProps extends Omit<CountUpProps, "prefix" | "decimals"> {
  prefix?: string;
  decimals?: number;
}

/** Convenience: DuitSini money tile (`RM 1,234.56`). */
export function CountUpMoney({
  value,
  prefix = "RM ",
  decimals = 2,
  ...props
}: CountUpMoneyProps) {
  return <CountUp value={value} prefix={prefix} decimals={decimals} {...props} />;
}
