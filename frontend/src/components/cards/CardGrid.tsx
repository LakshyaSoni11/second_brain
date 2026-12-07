import React from "react";
import { ContentCard, type SavePayload } from "./ContentCard";
import type { Content } from "../../types";

interface CardGridProps {
  items: Content[];
  onDelete?: (id: string) => void;
  onSave?: (id: string, payload: SavePayload) => Promise<void>;
  onToggleFavorite?: (id: string, currentValue: boolean) => void;
  onToggleReadLater?: (id: string, currentValue: boolean) => void;
  onSummarized?: (item: { _id: string; summary?: string }) => void;
  readOnly?: boolean;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
}

const DAY_MS = 86400000;

const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const dayLabel = (ms: number): string => {
  const date = new Date(ms);
  const today = startOfDay(new Date());
  if (ms === today) return "Today";
  if (ms === today - DAY_MS) return "Yesterday";
  const opts: Intl.DateTimeFormatOptions = { month: "long", day: "numeric" };
  if (date.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
  return date.toLocaleDateString("en-US", opts);
};

export const CardGrid: React.FC<CardGridProps> = ({
  items,
  onDelete,
  onSave,
  onToggleFavorite,
  onToggleReadLater,
  onSummarized,
  readOnly,
  selectable,
  selectedIds,
  onToggleSelect,
}) => {
  const groups = items.reduce<{ label: string; items: Content[] }[]>((acc, item) => {
    const key = startOfDay(new Date(item.createdAt));
    const label = dayLabel(key);
    const last = acc[acc.length - 1];
    if (last && last.label === label) last.items.push(item);
    else acc.push({ label, items: [item] });
    return acc;
  }, []);

  return (
    <div className="space-y-7">
      {groups.map((group) => (
        <section key={group.label} aria-label={group.label}>
          <div className="flex items-center gap-3">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-text-faint">
              {group.label}
            </h3>
            <span className="h-px flex-1 bg-border" />
            <span className="font-mono text-[11px] text-text-faint">{group.items.length}</span>
          </div>
          <div className="mt-3 space-y-2">
            {group.items.map((item) => (
              <ContentCard
                key={item._id}
                item={item}
                onDelete={onDelete}
                onSave={onSave}
                onToggleFavorite={onToggleFavorite}
                onToggleReadLater={onToggleReadLater}
                onSummarized={onSummarized}
                readOnly={readOnly}
                selectable={selectable}
                selected={selectedIds?.has(item._id)}
                onToggleSelect={onToggleSelect}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};