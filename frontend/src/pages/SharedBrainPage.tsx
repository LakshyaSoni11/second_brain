import React, { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Brain, Globe, Lock, Eye, EyeOff, Loader2, Copy, Check, Sun, Moon, X } from "lucide-react";
import { CardGrid } from "../components/cards/CardGrid";
import { shareAPI } from "../api/axios";
import type { Content } from "../types";
import { useThemeStore } from "../store/themeStore";
import { useAuthStore } from "../store/authStore";
import { SharedBrainChat } from "../components/agents/SharedBrainChat";

export interface SharedBrainData {
  username: string;
  content: Content[];
}

export const SharedBrainPage: React.FC = () => {
  const { hash } = useParams<{ hash: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [data, setData] = useState<SharedBrainData | null>(null);
  const [error, setError] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copyStatus, setCopyStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const { theme, toggle } = useThemeStore();

  const handleCopy = async () => {
    if (!isAuthenticated) {
      navigate("/signin");
      return;
    }
    if (!hash || copying) return;
    setCopying(true);
    setCopyStatus(null);
    try {
      const res = await shareAPI.copyBrain(hash);
      const { added, skipped } = res.data;
      setCopyStatus({
        type: "success",
        message: `Copied ${added} item${added === 1 ? "" : "s"}${skipped > 0 ? ` (${skipped} duplicate${skipped === 1 ? "" : "s"} skipped)` : ""}`,
      });
      setTimeout(() => setCopyStatus(null), 5000);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      const msg = err.response?.data?.message || "Failed to copy brain content";
      setCopyStatus({ type: "error", message: msg });
      setTimeout(() => setCopyStatus(null), 5000);
    } finally {
      setCopying(false);
    }
  };

  const load = useCallback(
    async (pw?: string) => {
      if (!hash) return;
      setLoading(true);
      setError("");
      try {
        const { data } = await shareAPI.getSharedBrain(hash, pw);
        setData(data);
        setNeedsPassword(false);
        setPassword("");
      } catch (e) {
        const status = (e as { response?: { status?: number } })?.response?.status;
        if (status === 401) {
          setNeedsPassword(true);
          setError("This brain is password-protected.");
        } else if (status === 410) {
          setError("This shared brain link has expired.");
        } else {
          setError("This brain is not found or is no longer shared.");
        }
      } finally {
        setLoading(false);
      }
    },
    [hash]
  );

  useEffect(() => {
    if (!hash) return;
    setData(null);
    setNeedsPassword(false);
    setError("");
    void load();
  }, [hash, load]);

  if (error && !needsPassword) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center p-6 bg-bg">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface border border-border text-text-muted">
          <Lock size={26} />
        </span>
        <h2 className="text-xl font-semibold text-text mb-2">Brain not found</h2>
        <p className="text-text-muted text-sm max-w-sm">{error}</p>
        <button onClick={toggle} className="mt-4 text-xs text-text-faint hover:text-text">
          {theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        </button>
      </div>
    );
  }

  if (needsPassword) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-bg">
        <div className="w-full max-w-md bg-surface border border-border rounded-2xl p-6 sm:p-8 animate-fade-in">
          <div className="text-center mb-6">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-accent flex items-center justify-center mb-4">
              <Lock className="w-5 h-5 text-accent-text" />
            </div>
            <h2 className="text-xl font-semibold text-text">Password protected</h2>
            <p className="text-sm text-text-muted mt-1">Enter the password to view this brain.</p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void load(password);
            }}
            className="space-y-4"
          >
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Share password"
                className="input-field pr-12"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-faint hover:text-text"
                aria-label={showPass ? "Hide password" : "Show password"}
              >
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <button type="submit" disabled={loading || !password} className="w-full btn-primary py-3">
              {loading ? <Loader2 size={16} className="animate-spin" /> : "View brain"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="animate-spin w-8 h-8 border-2 border-accent border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border bg-bg/80 backdrop-blur-xl px-4 sm:px-6 py-4">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 shrink-0 rounded-xl bg-accent flex items-center justify-center">
              <Brain className="w-4 h-4 text-accent-text" />
            </div>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-text truncate block">
                {data.username || "Shared"}&apos;s Brain
              </span>
              <div className="flex items-center gap-1 text-xs text-text-faint mt-0.5">
                <Globe size={11} />
                <span>Public · Read only</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              disabled={copying}
              className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer shadow-sm"
              title="Copy to my brain"
            >
              {copying ? (
                <Loader2 size={13} className="animate-spin" />
              ) : copyStatus?.type === "success" ? (
                <Check size={13} />
              ) : (
                <Copy size={13} />
              )}
              <span>{copying ? "Copying..." : copyStatus?.type === "success" ? "Copied!" : "Copy to my brain"}</span>
            </button>
            <button onClick={toggle} className="p-1.5 rounded-xl bg-surface border border-border text-text-faint hover:text-text transition-all" aria-label="Toggle theme">
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <span className="text-xs text-text-faint bg-surface border border-border px-3 py-1 rounded-full shrink-0">
              {data.content.length} items
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-4 sm:p-6">
        {copyStatus && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs flex items-center justify-between transition-all ${
              copyStatus.type === "success"
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                : "bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400"
            }`}
          >
            <span>{copyStatus.message}</span>
            <button onClick={() => setCopyStatus(null)} className="ml-2 hover:opacity-75" aria-label="Dismiss">
              <X size={13} />
            </button>
          </div>
        )}

        {hash && <SharedBrainChat hash={hash} />}

        {data.content.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface border border-border text-text-muted">
              <Brain size={26} />
            </span>
            <p className="text-text-muted font-medium">This brain is empty</p>
            <p className="text-text-faint text-sm mt-1">Nothing shared yet.</p>
          </div>
        ) : (
          <CardGrid items={data.content} readOnly />
        )}
      </main>
    </div>
  );
};
