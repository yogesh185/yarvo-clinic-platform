import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "../lib/cn";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: readonly BreadcrumbItem[];
  renderLink?: (item: BreadcrumbItem, className: string) => React.ReactNode;
  className?: string;
}

export function Breadcrumbs({ items, renderLink, className }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center text-sm", className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          const linkClass =
            "rounded px-1 py-0.5 text-[#667085] transition-colors hover:text-[#172033] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CFF]";

          return (
            <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && (
                <ChevronRight className="h-3.5 w-3.5 text-[#98A2B3]" aria-hidden="true" />
              )}
              {isLast || !item.href ? (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={cn(
                    "px-1 py-0.5",
                    isLast ? "font-medium text-[#172033]" : "text-[#667085]",
                  )}
                >
                  {item.label}
                </span>
              ) : renderLink ? (
                renderLink(item, linkClass)
              ) : (
                <a href={item.href} className={linkClass}>
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
