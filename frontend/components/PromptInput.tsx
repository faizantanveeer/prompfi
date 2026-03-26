"use client";

import { useLayoutEffect, useRef } from "react";

import { VoiceButton } from "@/components/VoiceButton";

type PromptInputProps = {
  activeSession?: boolean;
  canFinalize: boolean;
  disabled: boolean;
  isListening: boolean;
  isSupported: boolean;
  onChange: (value: string) => void;
  onFinalize?: () => void;
  onSubmit: () => void;
  onVoiceToggle: () => void;
  transcript: string;
  value: string;
};

const MIN_HEIGHT = 52;
const MAX_HEIGHT = 200;

export function PromptInput({
  activeSession = false,
  canFinalize,
  disabled,
  isListening,
  isSupported,
  onChange,
  onFinalize,
  onSubmit,
  onVoiceToggle,
  transcript,
  value
}: PromptInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const element = textareaRef.current;
    if (!element) {
      return;
    }
    element.style.height = `${MIN_HEIGHT}px`;
    element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
    element.style.overflowY = element.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, [value]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      onSubmit();
    }
  }

  return (
    <div className="w-full">
      <div className="px-0 sm:px-6">
        <div className="prompt-input-shell rounded-xl border border-border-default bg-bg-elevated px-5 py-4 max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0">
          <textarea
            ref={textareaRef}
            aria-label="Prompt input"
            className="min-h-[52px] w-full bg-transparent text-[length:var(--text-base)] leading-[var(--leading-normal)] text-text-primary outline-none placeholder:text-text-tertiary"
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you need..."
            rows={1}
            value={value}
          />
          <div className="mt-3 flex items-center justify-between gap-4">
            <VoiceButton
              isListening={isListening}
              isSupported={isSupported}
              onToggle={onVoiceToggle}
            />
            <div className="flex items-center gap-3">
              {activeSession && canFinalize ? (
                <button
                  className="text-[length:var(--text-sm)] text-text-secondary transition-colors hover:text-text-primary"
                  onClick={onFinalize}
                  type="button"
                >
                  Improve now
                </button>
              ) : null}
              <span className="hidden text-[length:var(--text-xs)] text-text-tertiary sm:inline">
                Ctrl/⌘ + Enter
              </span>
              <button
                className="send-button rounded-full bg-accent px-5 py-2 text-[length:var(--text-sm)] font-medium text-text-inverse disabled:cursor-not-allowed disabled:opacity-40"
                disabled={disabled || value.trim().length === 0}
                onClick={onSubmit}
                type="button"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
      {isListening && transcript ? (
        <p className="animate-fade-up px-5 pt-3 text-[length:var(--text-sm)] italic text-text-secondary sm:px-6">
          {transcript}
        </p>
      ) : null}
    </div>
  );
}
