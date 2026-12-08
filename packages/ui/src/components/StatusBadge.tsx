import * as React from "react";
import { cn } from "../lib/cn";

export type StatusVariant = "neutral" | "info" | "success" | "warning" | "error";

export interface StatusBadgeProps {
  label: string;
  variant?: StatusVariant;
  className?: string;
}

const badgeClasses: Record<StatusVariant, string> = {
  neutral: "bg-[#F7F8FA] text-[#172033] border-[#E4E7EC]",
  info: "bg-[#EEF2FF] text-[#315CFF] border-[#C7D2FE]",
  success: "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]",
  warning: "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]",
  error: "bg-[#FEE4E2] text-[#B42318] border-[#FECACA]",
};

const dotClasses: Record<StatusVariant, string> = {
  neutral: "bg-[#667085]",
  info: "bg-[#315CFF]",
  success: "bg-[#15803D]",
  warning: "bg-[#B45309]",
  error: "bg-[#B42318]",
};

export function StatusBadge({ label, variant = "neutral", className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        badgeClasses[variant],
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dotClasses[variant])} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
