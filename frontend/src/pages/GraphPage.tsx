import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Star,
  X,
  Square,
  Orbit,
  Maximize2,
  RefreshCw,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { Layout } from "../components/layout/Layout";
import { GraphView, graphTypeColors } from "../components/graph/GraphView";
import type { GraphViewHandle } from "../components/graph/GraphView";
import { AddContentModal } from "../components/modals/AddContentModal";
import { ShareModal } from "../components/modals/ShareModal";
import { useAuthStore } from "../store/authStore";
import { useThemeStore } from "../store/themeStore";
import { contentAPI, shareAPI } from "../api/axios";
import type { ContentType, GraphData, GraphNode, ShareInfo } from "../types";

const TYPE_LABELS: Record<ContentType, string> = {
  tweet: "Tweets",
  video: "Videos",
  doc: "Docs",
  link: "Links",
  note: "Notes",
  tag: "Tags",
};

const neighborOf = (nodeId: string, links: GraphData["links"]): Set<string> => {
  const set = new Set<string>();
  links.forEach((l) => {
    if (l.source === nodeId) set.add(l.target);
    if (l.target === nodeId) set.add(l.source);
  });
  return set;
};

export const GraphPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { theme } = useThemeStore();
  const dark = theme === "dark";

  const [data, setData] = useState<GraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const [typeFilter, setTypeFilter] = useState<Set<ContentType>>(new Set());
  const [favOnly, setFavOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [showResults, setShowResults] = useState(false);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [shareData, setShareData] = useState<ShareInfo>({ isShared: false, shareLink: null });
  const [copying, setCopying] = useState(false);

  const viewRef = useRef<GraphViewHandle>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const loadGraph = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const { data: g } = await contentAPI.getGraph();
      setData(g);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGraph();
    shareAPI
      .getStatus()
      .then(({ data: s }) => setShareData(s))
      .catch(() => {});
  }, [loadGraph]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowResults(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const allNodes = useMemo(() => data?.nodes ?? [], [data]);
  const allLinks = useMemo(() => data?.links ?? [], [data]);

  const filtered = useMemo(() => {
    let base = allNodes;
    if (typeFilter.size) base = base.filter((n) => typeFilter.has(n.type));
    if (favOnly) base = base.filter((n) => n.favorite);

    const baseIds = new Set(base.map((n) => n.id));
    let visible = base;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matches = base.filter((n) => n.title.toLowerCase().includes(q));
      const matchIds = new Set(matches.map((m) => m.id));
      const ctx = new Set<string>();
      allLinks.forEach((l) => {
        if (!baseIds.has(l.source) || !baseIds.has(l.target)) return;
        if (matchIds.has(l.source)) ctx.add(l.target);
        if (matchIds.has(l.target)) ctx.add(l.source);
      });
      visible = matches.concat(base.filter((n) => ctx.has(n.id) && !matchIds.has(n.id)));
    }

    const ids = new Set(visible.map((n) => n.id));
    const links = allLinks.filter((l) => ids.has(l.source) && ids.has(l.target));
    return { nodes: visible, links };
  }, [allNodes, allLinks, typeFilter, favOnly, search]);

  const searchMatches = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.trim().toLowerCase();
    return allNodes.filter((n) => n.title.toLowerCase().includes(q)).slice(0, 8);
  }, [allNodes, search]);

  const selectedNode = useMemo(
    () => allNodes.find((n) => n.id === selectedId) ?? null,
    [allNodes, selectedId]
  );

  const selectedNeighbors = useMemo(() => {
    if (!selectedNode) return null;
    const ids = neighborOf(selectedNode.id, allLinks);
    return allNodes.filter((n) => ids.has(n.id));
  }, [selectedNode, allNodes, allLinks]);

  const typeCounts = useMemo(() => {
    const m = new Map<ContentType, number>();
    allNodes.forEach((n) => m.set(n.type, (m.get(n.type) ?? 0) + 1));
    return m;
  }, [allNodes]);

  const toggleType = (t: ContentType) => {
    setTypeFilter((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  const handleHover = useCallback((id: string | null) => setHoveredId(id), []);

  const handleNodeClick = useCallback((node: GraphNode) => {
    setSelectedId(node.id);
  }, []);

  const handlePickResult = (node: GraphNode) => {
    setSelectedId(node.id);
    setTimeout(() => viewRef.current?.centerOn(node.id), 60);
    setShowResults(false);
  };

  const handleLogout = useCallback(() => {
    logout();
    navigate("/signin");
  }, [logout, navigate]);

  const handleCopyLink = useCallback(() => {
    if (shareData.shareLink) {
      navigator.clipboard.writeText(shareData.shareLink);
      setCopying(true);
      setTimeout(() => setCopying(false), 2500);
    }
  }, [shareData.shareLink]);

  const toggleFavorite = async (node: GraphNode) => {
    try {
      await contentAPI.toggleFavorite(node.id, !node.favorite);
      await loadGraph(false);
    } catch {
      /* non-fatal */
    }
  };

  const activeCounts =
    typeFilter.size || favOnly || search.trim()
      ? `${filtered.nodes.length} node${filtered.nodes.length === 1 ? "" : "s"}`
      : null;

  return (
    <Layout
      activeType="all"
      onTypeChange={() => {}}
      onManageTags={() => navigate("/dashboard")}
      onSettings={() => navigate("/settings")}
      onProfile={() => navigate("/settings")}
      username={user?.username}
      avatar={user?.avatar}
      shareData={shareData}
      loadingShare={false}
      copied={copying}
      onToggleShare={() => setShowShare(true)}
      onCopyLink={handleCopyLink}
      onAdd={() => setShowModal(true)}
      onLogout={handleLogout}
    >
      <div
        className="relative h-[calc(100vh-210px)] min-h-[480px] overflow-hidden rounded-2xl border border-border bg-surface"
        onMouseDown={(e) => {
          const el = e.target as HTMLElement;
          if (el.tagName === "CANVAS") setSelectedId(null);
        }}
      >
        {loading ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-text-muted">
            <Loader2 size={22} className="animate-spin" />
            <p className="text-sm">Building graph…</p>
          </div>
        ) : error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-4">
            <p className="text-sm text-text-muted">Failed to load the graph.</p>
            <button
              onClick={() => loadGraph()}
              className="px-4 py-2 rounded-xl text-sm bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all"
            >
              Retry
            </button>
          </div>
        ) : allNodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-4">
            <span className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Orbit size={26} />
            </span>
            <p className="text-text-muted font-medium">Your brain is empty</p>
            <p className="text-text-faint text-sm">Add content, tag related items, and they will form a network here.</p>
            <button
              onClick={() => navigate("/dashboard")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-accent text-accent-text hover:bg-accent-hover transition-all"
            >
              Go to dashboard
            </button>
          </div>
        ) : (
          <>
            <GraphView
              ref={viewRef}
              nodes={filtered.nodes}
              links={filtered.links}
              mode={mode}
              dark={dark}
              hoveredId={hoveredId}
              selectedId={selectedId}
              onNodeHover={handleHover}
              onNodeClick={handleNodeClick}
            />

            {/* Toolbar */}
            <div className="absolute top-3 left-3 right-3 pointer-events-none flex flex-wrap items-start justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2 max-w-full">
                <div className="flex rounded-xl border border-border bg-bg/90 backdrop-blur-md p-1 text-xs font-medium overflow-hidden">
                  <button
                    onClick={() => setMode("2d")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all ${
                      mode === "2d" ? "bg-accent text-accent-text" : "text-text-muted hover:text-text"
                    }`}
                  >
                    <Square size={13} /> 2D
                  </button>
                  <button
                    onClick={() => setMode("3d")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all ${
                      mode === "3d" ? "bg-accent text-accent-text" : "text-text-muted hover:text-text"
                    }`}
                  >
                    <Orbit size={13} /> 3D
                  </button>
                </div>

                <div className="flex items-center gap-1.5 p-1 rounded-xl border border-border bg-bg/90 backdrop-blur-md text-xs font-medium">
                  <button
                    onClick={() => setTypeFilter(new Set())}
                    disabled={typeFilter.size === 0}
                    className={`px-2.5 py-1.5 rounded-xl transition-all disabled:opacity-40 ${
                      typeFilter.size === 0
                        ? "bg-accent/10 border border-accent/20 text-accent"
                        : "text-text-muted hover:bg-surface-hover"
                    }`}
                  >
                    All
                  </button>
                  {(["tweet", "video", "doc", "link", "note", "tag"] as ContentType[]).map((t) => {
                    const active = typeFilter.size === 0 || typeFilter.has(t);
                    return (
                      <button
                        key={t}
                        onClick={() => toggleType(t)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all ${
                          active ? "border-transparent" : "border-border opacity-50"
                        }`}
                        title={TYPE_LABELS[t]}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ background: graphTypeColors[t] }} />
                        <span className="hidden sm:inline">{TYPE_LABELS[t]}</span>
                        <span className="text-text-faint">{typeCounts.get(t) ?? 0}</span>
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setFavOnly((f) => !f)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-all ${
                      favOnly ? "text-accent" : "text-text-muted hover:text-text"
                    }`}
                    title="Favorites only"
                  >
                    <Star size={13} fill={favOnly ? "currentColor" : "none"} /> Fav
                  </button>
                </div>

                {/* Search */}
                <div ref={searchRef} className="relative">
                  <div className="flex items-center gap-2 pl-2.5 pr-2 py-1 rounded-xl border border-border bg-bg/90 backdrop-blur-md text-xs font-medium">
                    <Search size={13} className="text-text-faint" />
                    <input
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setShowResults(true);
                      }}
                      onFocus={() => setShowResults(true)}
                      placeholder="Find a note…"
                      className="w-36 sm:w-44 bg-transparent outline-none text-text placeholder:text-text-faint"
                    />
                    {search && (
                      <button
                        onClick={() => {
                          setSearch("");
                          setShowResults(false);
                        }}
                        className="text-text-faint hover:text-text"
                        aria-label="Clear search"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                  {showResults && searchMatches.length > 0 && (
                    <div className="absolute left-0 top-full mt-1.5 w-64 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface shadow-xl z-10 py-1">
                      {searchMatches.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handlePickResult(n)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm text-text hover:bg-surface-hover transition-all"
                        >
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ background: graphTypeColors[n.type] }} />
                          <span className="truncate">{n.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-bg/90 backdrop-blur-md text-[11px] text-text-muted font-medium">
                  <span>{filtered.nodes.length} nodes</span>
                  <span className="text-text-faint">·</span>
                  <span>{filtered.links.length} links</span>
                  {data?.truncated && (
                    <>
                      <span className="text-text-faint">·</span>
                      <span className="text-text-faint">{data.totalItems} total</span>
                    </>
                  )}
                  {activeCounts && (
                    <>
                      <span className="text-text-faint">·</span>
                      <span>{activeCounts}</span>
                    </>
                  )}
                </div>
                <button
                  onClick={() => viewRef.current?.zoomToFit()}
                  className="p-2 rounded-xl border border-border bg-bg/90 backdrop-blur-md text-text-muted hover:text-text hover:bg-surface-hover transition-all"
                  title="Fit to view"
                >
                  <Maximize2 size={14} />
                </button>
                <button
                  onClick={() => loadGraph()}
                  className="p-2 rounded-xl border border-border bg-bg/90 backdrop-blur-md text-text-muted hover:text-text hover:bg-surface-hover transition-all"
                  title="Refresh graph"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>

            {/* Legend */}
            <div className="absolute bottom-3 left-3 flex items-center gap-3 px-3 py-2 rounded-xl border border-border bg-bg/90 backdrop-blur-md text-[11px] text-text-muted font-medium">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ background: dark ? "#fafafa" : "#0a0a0a" }} />
                Fav
              </span>
              {(["tweet", "video", "doc", "link", "note", "tag"] as ContentType[]).map((t) => (
                <span key={t} className="hidden sm:flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: graphTypeColors[t] }} />
                  {TYPE_LABELS[t].replace("s", "")}
                </span>
              ))}
              {mode === "2d" && (
                <span className="text-text-faint hidden lg:inline">· drag nodes · scroll to zoom</span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Detail panel */}
      {selectedNode && !loading && (
        <div className="absolute inset-y-0 right-3 top-3 bottom-3 w-80 max-w-[85vw] z-20 flex flex-col rounded-2xl border border-border bg-surface/95 backdrop-blur-xl shadow-2xl overflow-hidden">
          <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-border">
            <p className="text-sm font-semibold text-text leading-snug">{selectedNode.title}</p>
            <button
              onClick={() => setSelectedId(null)}
              className="p-1.5 rounded-xl text-text-muted hover:bg-surface-hover hover:text-text transition-all shrink-0"
              aria-label="Close details"
            >
              <X size={15} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium capitalize"
                style={{ background: `${graphTypeColors[selectedNode.type]}22`, color: "var(--text)" }}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: graphTypeColors[selectedNode.type] }} />
                {TYPE_LABELS[selectedNode.type]}
              </span>
              {selectedNode.favorite && (
                <span className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-medium bg-bg border border-border text-text-muted">
                  <Star size={10} fill="currentColor" /> Favorite
                </span>
              )}
            </div>

            {selectedNode.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedNode.tags.map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded-md bg-surface border border-border text-[11px] text-text-muted">
                    #{t}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => toggleFavorite(selectedNode)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
                  selectedNode.favorite
                    ? "bg-accent/10 border-accent/20 text-accent"
                    : "bg-surface border-border text-text-muted hover:bg-surface-hover"
                }`}
              >
                <Star size={13} fill={selectedNode.favorite ? "currentColor" : "none"} />
                {selectedNode.favorite ? "Favorited" : "Add to favorites"}
              </button>
              {selectedNode.link && (
                <a
                  href={selectedNode.link}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all"
                >
                  <ExternalLink size={13} /> Open source
                </a>
              )}
              <button
                onClick={() => navigate("/dashboard")}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-accent text-accent-text hover:bg-accent-hover transition-all"
              >
                View in dashboard
              </button>
            </div>
          </div>

          {selectedNeighbors && selectedNeighbors.length > 0 && (
            <div className="border-t border-border px-4 py-3 max-h-52 overflow-y-auto">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-faint mb-2">
                Connected · {selectedNeighbors.length}
              </p>
              <div className="flex flex-col">
                {selectedNeighbors.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => handlePickResult(n)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-xl text-sm text-text-muted hover:bg-surface-hover hover:text-text transition-all text-left"
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: graphTypeColors[n.type] }} />
                    <span className="truncate">{n.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {showModal && <AddContentModal onClose={() => setShowModal(false)} />}
      {showShare && (
        <ShareModal
          shareData={shareData}
          onSaved={(s) => {
            setShareData(s);
            setShowShare(false);
          }}
          onClose={() => setShowShare(false)}
        />
      )}
    </Layout>
  );
};

export default GraphPage;