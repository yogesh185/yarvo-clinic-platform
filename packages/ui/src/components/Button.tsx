"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../lib/cn";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[#315CFF] text-white hover:bg-[#2449D8] focus-visible:ring-[#315CFF] border border-transparent",
  secondary:
    "bg-[#EEF2FF] text-[#315CFF] hover:bg-[#E0E7FF] focus-visible:ring-[#315CFF] border border-transparent",
  outline:
    "bg-white text-[#172033] border border-[#E4E7EC] hover:bg-[#F7F8FA] focus-visible:ring-[#315CFF]",
  ghost:
    "bg-transparent text-[#172033] hover:bg-[#F7F8FA] focus-visible:ring-[#315CFF] border border-transparent",
  danger:
    "bg-[#B42318] text-white hover:bg-[#912018] focus-visible:ring-[#B42318] border border-transparent",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 px-3 text-sm rounded-[8px]",
  md: "h-10 px-4 text-sm rounded-[8px]",
  lg: "h-11 px-5 text-base rounded-[10px]",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const isDisabled = Boolean(disabled || loading);
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-medium transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";
