import * as React from "react";
import { cn } from "../lib/cn";

export interface YarvoLogoProps {
  variant?: "dark" | "light";
  showSubtitle?: boolean;
  className?: string;
}

export function YarvoLogo({
  variant = "dark",
  showSubtitle = false,
  className,
}: YarvoLogoProps) {
  const textColor = variant === "light" ? "text-white" : "text-[#172033]";
  const subColor = variant === "light" ? "text-white/75" : "text-[#667085]";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#315CFF" />
        <path
          d="M16 7.5V24.5M7.5 16H24.5"
          stroke="white"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="16" cy="16" r="3" fill="#315CFF" stroke="white" strokeWidth="2" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={cn("text-base font-bold tracking-tight", textColor)}>
          YARVO <span className={cn("font-medium", subColor)}>Health</span>
        </span>
        {showSubtitle && (
          <span className={cn("mt-0.5 text-[10px] font-medium uppercase tracking-wider", subColor)}>
            Clinic OS
          </span>
        )}
      </span>
    </span>
  );
}
