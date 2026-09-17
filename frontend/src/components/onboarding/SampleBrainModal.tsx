import React, { useState } from "react";
import { Sparkles, X, Loader2, Check } from "lucide-react";
import { Modal } from "../ui/Modal";
import { onboardingAPI } from "../../api/axios";

interface SampleBrainModalProps {
  onClose: () => void;
  onLoaded: () => void;
}

const items = [
  { type: "🔗", label: "Link — a reading-habit article" },
  { type: "🎬", label: "Video — on saving vs. understanding" },
  { type: "📄", label: "Doc — the Second Brain essay" },
  { type: "📝", label: "Note — your first workflow idea" },
  { type: "🏷️", label: "Tag — pkm, used across items" },
  { type: "🐦", label: 'Tweet — "Momentum > motivation"' },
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
        <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm break-words">
          {error}
        </div>
      )}

      <div className="mb-5 flex items-start gap-3 p-4 rounded-2xl bg-bg border border-border">
        <Sparkles size={18} className="text-text-muted mt-0.5 shrink-0" />
        <p className="text-sm text-text-muted">
          Your brain is empty. Load a sample brain with <span className="text-text font-medium">6 example items</span> so
          you can explore the dashboard, the graph view, and Nuro — then replace them with your own.
        </p>
      </div>

      <ul className="space-y-1.5 mb-5">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2.5 text-sm text-text-muted">
            <span className="w-5 text-center shrink-0">{item.type}</span>
            <span className="truncate">{item.label}</span>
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