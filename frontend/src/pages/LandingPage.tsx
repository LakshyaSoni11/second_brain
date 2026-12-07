import React from "react";
import { Link } from "react-router-dom";
import {
  Brain,
  Moon,
  Sun,
  Plus,
  Search,
  Sparkles,
  Share2,
  MessageCircle,
  Network,
  Check,
} from "lucide-react";
import { useThemeStore } from "../store/themeStore";
import { ContentCard } from "../components/cards/ContentCard";
import type { Content } from "../types";

const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

const previewItems: Content[] = [
  {
    _id: "p1",
    userId: "demo",
    type: "video",
    title: "Building a knowledge system that compounds",
    link: "https://www.youtube.com/watch?v=demo",
    tags: ["pkm", "systems"],
    isFavorite: true,
    siteName: "YouTube",
    createdAt: daysAgo(1),
  },
  {
    _id: "p2",
    userId: "demo",
    type: "note",
    title: "Zettelkasten: atomic notes",
    description: "One idea per note, linked by meaning rather than by folder.",
    summary: "Atomic notes beat folders: retrieval works on links, not on where you filed something.",
    tags: ["notes"],
    isFavorite: false,
    createdAt: daysAgo(3),
  },
  {
    _id: "p3",
    userId: "demo",
    type: "link",
    title: "Designing for a 10-year note archive",
    link: "https://example.com/archives",
    tags: ["design"],
    isFavorite: false,
    siteName: "example.com",
    createdAt: daysAgo(5),
  },
];

const steps = [
  {
    n: "01",
    title: "Capture",
    body: "Clip from your browser or phone, or paste a link. Tweets, videos, docs and notes all land in one place.",
  },
  {
    n: "02",
    title: "Organize",
    body: "Nuro writes the summary and picks the tags. Collections and favorites keep what matters within reach.",
  },
  {
    n: "03",
    title: "Ask",
    body: "Question your brain in plain language and get an answer built from what you actually saved.",
  },
];

export const LandingPage: React.FC = () => {
  const { theme, toggle } = useThemeStore();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-bg">
      <header className="sticky top-0 z-40 border-b border-border bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent">
              <Brain className="h-4 w-4 text-accent-text" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">Second Brain</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="icon-btn h-9 w-9"
              aria-label="Toggle theme"
              title="Toggle theme"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Link
              to="/signin"
              className="hidden rounded-xl px-4 py-2 text-sm font-medium text-text-muted transition-colors hover:text-text sm:inline-flex"
            >
              Sign in
            </Link>
            <Link to="/signup" className="btn-primary px-4 py-2 text-sm">
              Start free
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-5 pb-20 pt-14 sm:px-6 sm:pt-20 lg:pb-28 lg:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6 xl:col-span-5">
              <h1
                className="animate-fade-up text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl"
              >
                Save it once.
                <br />
                Find it forever.
              </h1>
              <p
                className="mt-6 max-w-xl text-lg leading-relaxed text-text-muted animate-fade-up"
                style={{ animationDelay: "80ms" }}
              >
                Second Brain captures your links, videos, docs and notes, then tags, summarizes and
                answers questions about them.
              </p>
              <div
                className="mt-8 flex flex-wrap gap-3 animate-fade-up"
                style={{ animationDelay: "160ms" }}
              >
                <Link to="/signup" className="btn-primary px-6 py-3 text-sm">
                  Start free
                </Link>
                <Link
                  to="/signin"
                  className="inline-flex items-center rounded-xl border border-border bg-surface px-6 py-3 text-sm font-medium transition-all hover:border-border-strong"
                >
                  Sign in
                </Link>
              </div>
            </div>

            <div
              className="relative lg:col-span-6 xl:col-span-7 animate-fade-up"
              style={{ animationDelay: "240ms" }}
            >
              <div className="overflow-hidden rounded-2xl border border-border bg-bg shadow-lift">
                <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-accent">
                    <Brain className="h-3.5 w-3.5 text-accent-text" />
                  </span>
                  <span className="flex flex-1 items-center gap-2 rounded-xl border border-border bg-bg px-3 py-1.5 text-xs text-text-faint">
                    <Search size={13} />
                    Search your brain
                  </span>
                  <span className="hidden items-center gap-1.5 rounded-xl bg-accent px-2.5 py-1.5 text-[11px] font-medium text-accent-text sm:flex">
                    <Plus size={12} />
                    Add
                  </span>
                </div>
                <div className="space-y-3 p-3 sm:p-4">
                  <ContentCard readOnly item={previewItems[0]} />
                  <ContentCard readOnly item={previewItems[1]} />
                  <div className="hidden sm:block">
                    <ContentCard readOnly item={previewItems[2]} />
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-4 left-4 hidden items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium shadow-card sm:flex">
                <Sparkles size={13} className="text-accent" />
                Nuro summarized 3 items
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-surface">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-6 sm:py-20">
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              From a stray link to a lasting memory.
            </h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {steps.map((s) => (
                <li key={s.n} className="border-t border-border pt-5">
                  <span className="font-mono text-xs font-medium text-accent">{s.n}</span>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-text-muted">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-6 sm:py-20">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">The busywork, handled.</h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-text-muted">
            Summaries, tags, search and sharing happen without you ever opening a folder.
          </p>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-accent p-6 text-accent-text md:col-span-2">
              <MessageCircle size={20} />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">Ask Nuro anything</h3>
              <p className="mt-1.5 text-sm leading-relaxed opacity-90">
                Your agent reads what you saved and answers with the source attached.
              </p>
              <div className="mt-5 space-y-3 rounded-xl bg-accent-text/10 p-4 text-sm">
                <p className="font-medium">What did I save about spaced repetition?</p>
                <p>
                  Three notes and one video. Your March note on the Leitner system is the closest match.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-6 shadow-card">
              <Share2 size={20} className="text-text-muted" />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">Share a read-only brain</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
                One link, optionally password protected.
              </p>
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-border bg-bg px-3 py-2.5">
                <span className="flex-1 truncate font-mono text-xs text-text-muted">
                  secondbrain.app/b/design-notes
                </span>
                <Check size={14} className="shrink-0 text-accent" />
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-6 shadow-card">
              <Search size={20} className="text-text-muted" />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">Find it in one search</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
                Across titles, notes, tags and summaries.
              </p>
              <div className="mt-5">
                <input
                  readOnly
                  value="zettelkasten"
                  aria-label="Example search"
                  className="input-field py-2.5 text-xs"
                />
                <p className="mt-2.5 font-mono text-[11px] text-text-faint">
                  12 items · 3 notes · 1 graph cluster
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-text p-6 text-bg md:col-span-2">
              <Network size={20} />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">See how it connects</h3>
              <p className="mt-1.5 text-sm leading-relaxed opacity-70">
                A live graph of every note, link and tag in your collection.
              </p>
              <ul className="mt-5 space-y-2.5 font-mono text-xs">
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  zettelkasten · 12 notes
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  spaced-repetition · 7 items
                </li>
                <li className="flex items-center gap-2.5 opacity-60">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  deep-work · 5 items
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-accent text-accent-text">
          <div className="mx-auto max-w-3xl px-5 py-16 text-center sm:px-6 sm:py-20">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Start your second brain today.
            </h2>
            <p className="mt-3 text-sm opacity-90">
              Free to start. No credit card required. Your data stays yours.
            </p>
            <Link
              to="/signup"
              className="mt-8 inline-flex items-center justify-center rounded-xl bg-accent-text px-7 py-3.5 text-sm font-semibold text-accent transition-all hover:opacity-90 active:scale-[0.98]"
            >
              Start free
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-text-muted">
            <Brain size={14} />
            <span>Second Brain</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/signin" className="text-text-muted transition-colors hover:text-text">
              Sign in
            </Link>
            <Link to="/signup" className="text-text-muted transition-colors hover:text-text">
              Start free
            </Link>
          </div>
          <p className="text-text-faint">
            © {new Date().getFullYear()} Second Brain
          </p>
        </div>
      </footer>
    </div>
  );
};
