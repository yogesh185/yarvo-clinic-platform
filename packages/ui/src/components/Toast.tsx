"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "../lib/cn";

export type ToastVariant = "info" | "success" | "error";

export interface ToastProps {
  title: string;
  description?: string;
  variant?: ToastVariant;
  onDismiss?: () => void;
  className?: string;
}

const toastStyles: Record<ToastVariant, string> = {
  info: "border-[#C7D2FE] bg-white text-[#172033]",
  success: "border-[#BBF7D0] bg-white text-[#172033]",
  error: "border-[#FECACA] bg-white text-[#172033]",
};

export function Toast({
  title,
  description,
  variant = "info",
  onDismiss,
  className,
}: ToastProps) {
  const Icon =
    variant === "success" ? CheckCircle2 : variant === "error" ? AlertCircle : Info;
  const iconColor =
    variant === "success"
      ? "text-[#15803D]"
      : variant === "error"
        ? "text-[#B42318]"
        : "text-[#315CFF]";

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-3 rounded-[10px] border p-4 shadow-md",
        toastStyles[variant],
        className,
      )}
    >
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", iconColor)} aria-hidden="true" />
      <div className="flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {description && <p className="mt-0.5 text-xs text-[#667085]">{description}</p>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-[6px] p-1 text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
