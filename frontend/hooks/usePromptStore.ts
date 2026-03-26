"use client";

import { create } from "zustand";

import { type AppStatus, type Message } from "@/types";

interface PromptStoreActions {
  setSessionId: (id: string | null) => void;
  addMessage: (message: Message) => void;
  appendToLastMessage: (chunk: string) => void;
  finishLastMessage: () => void;
  setFinalPrompt: (prompt: string | null) => void;
  setStatus: (status: AppStatus) => void;
  reset: () => void;
}

interface PromptStore {
  sessionId: string | null;
  status: AppStatus;
  messages: Message[];
  finalPrompt: string | null;
  actions: PromptStoreActions;
}

const initialState = {
  sessionId: null,
  status: "idle" as AppStatus,
  messages: [] as Message[],
  finalPrompt: null
};

export const usePromptStore = create<PromptStore>((set) => ({
  ...initialState,
  actions: {
    setSessionId: (id) => set({ sessionId: id }),
    addMessage: (message) =>
      set((state) => ({ messages: [...state.messages, message] })),
    appendToLastMessage: (chunk) =>
      set((state) => {
        if (state.messages.length === 0) {
          return state;
        }
        const messages = [...state.messages];
        const lastMessage = messages[messages.length - 1];
        messages[messages.length - 1] = {
          ...lastMessage,
          content: `${lastMessage.content}${chunk}`
        };
        return { messages };
      }),
    finishLastMessage: () =>
      set((state) => {
        if (state.messages.length === 0) {
          return state;
        }
        const messages = [...state.messages];
        const lastMessage = messages[messages.length - 1];
        messages[messages.length - 1] = {
          ...lastMessage,
          streaming: false
        };
        return { messages };
      }),
    setFinalPrompt: (prompt) => set({ finalPrompt: prompt }),
    setStatus: (status) => set({ status }),
    reset: () => set(initialState)
  }
}));
