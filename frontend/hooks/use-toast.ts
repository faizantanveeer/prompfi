"use client";

import { useEffect, useState } from "react";

export type ToastVariant = "default" | "destructive";

export type ToastRecord = {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
};

type ToastInput = Omit<ToastRecord, "id">;

let toastCount = 0;
let toastState: ToastRecord[] = [];
const listeners = new Set<(toasts: ToastRecord[]) => void>();

function notify() {
  listeners.forEach((listener) => listener(toastState));
}

export function toast(input: ToastInput) {
  const id = `${++toastCount}`;
  toastState = [...toastState, { id, ...input }];
  notify();

  window.setTimeout(() => dismiss(id), 4000);
  return { id, dismiss: () => dismiss(id) };
}

export function dismiss(id: string) {
  toastState = toastState.filter((item) => item.id !== id);
  notify();
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastRecord[]>(toastState);

  useEffect(() => {
    listeners.add(setToasts);
    return () => {
      listeners.delete(setToasts);
    };
  }, []);

  return { toasts, toast, dismiss };
}
