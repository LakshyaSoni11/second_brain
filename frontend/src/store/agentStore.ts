import { create } from "zustand";
import type { AgentMessage } from "../types/agent";

interface AgentState {
  open: boolean;
  setOpen: (open: boolean) => void;
  messages: AgentMessage[];
  setMessages: (updater: (prev: AgentMessage[]) => AgentMessage[]) => void;
  resetMessages: () => void;
}

export const useAgentStore = create<AgentState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  messages: [],
  setMessages: (updater) => set((s) => ({ messages: updater(s.messages) })),
  resetMessages: () => set({ messages: [] }),
}));