import React, { useState } from "react";


interface ChatMessage {
    role: "user" | "assistant";
    content: string;
    sources?: { title?: string; link?: string; type?: string }[];
}

interface Props { hash: string }

export const SharedBrainChat: React.FC<Props> = ({
    hash
}) => {
    const [message, setMessage] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(false);
    const [input, setInput] = useState("");
    const BASE = import.meta.env.VITE_API_URL as string;

    const send = async () => {
        const q = input.trim();
        if (!q || loading) return;
        setLoading(true);
        setMessage((m) => [...m, { role: "user", content: q }]);
        setInput("");
        try {
            const res = await fetch(`${BASE}/brain/${hash}/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: q }),

            });
            const data = await res.json();
            if (res.ok) setMessage((m) => [...m, { role: "assistant", content: data.answer, sources: data.sources }]);
            else setMessage((m) => [...m, { role: "assistant", content: data.message || "Something went wrong" }]);

        } catch (error) {
            setMessage((m) => [...m, { role: "assistant", content: "Network error" }]);
        } finally {
            setLoading(false);
        }
    };
    return (
        <div className="border border-border rounded-2xl bg-surface p-4 my-4">
            <p className="text-sm font-semibold text-text mb-2">Ask this brain — powered by Nuro</p>
            <div className="space-y-2 max-h-56 overflow-auto mb-3">
                {message.map((m, i) => (
                    <div key={i} className="space-y-1">
                        <p className={`text-sm whitespace-pre-wrap ${m.role === "user" ? "text-accent font-medium" : "text-text"}`}>{m.content}</p>
                        {m.sources && m.sources.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span className="text-[11px] text-text-faint">Sources:</span>
                                {m.sources.map((src, idx) => (
                                    <span key={idx} className="text-[11px] bg-bg border border-border px-2 py-0.5 rounded-md text-text-muted truncate max-w-[200px]" title={src.title || src.link}>
                                        {src.title || src.link || `Source ${idx + 1}`}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
            <div className="flex gap-2">
                <input className="input-field flex-1" value={input} onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Ask about the content here…" />
                <button className="btn-primary shrink-0" onClick={send} disabled={loading}>{loading ? "…" : "Ask"}</button>
            </div>
        </div>
    );

}