import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "../lib/cn";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[#E4E7EC] bg-white px-6 py-10 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F7F8FA] text-[#667085]">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-[#172033]">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-[#667085]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
