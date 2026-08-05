"use client";

import * as React from "react";
import { create } from "zustand";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";

export type ToastVariant = "default" | "success" | "warning" | "danger" | "info";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** Auto-dismiss after this many ms. 0 = persist. Default 4000. */
  duration?: number;
}

interface ToastRecord extends Required<Omit<ToastInput, "description">> {
  id: string;
  description?: string;
}

interface ToastStore {
  toasts: ToastRecord[];
  push: (t: ToastInput) => string;
  dismiss: (id: string) => void;
}

let _seq = 0;
const nextId = () => `t${++_seq}`;

const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (t) => {
    const id = nextId();
    const record: ToastRecord = {
      id,
      title: t.title,
      description: t.description,
      variant: t.variant ?? "default",
      duration: t.duration ?? 4000,
    };
    set((s) => ({ toasts: [...s.toasts, record] }));
    return id;
  },
  dismiss: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/**
 * `const { toast } = useToast(); toast({ title: "Copied", variant: "success" })`.
 * Non-blocking feedback channel (spec §5.6).
 */
export function useToast() {
  const push = useToastStore((s) => s.push);
  return React.useMemo(() => ({ toast: push }), [push]);
}

const VARIANT_META: Record<
  ToastVariant,
  { icon: LucideIcon; accent: string; iconClass: string }
> = {
  default: { icon: Info, accent: "border-l-muted-foreground/40", iconClass: "text-muted-foreground" },
  success: { icon: CheckCircle2, accent: "border-l-success", iconClass: "text-success" },
  warning: { icon: AlertTriangle, accent: "border-l-warning", iconClass: "text-warning" },
  danger: { icon: XCircle, accent: "border-l-danger", iconClass: "text-danger" },
  info: { icon: Info, accent: "border-l-info", iconClass: "text-info" },
};

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastRecord;
  onDismiss: () => void;
}) {
  const meta = VARIANT_META[toast.variant];
  const Icon = meta.icon;
  const timerRef = React.useRef<number | null>(null);

  const stop = React.useCallback(() => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const arm = React.useCallback(() => {
    stop();
    if (toast.duration > 0) {
      timerRef.current = window.setTimeout(onDismiss, toast.duration);
    }
  }, [toast.duration, onDismiss, stop]);

  React.useEffect(() => {
    arm();
    return stop;
  }, [arm, stop]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.96 }}
      transition={spring}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 100) onDismiss();
      }}
      onHoverStart={stop}
      onHoverEnd={arm}
      onFocus={stop}
      onBlur={arm}
      role="status"
      aria-live="polite"
      className={cn(
        "glass card-elevated pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-border/60 border-l-2 p-4",
        meta.accent,
      )}
    >
      <Icon className={cn("mt-0.5 size-5 shrink-0", meta.iconClass)} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-medium text-foreground">{toast.title}</p>
        {toast.description ? (
          <p className="text-xs text-muted-foreground">{toast.description}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded-md p-1 text-muted-foreground transition-colors hover-capable:hover:bg-accent hover-capable:hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-4">
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
