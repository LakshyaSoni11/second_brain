import React from "react";
import { Sidebar } from "./Sidebar";
import { Navbar } from "./Navbar";
import { AgentPanel } from "../agents/AgentPanel";
import { FloatingChat } from "../agents/FloatingChat";
import type { ContentFilter, ShareInfo, Collection } from "../../types";

interface LayoutProps {
  activeType: ContentFilter;
  onTypeChange: (type: ContentFilter) => void;
  onManageTags?: () => void;
  onSettings?: () => void;
  onProfile?: () => void;
  onGraph?: () => void;
  collections?: Collection[];
  activeCollection?: string | null;
  onSelectCollection?: (id: string | null) => void;
  username?: string;
  avatar?: string | null;
  shareData: ShareInfo;
  loadingShare: boolean;
  copied: boolean;
  onToggleShare: () => void;
  onCopyLink: () => void;
  onAdd: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeType,
  onTypeChange,
  onManageTags,
  onSettings,
  onProfile,
  onGraph,
  collections,
  activeCollection,
  onSelectCollection,
  username,
  avatar,
  shareData,
  loadingShare,
  copied,
  onToggleShare,
  onCopyLink,
  onAdd,
  onLogout,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r border-border bg-surface">
        <Sidebar
          activeType={activeType}
          onTypeChange={onTypeChange}
          onManageTags={onManageTags}
          onSettings={onSettings}
          onGraph={onGraph}
          collections={collections}
          activeCollection={activeCollection}
          onSelectCollection={onSelectCollection}
        />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full w-64 max-w-[80vw] bg-surface border-r border-border animate-slide-in shadow-2xl">
            <Sidebar
              activeType={activeType}
              onTypeChange={onTypeChange}
              onManageTags={onManageTags}
              onSettings={onSettings}
              onGraph={onGraph}
              onClose={() => setSidebarOpen(false)}
              collections={collections}
              activeCollection={activeCollection}
              onSelectCollection={onSelectCollection}
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          username={username}
          avatar={avatar}
          shareData={shareData}
          loadingShare={loadingShare}
          copied={copied}
          onMenuClick={() => setSidebarOpen(true)}
          onToggleShare={onToggleShare}
          onCopyLink={onCopyLink}
          onAdd={onAdd}
          onLogout={onLogout}
          onSettings={onSettings}
          onProfile={onProfile}
          onGraph={onGraph}
        />
        <main className="flex-1 w-full max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      <AgentPanel />
      <FloatingChat />
    </div>
  );
};
