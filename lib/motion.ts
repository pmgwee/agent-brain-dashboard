import type { Transition, Variants } from "framer-motion";

/**
 * Shared motion vocabulary — the single source of truth for easing/spring
 * across the app. Import these; never hand-roll curves.
 *
 * Brand rule (DuitSini spec §4): the dashboard surface uses calm Material
 * ease-out, 120–300ms. Springs/expo are reserved for non-data surfaces.
 */

// Springs ---------------------------------------------------------------
/** Default: tiles, tabs, toasts, dialogs. */
export const spring: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 30,
  mass: 0.8,
};

/** Gentler: drawers, modals, sheets. */
export const springGentle: Transition = {
  type: "spring",
  stiffness: 200,
  damping: 26,
};

/** Pop: celebrations only (never the data UI). */
export const springPop: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 12,
  mass: 0.6,
};

// Easings ---------------------------------------------------------------
export const easeOut: [number, number, number, number] = [0.4, 0, 0.2, 1];
export const easeExpo: [number, number, number, number] = [0.16, 1, 0.3, 1];

// Durations -------------------------------------------------------------
export const dur = {
  fast: 0.12,
  base: 0.2,
  slow: 0.3,
} as const;

// Reveal primitives -----------------------------------------------------
export const revealItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2, ease: easeOut } },
};

export const staggerContainer = (stagger = 0.05): Variants => ({
  hidden: {},
  show: {
    transition: { staggerChildren: stagger, delayChildren: 0.05 },
  },
});
