"use client";

import * as React from "react";
import { motion, type MotionProps } from "framer-motion";

import { revealItem } from "@/lib/motion";

export interface RevealProps extends MotionProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Fade + rise into view, once, when 20% visible (spec §5.3). Uses the shared
 * `revealItem` vocabulary — never hand-roll entry motion.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  ...props
}: RevealProps) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.2 }}
      variants={revealItem}
      transition={{ delay }}
      {...props}
    >
      {children}
    </motion.div>
  );
}
