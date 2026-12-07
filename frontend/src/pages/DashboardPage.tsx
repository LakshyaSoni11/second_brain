import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Star,
  X,
  MessageCircle,
  Tags,
  Tag,
  Download,
  Upload,
  Trash2,
  CheckSquare,
  Square,
  Loader2,
  ClipboardList,
  Plus,
  Sparkles,
  Bookmark,
  Bell,
  FolderPlus,
  Brain,
  Twitter,
  Youtube,
  FileText,
  Link2,
  LineChart,
} from "lucide-react";
import { Layout } from "../components/layout/Layout";
import { CardGrid } from "../components/cards/CardGrid";
import { DashboardSkeleton } from "../components/ui/Skeleton";
import type { SavePayload } from "../components/cards/ContentCard";
import { AddContentModal } from "../components/modals/AddContentModal";
import { ShareModal } from "../components/modals/ShareModal";
import { TagsPanel } from "../components/modals/TagsPanel";
import { SampleBrainModal } from "../components/onboarding/SampleBrainModal";
import { useAuthStore } from "../store/authStore";
import { useAgentStore } from "../store/agentStore";
import { useContentStore } from "../store/contentStore";
import { useContent } from "../hooks/useContent";
import { toast } from "../components/ui/Toast";
import { Modal } from "../components/ui/Modal";
import { contentAPI, shareAPI, importAPI, collectionsAPI, remindersAPI } from "../api/axios";
import type { ContentPayload } from "../api/axios";
import type { Collection, ContentFilter, ContentType, DashboardStats, Reminder, ShareInfo } from "../types";

const PAGE_SIZE = 12;

const TYPE_ORDER: { type: ContentType; label: string; icon: React.ReactNode }[] = [
  { type: "tweet", label: "Tweets", icon: <Twitter size={11} /> },
  { type: "video", label: "Videos", icon: <Youtube size={11} /> },
  { type: "doc", label: "Docs", icon: <FileText size={11} /> },
  { type: "link", label: "Links", icon: <Link2 size={11} /> },
  { type: "note", label: "Notes", icon: <LineChart size={11} /> },
  { type: "tag", label: "Tags", icon: <Tag size={11} /> },
];

const EmptyIcon: React.FC<{ icon: React.ReactNode }> = ({ icon }) => (
  <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
    {icon}
  </span>
);

const cell =
  "bg-surface px-4 py-3 transition-colors";

const TypeTally: React.FC<{
  stats: DashboardStats;
  activeType: ContentFilter;
  favOnly: boolean;
  onType: (t: ContentFilter) => void;
  onFav: () => void;
}> = ({ stats, activeType, favOnly, onType, onFav }) => (
  <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-4 md:grid-cols-8">
    <div className={cell} title="All content">
      <span className="block text-[11px] uppercase tracking-wide text-text-faint">Collection</span>
      <span className="mt-1 block font-mono text-xl font-semibold text-text">{stats.total}</span>
    </div>
    <button
      onClick={onFav}
      className={`${cell} ${favOnly ? "bg-accent/5" : "hover:bg-surface-hover"} text-left`}
      title="Favorites"
    >
      <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-text-faint">
        <Star size={11} className="text-accent" /> Favorites
      </span>
      <span className="mt-1 block font-mono text-xl font-semibold text-text">{stats.favorites}</span>
    </button>
    {TYPE_ORDER.map(({ type, label, icon }) => {
      const count = stats.types[type];
      if (!count) return null;
      const active = activeType === type;
      return (
        <button
          key={type}
          onClick={() => onType(type)}
          className={`${cell} ${active ? "bg-accent/5" : "hover:bg-surface-hover"} text-left`}
          title={`Filter by ${label.toLowerCase()}`}
        >
          <span className={`flex items-center gap-1.5 text-[11px] uppercase tracking-wide ${active ? "text-accent" : "text-text-faint"}`}>
            {icon} {label}
          </span>
          <span className="mt-1 block font-mono text-xl font-semibold text-text">{count}</span>
        </button>
      );
    })}
  </div>
);

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const setAgentsOpen = useAgentStore((s) => s.setOpen);
  const updateItem = useContentStore((s) => s.updateItem);
  const { content, loading, pagination, fetchAll, update, toggleFavorite, toggleReadLater, remove } = useContent();

  const [activeType, setActiveType] = useState<ContentFilter>("all");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [showSample, setShowSample] = useState(false);
  const [shareData, setShareData] = useState<ShareInfo>({ isShared: false, shareLink: null });
  const [copied, setCopied] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  const [bulkMode, setBulkMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkTagName, setBulkTagName] = useState("");
  const [exporting, setExporting] = useState<"json" | "csv" | "markdown" | null>(null);
  const [importing, setImporting] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importTab, setImportTab] = useState<"pocket" | "json">("pocket");

  const [readLaterOnly, setReadLaterOnly] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [showCollections, setShowCollections] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [showReminders, setShowReminders] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);

  const loadContent = useCallback(
    (opts?: { page?: number; append?: boolean }) => {
      fetchAll({
        type: activeType,
        tag: activeTag ?? undefined,
        q: appliedQ,
        favorite: favOnly,
        readLater: readLaterOnly,
        collection: activeCollection ?? undefined,
        page: opts?.page ?? 1,
        limit: PAGE_SIZE,
        append: opts?.append,
      });
    },
    [activeType, activeTag, appliedQ, favOnly, readLaterOnly, activeCollection, fetchAll]
  );

  useEffect(() => {
    setPage(1);
    loadContent();
  }, [loadContent]);

  useEffect(() => {
    contentAPI
      .getStats()
      .then(({ data }) => setStats(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    shareAPI
      .getStatus()
      .then(({ data }) => setShareData(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    collectionsAPI
      .list()
      .then(({ data }) => setCollections(data.collections))
      .catch(() => {});
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQ(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setAppliedQ("");
  };

  const handleOpenShare = useCallback(() => {
    setShowShare(true);
  }, []);

  const handleCopyLink = useCallback(() => {
    if (shareData.shareLink) {
      navigator.clipboard.writeText(shareData.shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }, [shareData.shareLink]);

  const handleSave = useCallback(
    async (id: string, payload: SavePayload) => {
      await update(id, payload);
    },
    [update]
  );

  const handleToggleFav = useCallback(
    (id: string, currentValue: boolean) => {
      toggleFavorite(id, !currentValue);
    },
    [toggleFavorite]
  );

  const handleSummarized = useCallback(
    (item: { _id: string; summary?: string }) => {
      const existing = useContentStore.getState().content.find((c) => c._id === item._id);
      if (existing) updateItem({ ...existing, summary: item.summary });
    },
    [updateItem]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        await remove(id);
      } catch {
        toast("Failed to delete item");
      }
    },
    [remove]
  );

  const handleLogout = useCallback(() => {
    logout();
    navigate("/signin");
  }, [logout, navigate]);

  const handleLoadMore = () => {
    const next = page + 1;
    setPage(next);
    loadContent({ page: next, append: true });
  };

  const openAdd = () => {
    setShowModal(true);
  };

  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const bulkClear = () => {
    setSelected(new Set());
    setBulkMode(false);
  };

  const bulkRun = async (fn: () => Promise<unknown>) => {
    setBulkBusy(true);
    try {
      await fn();
      const ids = Array.from(selected);
      ids.forEach((id) => useContentStore.getState().removeContent(id));
      setSelected(new Set());
      loadContent();
    } catch {
      toast("Bulk action failed");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = () => {
    if (!window.confirm(`Delete ${selected.size} item(s)? This cannot be undone.`)) return;
    void bulkRun(async () => {
      await contentAPI.bulkDelete(Array.from(selected));
    });
  };

  const handleBulkFavorite = (value: boolean) => {
    void bulkRun(async () => {
      await contentAPI.bulkFavorite(Array.from(selected), value);
    });
  };

  const handleBulkTag = () => {
    const tag = bulkTagName.trim().toLowerCase();
    if (!tag) return;
    void bulkRun(async () => {
      await contentAPI.bulkTag(Array.from(selected), [tag]);
    });
  };

  const handleToggleReadLater = useCallback(
    async (id: string, currentValue: boolean) => {
      try {
        await toggleReadLater(id, currentValue);
      } catch {
        toast("Failed to update item");
      }
    },
    [toggleReadLater]
  );

  const handleCreateCollection = async () => {
    const name = collectionName.trim();
    if (!name) return;
    try {
      const { data } = await collectionsAPI.create(name);
      setCollections((prev) => [...prev, data.collection]);
      setCollectionName("");
      toast("Collection created");
    } catch {
      toast("Failed to create collection");
    }
  };

  const handleMoveToCollection = async (collectionId: string) => {
    if (selected.size === 0) return;
    setBulkBusy(true);
    try {
      const { data } = await collectionsAPI.addItems(collectionId, Array.from(selected));
      toast(data.message || "Moved to collection");
      setSelected(new Set());
      setShowCollections(false);
      if (activeCollection === collectionId) loadContent();
    } catch {
      toast("Failed to move to collection");
    } finally {
      setBulkBusy(false);
    }
  };

  const loadReminders = useCallback(async () => {
    try {
      const { data } = await remindersAPI.list();
      setReminders(data.reminders);
    } catch {
      /* non-fatal */
    }
  }, []);

  const handleCancelReminder = async (id: string) => {
    try {
      await remindersAPI.cancel(id);
      setReminders((prev) => prev.filter((r) => r._id !== id));
      toast("Reminder cancelled");
    } catch {
      toast("Failed to cancel reminder");
    }
  };

  const handleExport = async (format: "json" | "csv" | "markdown") => {
    setExporting(format);
    try {
      const blob = (await contentAPI.exportData(format)) as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `second-brain.${format === "markdown" ? "md" : format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast("Export failed");
    } finally {
      setExporting(null);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    try {
      let parsed: unknown;
      const text = await file.text();
      const data = JSON.parse(text);
      parsed = Array.isArray(data) ? data : (data as { items?: unknown }).items;
      if (!Array.isArray(parsed)) throw new Error("bad format");
      const { data: res } = await contentAPI.importData(parsed as ContentPayload[]);
      toast(res?.message || "Imported");
      setShowImport(false);
      setPage(1);
      loadContent();
    } catch {
      window.alert("Import failed. Expected a JSON file with an array of content items (see Export → JSON).");
    } finally {
      setImporting(false);
    }
  };

  const handlePocketImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    try {
      const content = await file.text();
      const { data } = await importAPI.pocket(content);
      toast(data.message || `Imported ${data.added} item(s)`);
      setShowImport(false);
      setPage(1);
      loadContent();
    } catch {
      toast("Import failed");
    } finally {
      setImporting(false);
    }
  };

  const isFiltered = useMemo(() => appliedQ !== "" || favOnly || readLaterOnly || activeTag !== null || activeCollection !== null, [appliedQ, favOnly, readLaterOnly, activeTag, activeCollection]);
  const emptyDashboard = !loading && content.length === 0 && !isFiltered;
  const collectionTitle = activeCollection ? collections.find((c) => c._id === activeCollection)?.name : null;
  const title = collectionTitle
    ? collectionTitle
    : activeTag
      ? `#${activeTag}`
      : activeType === "all"
        ? "All Content"
        : `${activeType}s`;

  return (
    <Layout
      activeType={activeType}
      onTypeChange={setActiveType}
      onManageTags={() => setShowTags(true)}
      onSettings={() => navigate("/settings")}
      onProfile={() => navigate("/settings")}
      onGraph={() => navigate("/graph")}
      collections={collections}
      activeCollection={activeCollection}
      onSelectCollection={setActiveCollection}
      username={user?.username}
      avatar={user?.avatar}
      shareData={shareData}
      loadingShare={false}
      copied={copied}
      onToggleShare={handleOpenShare}
      onCopyLink={handleCopyLink}
      onAdd={openAdd}
      onLogout={handleLogout}
    >
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h2 className="text-xl sm:text-2xl font-bold text-text capitalize mr-auto">
          {title}
        </h2>
        {activeTag && (
          <button
            onClick={() => setActiveTag(null)}
            className="inline-flex items-center gap-1 text-sm text-text-muted bg-surface border border-border px-3 py-1.5 rounded-full hover:bg-surface-hover"
          >
            <Tags size={12} /> #{activeTag} <X size={12} />
          </button>
        )}
        {appliedQ && (
          <span className="text-sm text-text-muted bg-surface border border-border px-3 py-1.5 rounded-full">
            Search: "{appliedQ}"
          </span>
        )}
      </div>

      <div className="mb-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 relative">
            <Search size={16} className="absolute left-3.5 top-3 text-text-faint" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search your brain…"
              className="input-field pl-10 pr-24"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-24 top-2.5 p-1 rounded-xl hover:bg-surface-hover text-text-faint"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
            <button type="submit" className="absolute right-2 top-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent text-accent-text hover:bg-accent-hover transition-all">
              Search
            </button>
          </form>
          <button
            onClick={() => setFavOnly((f) => !f)}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all border ${
              favOnly
                ? "bg-accent/10 border-accent/30 text-accent"
                : "bg-surface border-border text-text-muted hover:bg-surface-hover"
            }`}
          >
            <Star size={16} fill={favOnly ? "currentColor" : "none"} />
            Favorites only
          </button>
          <button
            onClick={() => setReadLaterOnly((r) => !r)}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all border ${
              readLaterOnly
                ? "bg-accent/10 border-accent/30 text-accent"
                : "bg-surface border-border text-text-muted hover:bg-surface-hover"
            }`}
          >
            <Bookmark size={16} fill={readLaterOnly ? "currentColor" : "none"} />
            Read later
          </button>
          <button
            onClick={() => setBulkMode((b) => !b)}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all border ${
              bulkMode
                ? "bg-accent/10 border-accent/20 text-accent"
                : "bg-surface border-border text-text-muted hover:bg-surface-hover"
            }`}
          >
            {bulkMode ? <CheckSquare size={16} /> : <Square size={16} />}
            Select
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowTags(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all">
            <Tags size={13} /> Manage tags
          </button>
          <button
            onClick={() => {
              void loadReminders();
              setShowReminders(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all"
          >
            <Bell size={13} /> Reminders
          </button>
          <button
            onClick={() => setShowCollections(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all"
          >
            <FolderPlus size={13} /> Collections
          </button>
          <div className="relative inline-flex">
            <button
              onClick={() => void handleExport("json")}
              disabled={!!exporting || content.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 rounded-l-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all disabled:opacity-40"
              title="Export as JSON"
            >
              {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              Export
            </button>
            <div className="border-l border-border">
              <select
                value=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (v) void handleExport(v as "csv" | "markdown");
                }}
                disabled={content.length === 0}
                className="h-full bg-transparent text-xs text-text-muted px-1.5 py-2 rounded-r-xl appearance-none cursor-pointer disabled:opacity-40 focus:outline-none"
                aria-label="Export format"
              >
                <option value="" className="bg-surface">▾</option>
                <option value="json" className="bg-surface">JSON</option>
                <option value="csv" className="bg-surface">CSV</option>
                <option value="markdown" className="bg-surface">Markdown</option>
              </select>
            </div>
          </div>
          <button
            onClick={() => setShowImport(true)}
            disabled={importing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all disabled:opacity-40"
            title="Import items from a Pocket HTML export or a JSON export"
          >
            {importing ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            Import
          </button>
        </div>

        {bulkMode && (
          <div className="flex flex-wrap items-center gap-2 bg-accent/5 border border-accent/20 rounded-xl px-3 py-2.5">
            <span className="text-sm text-accent font-medium mr-auto flex items-center gap-1.5">
              <ClipboardList size={15} /> {selected.size} selected
            </span>
            <button
              onClick={() => setSelected(new Set(content.map((c) => c._id)))}
              className="px-2.5 py-1.5 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all"
            >
              Select all
            </button>
            <button onClick={bulkClear} className="px-2.5 py-1.5 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all">
              Clear
            </button>
            <div className="flex gap-1.5">
              <input
                value={bulkTagName}
                onChange={(e) => setBulkTagName(e.target.value)}
                placeholder="# tag to add"
                className="w-36 input-field text-xs py-1.5 px-2.5"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleBulkTag();
                }}
              />
              <button
                onClick={handleBulkTag}
                disabled={!bulkTagName.trim() || bulkBusy || selected.size === 0}
                className="px-2.5 py-1.5 rounded-xl text-xs bg-accent/20 border border-accent/30 text-accent hover:bg-accent/30 transition-all disabled:opacity-40"
              >
                {bulkBusy ? <Loader2 size={12} className="animate-spin" /> : <Tag size={12} />}
              </button>
            </div>
            <button
              onClick={() => handleBulkFavorite(true)}
              disabled={bulkBusy || selected.size === 0}
              className="px-2.5 py-1.5 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all disabled:opacity-40"
            >
              <Star size={13} className="inline -mt-0.5" /> Favorite
            </button>
            <button
              onClick={() => handleBulkDelete()}
              disabled={bulkBusy || selected.size === 0}
              className="px-2.5 py-1.5 rounded-xl text-xs bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-all disabled:opacity-40"
            >
              <Trash2 size={13} className="inline -mt-0.5" /> Delete
            </button>
            <button
              onClick={() => setShowCollections(true)}
              disabled={bulkBusy || selected.size === 0}
              className="px-2.5 py-1.5 rounded-xl text-xs bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all disabled:opacity-40"
            >
              <FolderPlus size={13} className="inline -mt-0.5" /> Move to collection
            </button>
          </div>
        )}

        {stats && (
          <TypeTally
            stats={stats}
            activeType={activeType}
            favOnly={favOnly}
            onType={setActiveType}
            onFav={() => setFavOnly((f) => !f)}
          />
        )}
      </div>

      {loading && content.length === 0 ? (
        <DashboardSkeleton />
      ) : emptyDashboard ? (
        <div className="flex flex-col items-center justify-center h-64 sm:h-80 text-center">
          <EmptyIcon icon={<Brain size={26} />} />
          <p className="text-text-muted font-medium">Your brain is empty</p>
          <p className="text-text-faint text-sm mt-1 px-4">
            Start capturing knowledge: save tweets, videos, docs, links and notes.
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-5">
            <button onClick={openAdd} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-accent text-accent-text hover:bg-accent-hover transition-all">
              <Plus size={15} /> Add your first item
            </button>
            <button onClick={() => setShowSample(true)} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all">
              <Sparkles size={15} /> Load sample brain
            </button>
            <button onClick={() => setAgentsOpen(true)} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all">
              <MessageCircle size={15} /> Ask Nuro
            </button>
            <button onClick={() => setShowTags(true)} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all">
              <Tags size={15} /> Manage tags
            </button>
          </div>
        </div>
      ) : content.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 sm:h-80 text-center">
          <EmptyIcon icon={<Search size={26} />} />
          <p className="text-text-muted font-medium">No matching items found</p>
          <p className="text-text-faint text-sm mt-1 px-4">Try adjusting your search or filters.</p>
          <button onClick={handleClearSearch} className="mt-4 px-4 py-2 rounded-xl text-sm bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all">
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <CardGrid
            items={content}
            onDelete={handleDelete}
            onSave={handleSave}
            onToggleFavorite={handleToggleFav}
            onToggleReadLater={handleToggleReadLater}
            onSummarized={handleSummarized}
            selectable={bulkMode}
            selectedIds={selected}
            onToggleSelect={toggleSelect}
          />
          {pagination && content.length < pagination.total && (
            <div className="flex justify-center mt-8">
              <button
                onClick={handleLoadMore}
                disabled={loading}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all disabled:opacity-50"
              >
                {loading ? "Loading..." : `Load more (${pagination.total - content.length} remaining)`}
              </button>
            </div>
          )}
        </>
      )}

      {showModal && <AddContentModal onClose={() => setShowModal(false)} />}
      {showImport && (
        <Modal open onClose={() => setShowImport(false)} title="Import into your Brain">
          <div className="flex gap-2 mb-5">
            <button
              onClick={() => setImportTab("pocket")}
              className={`flex-1 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                importTab === "pocket"
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-surface text-text-muted hover:bg-surface-hover"
              }`}
            >
              Pocket HTML
            </button>
            <button
              onClick={() => setImportTab("json")}
              className={`flex-1 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                importTab === "json"
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-surface text-text-muted hover:bg-surface-hover"
              }`}
            >
              JSON export
            </button>
          </div>
          {importTab === "pocket" ? (
            <div className="space-y-4">
              <p className="text-sm text-text-muted">
                Upload an HTML export from <strong>Pocket</strong> (Settings → Export). Each saved page becomes a
                link in your Brain; duplicates are skipped automatically.
              </p>
              <label className="flex flex-col items-center gap-2 px-4 py-8 rounded-2xl border border-dashed border-border bg-surface cursor-pointer hover:bg-surface-hover transition-all">
                <Upload size={20} className="text-text-faint" />
                <span className="text-sm text-text-muted">{importing ? "Importing…" : "Choose HTML file"}</span>
                <input
                  type="file"
                  accept=".html,.htm,text/html"
                  disabled={importing}
                  onChange={handlePocketImport}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-text-muted">
                Upload a JSON file previously exported from your Brain (Export → JSON). Items are restored as-is.
              </p>
              <label className="flex flex-col items-center gap-2 px-4 py-8 rounded-2xl border border-dashed border-border bg-surface cursor-pointer hover:bg-surface-hover transition-all">
                <Upload size={20} className="text-text-faint" />
                <span className="text-sm text-text-muted">{importing ? "Importing…" : "Choose JSON file"}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={importing}
                  onChange={handleImport}
                  className="sr-only"
                />
              </label>
            </div>
          )}
        </Modal>
      )}
      {showSample && (
        <SampleBrainModal
          onClose={() => setShowSample(false)}
          onLoaded={() => {
            setShowSample(false);
            setPage(1);
            loadContent();
            toast("Sample brain loaded. Explore your new items");
          }}
        />
      )}
      {showTags && <TagsPanel open onClose={() => setShowTags(false)} onFilterTag={(tag) => setActiveTag(tag)} />}
      {showCollections && (
        <Modal open onClose={() => setShowCollections(false)} title="Collections">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">New collection</label>
              <div className="flex gap-2">
                <input
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCreateCollection();
                  }}
                  placeholder="e.g. Design inspo"
                  className="input-field flex-1 min-w-0"
                />
                <button
                  onClick={handleCreateCollection}
                  disabled={!collectionName.trim()}
                  className="px-3 py-2 rounded-xl bg-accent text-accent-text text-sm font-semibold hover:bg-accent-hover transition-all disabled:opacity-40"
                >
                  Create
                </button>
              </div>
            </div>

            {selected.size > 0 && (
              <div>
                <p className="text-sm text-text font-medium mb-2">
                  Move <span className="text-accent">{selected.size}</span> selected item(s) to:
                </p>
                {collections.length === 0 ? (
                  <p className="text-xs text-text-muted">Create a collection above first.</p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {collections.map((c) => (
                      <button
                        key={c._id}
                        onClick={() => void handleMoveToCollection(c._id)}
                        disabled={bulkBusy}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all disabled:opacity-50"
                      >
                        <FolderPlus size={14} />
                        <span className="truncate">{c.name}</span>
                        <span className="ml-auto text-xs text-text-faint">{c.itemIds.length}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {selected.size === 0 && collections.length > 0 && (
              <div>
                <p className="text-sm text-text font-medium mb-2">Your collections</p>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {collections.map((c) => (
                    <div
                      key={c._id}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm bg-surface border border-border text-text"
                    >
                      <FolderPlus size={14} className="text-text-muted" />
                      <span className="truncate">{c.name}</span>
                      <span className="ml-auto text-xs text-text-faint">{c.itemIds.length} item(s)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
      {showReminders && (
        <Modal open onClose={() => setShowReminders(false)} title="Reminders">
          {reminders.length === 0 ? (
            <p className="text-sm text-text-muted">
              No reminders yet. Ask <strong>Nuro</strong>, e.g.{" "}
              <em>"remind me to read my React notes Saturday 9am"</em>, and it will schedule one for you.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {reminders.map((r) => (
                <div
                  key={r._id}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-surface border border-border"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-text truncate">{r.text}</p>
                    <p className="text-xs text-text-faint">
                      {new Date(r.dueAt).toLocaleString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      {r.status === "sent" ? " · sent" : r.status === "cancelled" ? " · cancelled" : ""}
                    </p>
                  </div>
                  {r.status === "pending" && (
                    <button
                      onClick={() => void handleCancelReminder(r._id)}
                      className="px-2.5 py-1.5 rounded-xl text-xs bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-all"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
      {showShare && (
        <ShareModal
          shareData={shareData}
          onSaved={(data) => {
            setShareData(data);
            setShowShare(false);
          }}
          onClose={() => setShowShare(false)}
        />
      )}
    </Layout>
  );
};
