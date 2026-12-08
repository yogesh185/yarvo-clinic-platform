"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "../lib/cn";

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  keywords?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  items: readonly CommandItem[];
  placeholder?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function CommandPalette({
  items,
  placeholder = "Search pages, patients, or actions...",
  open: controlledOpen,
  onOpenChange,
}: CommandPaletteProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const isOpen = controlledOpen ?? internalOpen;
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange],
  );

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!isOpen);
      } else if (e.key === "Escape" && isOpen) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, setOpen]);

  React.useEffect(() => {
    if (isOpen) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords?.toLowerCase().includes(q) ?? false),
    );
  }, [items, query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20">
      <div
        className="fixed inset-0 bg-[#172033]/40 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick command search"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-[12px] border border-[#E4E7EC] bg-white shadow-xl"
      >
        <div className="flex items-center gap-2 border-b border-[#E4E7EC] px-4 py-3">
          <Search className="h-4 w-4 text-[#667085]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm text-[#172033] placeholder:text-[#667085] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="rounded-[6px] p-1 text-[#667085] hover:bg-[#F7F8FA] hover:text-[#172033]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-[#667085]">
              No matching commands found.
            </p>
          ) : (
            <ul className="space-y-1">
              {filtered.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      item.onSelect();
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-left text-sm text-[#172033]",
                      "transition-colors hover:bg-[#F7F8FA] focus-visible:bg-[#EEF2FF] focus-visible:outline-none",
                    )}
                  >
                    <span className="font-medium">{item.label}</span>
                    <span className="text-xs text-[#667085]">{item.group}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
