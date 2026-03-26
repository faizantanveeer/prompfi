"use client";

import { useState } from "react";

type PromptOutputProps = {
  onRefineFurther: () => void;
  prompt: string;
  onStartOver: () => void;
};

export function PromptOutput({
  onRefineFurther,
  onStartOver,
  prompt
}: PromptOutputProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="mt-8 animate-fade-up rounded-lg border border-border-default bg-bg-surface p-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-[length:var(--text-xs)] uppercase tracking-[0.08em] text-text-tertiary">
          Your improved prompt
        </p>
        <button
          className="text-[length:var(--text-sm)] text-text-secondary transition-colors hover:text-text-primary"
          onClick={() => void handleCopy()}
          type="button"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mt-4 whitespace-pre-wrap font-mono text-[length:var(--text-sm)] leading-[1.7] text-text-primary">
        {prompt}
      </pre>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          className="text-[length:var(--text-sm)] text-text-secondary transition-colors hover:text-text-primary"
          onClick={onStartOver}
          type="button"
        >
          Start over
        </button>
        <button
          className="text-[length:var(--text-sm)] text-text-secondary transition-colors hover:text-text-primary"
          onClick={onRefineFurther}
          type="button"
        >
          Refine further
        </button>
      </div>
    </section>
  );
}
