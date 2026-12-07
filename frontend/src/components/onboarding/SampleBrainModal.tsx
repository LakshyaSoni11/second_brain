import React, { useState } from "react";
import { Sparkles, X, Loader2, Check, Link2, Youtube, FileText, LineChart, Tag, Twitter } from "lucide-react";
import { Modal } from "../ui/Modal";
import { onboardingAPI } from "../../api/axios";

interface SampleBrainModalProps {
  onClose: () => void;
  onLoaded: () => void;
}

const items = [
  { icon: <Link2 size={13} />, label: "Link", desc: "a reading-habit article" },
  { icon: <Youtube size={13} />, label: "Video", desc: "on saving vs. understanding" },
  { icon: <FileText size={13} />, label: "Doc", desc: "the Second Brain essay" },
  { icon: <LineChart size={13} />, label: "Note", desc: "your first workflow idea" },
  { icon: <Tag size={13} />, label: "Tag", desc: "pkm, used across items" },
  { icon: <Twitter size={13} />, label: "Tweet", desc: '"Momentum over motivation"' },
];

export const SampleBrainModal: React.FC<SampleBrainModalProps> = ({ onClose, onLoaded }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLoad = async () => {
    setError("");
    setLoading(true);
    try {
      await onboardingAPI.loadSample();
      onLoaded();
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        onLoaded(); // items appeared meanwhile — just refresh the dashboard
        return;
      }
      setError((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to load the sample brain");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Start with a sample brain">
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm break-words">
          {error}
        </div>
      )}

      <div className="mb-5 flex items-start gap-3 p-4 rounded-2xl bg-bg border border-border">
        <Sparkles size={18} className="text-text-muted mt-0.5 shrink-0" />
        <p className="text-sm text-text-muted">
          Your brain is empty. Load a sample brain with <span className="text-text font-medium">6 example items</span> so
          you can explore the dashboard, the graph view, and Nuro, then replace them with your own.
        </p>
      </div>

      <ul className="space-y-1.5 mb-5">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2.5 text-sm text-text-muted">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface border border-border text-text-muted">
              {item.icon}
            </span>
            <span className="font-medium text-text shrink-0">{item.label}</span>
            <span className="truncate">{item.desc}</span>
          </li>
        ))}
      </ul>

      <p className="text-xs text-text-faint mb-5">
        Only available while your brain is empty. Loading is one-way: you can delete samples later from the dashboard.
      </p>

      <div className="flex gap-3">
        <button type="button" onClick={handleLoad} disabled={loading} className="flex-1 btn-primary py-2.5">
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          {loading ? "Loading…" : "Load sample brain"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl bg-surface border border-border text-text-muted hover:bg-surface-hover transition-all"
        >
          <X size={15} /> Skip
        </button>
      </div>
    </Modal>
  );
};