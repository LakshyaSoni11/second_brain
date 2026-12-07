import React, {
  forwardRef,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { GraphLink, GraphNode } from "../../types";

// Lazy-loaded so the heavy 2D canvas lib and the ~600KB three.js dependency
// are only fetched when this view is actually rendered.
const ForceGraph2D: any = lazy(() =>
  import("react-force-graph-2d").then((m: any) => ({ default: m.default }))
);
const ForceGraph3D: any = lazy(() =>
  import("react-force-graph-3d").then((m: any) => ({ default: m.default }))
);

const GraphLoading = () => (
  <div className="w-full h-full flex items-center justify-center text-text-faint text-sm">
    Loading graph engine…
  </div>
);

export type GraphMode = "2d" | "3d";

export interface GraphViewHandle {
  centerOn: (id: string) => void;
  zoomToFit: () => void;
}

interface GraphViewProps {
  nodes: GraphNode[];
  links: GraphLink[];
  mode: GraphMode;
  dark: boolean;
  hoveredId: string | null;
  selectedId: string | null;
  onNodeHover: (id: string | null) => void;
  onNodeClick: (node: GraphNode) => void;
}

// Data-encoding palette — UI chrome stays monochrome, node fills are muted by type.
const TYPE_COLORS: Record<string, string> = {
  tweet: "#60a5fa",
  video: "#f87171",
  doc: "#34d399",
  link: "#a78bfa",
  note: "#fbbf24",
  tag: "#22d3ee",
};
const DEFAULT_NODE = "#94a3b8";
const ACCENT_LIGHT = "#0a0a0a";
const ACCENT_DARK = "#fafafa";
const GOLD_DARK = "#e9b44c";
const GOLD = "#8a6404";

const resolveId = (endpoint: unknown): string => {
  if (isStringEndpoint(endpoint)) return endpoint;
  return (endpoint as { id: string }).id;
};
const isStringEndpoint = (e: unknown): e is string => typeof e === "string";

const useContainerSize = (): [React.RefObject<HTMLDivElement>, { width: number; height: number }] => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setSize({
        width: Math.max(320, el.clientWidth),
        height: Math.max(320, el.clientHeight),
      });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return [ref, size];
};

export const GraphView = forwardRef<GraphViewHandle, GraphViewProps>(
  ({ nodes, links, mode, dark, hoveredId, selectedId, onNodeHover, onNodeClick }, ref) => {
    const [containerRef, size] = useContainerSize();
    const fg2dRef = useRef<any>(null);
    const fg3dRef = useRef<any>(null);

    const degreeById = useMemo(() => {
      const m = new Map<string, number>();
      links.forEach((l) => {
        const s = resolveId(l.source);
        const t = resolveId(l.target);
        m.set(s, (m.get(s) ?? 0) + 1);
        m.set(t, (m.get(t) ?? 0) + 1);
      });
      return m;
    }, [links]);

    const nodesById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

    const neighbors = useMemo(() => {
      const set = new Set<string>();
      if (!hoveredId) return set;
      links.forEach((l) => {
        const s = resolveId(l.source);
        const t = resolveId(l.target);
        if (s === hoveredId) set.add(t);
        if (t === hoveredId) set.add(s);
      });
      return set;
    }, [hoveredId, links]);

    const dimColor = dark ? "rgba(148,163,184,0.10)" : "rgba(100,116,139,0.12)";

    const nodeColor = useCallback(
      (node: any) => {
        if (hoveredId) {
          if (node.id === hoveredId) return dark ? ACCENT_DARK : ACCENT_LIGHT;
          if (neighbors.has(node.id)) return TYPE_COLORS[node.type as string] ?? DEFAULT_NODE;
          return dimColor;
        }
        if (node.favorite) return dark ? GOLD_DARK : GOLD;
        return TYPE_COLORS[node.type as string] ?? DEFAULT_NODE;
      },
      [hoveredId, neighbors, dark, dimColor]
    );

    const linkColor = useCallback(
      (link: any) => {
        const s = resolveId(link.source);
        const t = resolveId(link.target);
        if (!hoveredId) return dark ? "rgba(148,163,184,0.10)" : "rgba(100,116,139,0.14)";
        if (s === hoveredId || t === hoveredId) return dark ? "rgba(250,250,250,0.4)" : "rgba(10,10,10,0.35)";
        if (neighbors.has(s) && neighbors.has(t)) return dark ? "rgba(148,163,184,0.25)" : "rgba(100,116,139,0.25)";
        return dark ? "rgba(148,163,184,0.05)" : "rgba(100,116,139,0.05)";
      },
      [hoveredId, neighbors, dark]
    );

    const linkWidth = useCallback(
      (link: any) => {
        const base = Math.max(0.4, Math.min(2.5, (link.weight ?? 1) * 0.8));
        if (hoveredId) {
          const s = resolveId(link.source);
          const t = resolveId(link.target);
          if (s === hoveredId || t === hoveredId) return base + 1;
        }
        return base;
      },
      [hoveredId]
    );

    const nodeVal = useCallback(
      (node: any) => 1 + Math.min(10, degreeById.get(node.id) ?? 0),
      [degreeById]
    );

    const nodeRadius = useCallback(
      (node: any) => 3 + Math.min(9, degreeById.get(node.id) ?? 0) * 0.55,
      [degreeById]
    );

    const handleHover = useCallback(
      (node: any) => onNodeHover(node ? (node.id as string) : null),
      [onNodeHover]
    );

    const handleClick = useCallback(
      (node: any) => {
        const graphNode = nodesById.get(node.id as string);
        if (graphNode) onNodeClick(graphNode);
      },
      [nodesById, onNodeClick]
    );

    useImperativeHandle(
      ref,
      () => ({
        centerOn(id: string) {
          const libNodes =
            mode === "2d" ? fg2dRef.current?.graphData()?.nodes : fg3dRef.current?.graphData()?.nodes;
          const libNode = libNodes?.find((cn: any) => (cn as { id?: string }).id === id);
          if (!libNode) return;
          if (mode === "2d") {
            fg2dRef.current?.centerAt(libNode.x, libNode.y, 1000);
            fg2dRef.current?.zoom(2, 800);
          } else {
            fg3dRef.current?.cameraPosition(
              { x: libNode.x, y: libNode.y, z: libNode.z + 140 },
              { x: libNode.x, y: libNode.y, z: libNode.z },
              800
            );
          }
        },
        zoomToFit() {
          if (mode === "2d") fg2dRef.current?.zoomToFit(600, 60);
          else fg3dRef.current?.zoomToFit(600, 150);
        },
      }),
      [nodes, mode, nodesById]
    );

    // Re-orient to the newly selected node whenever the selection changes from a search/panel click.
    const prevSelectedId = useRef<string | null>(null);
    useEffect(() => {
      if (selectedId && selectedId !== prevSelectedId.current) {
        prevSelectedId.current = selectedId;
        // defer until the sim assigned x/y to nodes (fresh graphData)
        const t = setTimeout(() => {
          const libNode = (
            mode === "2d" ? fg2dRef.current?.graphData()?.nodes : fg3dRef.current?.graphData()?.nodes
          )?.find((cn: any) => (cn as { id?: string }).id === selectedId);
          if (libNode) {
            if (mode === "2d") {
              fg2dRef.current?.centerAt(libNode.x, libNode.y, 1000);
              fg2dRef.current?.zoom(2, 800);
            } else {
              fg3dRef.current?.cameraPosition(
                { x: libNode.x, y: libNode.y, z: libNode.z + 140 },
                { x: libNode.x, y: libNode.y, z: libNode.z },
                800
              );
            }
          }
        }, 350);
        return () => clearTimeout(t);
      }
      prevSelectedId.current = selectedId;
    }, [selectedId, mode]);

    const shortLabel = useCallback(
      (node: any) => ((node.title as string | undefined) ?? "").slice(0, 28),
      []
    );

    // ── 2D custom canvas rendering ─────────────────────────────
    const nodeCanvasObject = useCallback(
      (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
        const r = nodeRadius(node);
        const isHovered = node.id === hoveredId;
        const isSelected = node.id === selectedId;
        const showLabel = isHovered || isSelected;

        ctx.beginPath();
        ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
        ctx.fillStyle = nodeColor(node);
        ctx.fill();

        if (isHovered || isSelected || node.favorite) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, r + 2, 0, 2 * Math.PI);
          ctx.strokeStyle = dark ? "rgba(250,250,250,0.7)" : "rgba(10,10,10,0.55)";
          ctx.lineWidth = 1.5 / globalScale;
          ctx.stroke();
        }

        if (showLabel) {
          ctx.font = `${11 / globalScale}px Inter, system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillStyle = dark ? ACCENT_DARK : ACCENT_LIGHT;
          const label = shortLabel(node);
          ctx.fillText(label, node.x, node.y + r + 4 / globalScale);
        }
      },
      [nodeRadius, nodeColor, shortLabel, dark, hoveredId, selectedId]
    );

    const nodePointerAreaPaint = useCallback(
      (node: any, color: string, ctx: CanvasRenderingContext2D) => {
        const r = nodeRadius(node) + 3;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(node.x, node.y, r, 0, 2 * Math.PI);
        ctx.fill();
      },
      [nodeRadius]
    );

    const tooltipLabel = useCallback(
      (node: any) => `<b>${(node.title as string) ?? ""}</b>`,
      []
    );

    const commonData = useMemo(
      () => ({
        nodes,
        links: links.map((l) => ({
          source: l.source,
          target: l.target,
          weight: l.weight,
        })),
      }),
      [nodes, links]
    );

    return (
      <div ref={containerRef} className="relative w-full h-full">
        {size.width > 0 &&
          size.height > 0 &&
          (mode === "2d" ? (
            <Suspense fallback={<GraphLoading />}>
              <ForceGraph2D
              ref={fg2dRef}
              graphData={commonData}
              width={size.width}
              height={size.height}
              backgroundColor="rgba(0,0,0,0)"
              nodeId="id"
              nodeVal={nodeVal}
              nodeColor={nodeColor}
              nodeCanvasObjectMode={() => "replace"}
              nodeCanvasObject={nodeCanvasObject}
              nodePointerAreaPaint={nodePointerAreaPaint}
              nodeRelSize={5}
              linkColor={linkColor}
              linkWidth={linkWidth}
              linkDirectionalParticles={(link: any) => {
                const s = resolveId(link.source);
                const t = resolveId(link.target);
                return hoveredId && (s === hoveredId || t === hoveredId) ? 2 : 0;
              }}
              linkDirectionalParticleWidth={1.5}
              linkDirectionalParticleSpeed={0.006}
              cooldownTicks={120}
              onNodeHover={handleHover}
              onNodeClick={handleClick}
            />
            </Suspense>
          ) : (
            <Suspense fallback={<GraphLoading />}>
              <ForceGraph3D
              ref={fg3dRef}
              graphData={commonData}
              width={size.width}
              height={size.height}
              backgroundColor={dark ? "#0a0a0a" : "#ffffff"}
              showNavInfo={false}
              nodeId="id"
              nodeVal={(node: any) => nodeVal(node) / 12}
              nodeColor={nodeColor}
              nodeLabel={tooltipLabel}
              linkColor={linkColor}
              linkWidth={(link: any) => Math.max(0.5, Math.min(3, (link.weight ?? 1) * 0.8))}
              warmupTicks={80}
              onNodeHover={handleHover}
              onNodeClick={handleClick}
            />
            </Suspense>
          ))}
      </div>
    );
  }
);

GraphView.displayName = "GraphView";

export const graphTypeColors = TYPE_COLORS;
export { ACCENT_LIGHT, ACCENT_DARK };