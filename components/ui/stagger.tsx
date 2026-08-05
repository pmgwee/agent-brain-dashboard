"use client";

import * as React from "react";
import { motion, type MotionProps } from "framer-motion";

import { revealItem, staggerContainer } from "@/lib/motion";

export interface StaggerProps extends MotionProps {
  children: React.ReactNode;
  className?: string;
  /** Per-item stagger in seconds (default 0.05). */
  stagger?: number;
}

/**
 * Staggered grid/list parent. Children MUST be `<StaggerItem>` (spec §5.3).
 */
export function Stagger({
  children,
  className,
  stagger = 0.05,
  ...props
}: StaggerProps) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      variants={staggerContainer(stagger)}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerItemProps extends MotionProps {
  children: React.ReactNode;
  className?: string;
}

export function StaggerItem({
  children,
  className,
  ...props
}: StaggerItemProps) {
  return (
    <motion.div className={className} variants={revealItem} {...props}>
      {children}
    </motion.div>
  );
}
