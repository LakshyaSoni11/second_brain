import React, { useState } from "react";
import {
  Twitter,
  Youtube,
  FileText,
  LineChart,
  Link2,
  Tag,
  Trash2,
  ExternalLink,
  Star,
  Bookmark,
  Sparkles,
  Pencil,
  X,
  Loader2,
  Wand2,
  Plus,
  CheckSquare,
} from "lucide-react";
import { aiAPI } from "../../api/axios";
import type { ContentType } from "../../types";
import { MarkdownOrPlain } from "../common/Markdown";
import { MediaEmbed } from "../common/MediaEmbed";
import { hasEmbed } from "../../utils/embeds";

const typeConfig: Record<
  ContentType,
  { icon: React.ReactNode; label: string }
> = {
  tweet: { icon: <Twitter size={15} />, label: "Tweet" },
  video: { icon: <Youtube size={15} />, label: "Video" },
  doc: { icon: <FileText size={15} />, label: "Doc" },
  link: { icon: <Link2 size={15} />, label: "Link" },
  tag: { icon: <Tag size={15} />, label: "Tag" },
  note: { icon: <LineChart size={15} />, label: "Note" },
};

const inputCls =
  "w-full bg-surface border border-border rounded-xl px-3 py-2 text-text placeholder-text-faint focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all text-sm";

export interface SavePayload {
  title: string;
  link?: string;
  description?: string;
  tags: string[];
}

interface ItemShape {
  _id: string;
  type: ContentType;
  title: string;
  link?: string;
  description?: string;
  tags: string[];
  summary?: string;
  isFavorite?: boolean;
  readLater?: boolean;
  image?: string;
  siteName?: string;
  createdAt: string;
}

interface ContentCardProps {
  item: ItemShape;
  onDelete?: (id: string) => void;
  onSave?: (id: string, payload: SavePayload) => Promise<void>;
  onToggleFavorite?: (id: string, currentValue: boolean) => void;
  onToggleReadLater?: (id: string, currentValue: boolean) => void;
  onSummarized?: (item: { _id: string; summary?: string }) => void;
  readOnly?: boolean;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export const ContentCard: React.FC<ContentCardProps> = ({
  item,
  onDelete,
  onSave,
  onToggleFavorite,
  onToggleReadLater,
  onSummarized,
  readOnly,
  selectable,
  selected,
  onToggleSelect,
}) => {
  const cfg = typeConfig[item.type];
  const canEdit = !readOnly && !!onSave;

  const [editing, setEditing] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [tagging, setTagging] = useState(false);
  const [summary, setSummary] = useState<string | undefined>(item.summary);
  const [error, setError] = useState("");

  const [editForm, setEditForm] = useState({ title: item.title, link: item.link || "", description: item.description || "" });
  const [editTagInput, setEditTagInput] = useState("");
  const [editTags, setEditTags] = useState<string[]>(item.tags);

  const isLinkType = item.type !== "tag";

  const addEditTag = () => {
    const t = editTagInput.trim().toLowerCase();
    if (t && !editTags.includes(t)) setEditTags((prev) => [...prev, t]);
    setEditTagInput("");
  };

  const removeEditTag = (tag: string) => setEditTags((prev) => prev.filter((t) => t !== tag));

  const resetEdit = () => {
    setEditing(false);
    setEditForm({ title: item.title, link: item.link || "", description: item.description || "" });
    setEditTags(item.tags);
    setError("");
  };

  const handleSave = async () => {
    if (!editForm.title.trim() || !onSave) return;
    setError("");
    try {
      await onSave(item._id, {
        title: editForm.title,
        ...(isLinkType ? { link: editForm.link } : {}),
        description: editForm.description,
        tags: editTags,
      });
      setEditing(false);
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to save");
    }
  };

  const handleSummarize = async () => {
    setSummarizing(true);
    setError("");
    try {
      const { data } = await aiAPI.summarize(item._id);
      setSummary(data.summary as string);
      onSummarized?.({ _id: item._id, summary: data.summary as string });
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to summarize");
    } finally {
      setSummarizing(false);
    }
  };

  const handleAutotag = async () => {
    setTagging(true);
    setError("");
    try {
      const { data } = await aiAPI.autotag(item._id);
      setEditTags(data.tags as string[]);
      setEditing(true);
    } catch (e) {
      setError((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to suggest tags");
    } finally {
      setTagging(false);
    }
  };

  const embeddable = item.link && hasEmbed(item.link) ? item.link : undefined;

  const dateStr = new Date(item.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  const renderPreview = () => {
    if ((item.type === "note" || item.type === "doc") && item.description) {
      return (
        <div className="line-clamp-2">
          <MarkdownOrPlain text={item.description} compact />
        </div>
      );
    }
    return item.description ? (
      <p className="mt-1.5 text-xs text-text-muted line-clamp-2 leading-relaxed break-words">{item.description}</p>
    ) : null;
  };

  const actionBtn =
    "p-1.5 rounded-xl text-text-faint hover:text-text hover:bg-surface-hover transition-all";

  return (
    <div
      className={`feed-row group relative animate-fade-in ${selected ? "ring-2 ring-accent" : ""}`}
    >
      {editing ? (
        <div className="space-y-2">
          <input value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} placeholder="Title" className={inputCls} />
          {isLinkType && (
            <input value={editForm.link} onChange={(e) => setEditForm((f) => ({ ...f, link: e.target.value }))} placeholder="https://..." className={inputCls} />
          )}
          <textarea value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} placeholder={item.type === "note" ? "Write in Markdown: **bold**, # heading, `code`." : "Description"} rows={3} className={`${inputCls} resize-none font-mono text-xs`} />
          <div className="flex gap-2">
            <input
              value={editTagInput}
              onChange={(e) => setEditTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addEditTag();
                }
              }}
              placeholder="Add tag"
              className={`${inputCls} flex-1 min-w-0`}
            />
            <button
              type="button"
              onClick={handleAutotag}
              disabled={tagging}
              className="px-2.5 py-2 rounded-xl bg-surface border border-border text-accent hover:bg-surface-hover transition-all disabled:opacity-50"
              aria-label="Auto-tag with AI"
              title="Suggest tags with AI"
            >
              {tagging ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
            </button>
            <button
              type="button"
              onClick={addEditTag}
              className="px-2.5 py-2 rounded-xl bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all"
              aria-label="Add tag"
            >
              <Plus size={14} />
            </button>
          </div>
          {editTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {editTags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-accent/10 border border-accent/20 text-accent">
                  #{tag}
                  <button type="button" onClick={() => removeEditTag(tag)} className="hover:text-red-500 ml-0.5" aria-label={`Remove ${tag}`}>
                    <X size={10} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {error && <p className="text-xs text-red-600 dark:text-red-400 break-words">{error}</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} className="flex-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent text-accent-text hover:bg-accent-hover transition-all">
              Save
            </button>
            <button onClick={resetEdit} className="px-3 py-1.5 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 sm:gap-4">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            {cfg.icon}
          </span>

          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold leading-snug text-text truncate">{item.title}</h3>
            <div className="mt-0.5 flex items-center gap-x-1.5 text-xs text-text-faint min-w-0">
              {item.siteName && <span className="truncate">{item.siteName}</span>}
              {item.siteName && <span className="shrink-0">·</span>}
              <span className="shrink-0">{dateStr}</span>
              {item.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="hidden truncate sm:inline text-accent">
                  #{tag}
                </span>
              ))}
            </div>

            {renderPreview()}

            {summary && (
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-text-muted leading-relaxed line-clamp-2">
                <Sparkles size={12} className="mt-0.5 shrink-0 text-accent" />
                <span className="min-w-0">{summary}</span>
              </p>
            )}

            {embeddable && (
              <div className="mt-2 max-h-44 overflow-hidden rounded-xl">
                <MediaEmbed link={embeddable} />
              </div>
            )}
          </div>

          {item.image && item.type !== "note" && (
            <a href={item.link} target="_blank" rel="noopener noreferrer" className="hidden h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-border md:block">
              <img src={item.image} alt="" className="h-full w-full object-cover" loading="lazy" />
            </a>
          )}

          <div className="flex shrink-0 flex-col items-center gap-1">
            <div className="flex items-center gap-0.5">
              {!readOnly && onToggleReadLater && (
                <button
                  onClick={() => onToggleReadLater(item._id, !!item.readLater)}
                  className={`p-1.5 rounded-xl transition-all ${item.readLater ? "text-accent" : "text-text-faint hover:text-accent"}`}
                  aria-label={item.readLater ? "Remove from read later" : "Save for later"}
                  title="Read later"
                >
                  {item.readLater ? <Bookmark size={14} fill="currentColor" /> : <Bookmark size={14} />}
                </button>
              )}
              {!readOnly && onToggleFavorite && (
                <button
                  onClick={() => onToggleFavorite(item._id, !!item.isFavorite)}
                  className={`p-1.5 rounded-xl transition-all ${item.isFavorite ? "text-accent" : "text-text-faint hover:text-accent"}`}
                  aria-label={item.isFavorite ? "Remove from favorites" : "Add to favorites"}
                >
                  {item.isFavorite ? <Star size={14} fill="currentColor" /> : <Star size={14} />}
                </button>
              )}
            </div>

            <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:transition-opacity">
              {item.link && (
                <a href={item.link} target="_blank" rel="noopener noreferrer" className={actionBtn} aria-label="Open link">
                  <ExternalLink size={13} />
                </a>
              )}
              {canEdit && (
                <button onClick={() => setEditing(true)} className={actionBtn} aria-label="Edit">
                  <Pencil size={13} />
                </button>
              )}
              {canEdit && (
                <button
                  onClick={handleSummarize}
                  disabled={summarizing}
                  className={`${actionBtn} disabled:opacity-50`}
                  aria-label="Summarize with AI"
                  title="Summarize with AI"
                >
                  {summarizing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                </button>
              )}
              {onDelete && (
                <button
                  onClick={() => onDelete(item._id)}
                  className="p-1.5 rounded-xl text-text-faint hover:text-red-500 hover:bg-red-500/10 transition-all"
                  aria-label="Delete content"
                >
                  <Trash2 size={13} />
                </button>
              )}
              {selectable && (
                <button
                  onClick={() => onToggleSelect?.(item._id)}
                  className={`p-1.5 rounded-xl transition-all ${selected ? "text-accent bg-accent/10" : "text-text-faint hover:text-accent"}`}
                  aria-label={selected ? "Deselect" : "Select for bulk actions"}
                >
                  <CheckSquare size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {!editing && error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400 break-words">{error}</p>
      )}
    </div>
  );
};