"use client";

import * as React from "react";
import { cn } from "../lib/cn";

export interface TabItem {
  id: string;
  label: string;
  content: React.ReactNode;
}

export interface TabsProps {
  items: readonly TabItem[];
  defaultTabId?: string;
  activeTabId?: string;
  onTabChange?: (tabId: string) => void;
  className?: string;
}

export function Tabs({
  items,
  defaultTabId,
  activeTabId,
  onTabChange,
  className,
}: TabsProps) {
  const [internalId, setInternalId] = React.useState(defaultTabId ?? items[0]?.id ?? "");
  const currentId = activeTabId ?? internalId;

  const handleSelect = (id: string) => {
    if (activeTabId === undefined) setInternalId(id);
    onTabChange?.(id);
  };

  const activeItem = items.find((t) => t.id === currentId) ?? items[0];

  return (
    <div className={cn("w-full", className)}>
      <div role="tablist" className="flex gap-1 border-b border-[#E4E7EC]">
        {items.map((item) => {
          const selected = item.id === activeItem?.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleSelect(item.id)}
              className={cn(
                "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CFF]",
                selected
                  ? "border-[#315CFF] text-[#315CFF]"
                  : "border-transparent text-[#667085] hover:text-[#172033]",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {activeItem && (
        <div role="tabpanel" className="pt-4">
          {activeItem.content}
        </div>
      )}
    </div>
  );
}
