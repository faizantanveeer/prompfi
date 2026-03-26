"use client";

import { dismiss, type ToastRecord } from "@/hooks/use-toast";

export function Toast({ toast }: { toast: ToastRecord }) {
  return (
    <div className="animate-fade-up rounded-lg border border-border-default bg-bg-overlay px-4 py-3 shadow-[var(--shadow-lg)]">
      <div className="flex-1">
        <p
          className={
            toast.variant === "destructive"
              ? "text-[length:var(--text-sm)] font-medium text-[var(--error)]"
              : "text-[length:var(--text-sm)] font-medium text-text-primary"
          }
        >
          {toast.title}
        </p>
        {toast.description ? (
          <p className="mt-1 text-[length:var(--text-sm)] leading-[var(--leading-normal)] text-text-secondary">
            {toast.description}
          </p>
        ) : null}
      </div>
      <button
        className="mt-3 text-[length:var(--text-xs)] uppercase tracking-[0.08em] text-text-tertiary transition-colors hover:text-text-primary"
        onClick={() => dismiss(toast.id)}
        type="button"
      >
        Dismiss
      </button>
    </div>
  );
}
