"use client";

type VoiceButtonProps = {
  isListening: boolean;
  isSupported: boolean;
  onToggle: () => void;
};

export function VoiceButton({ isListening, isSupported, onToggle }: VoiceButtonProps) {
  return (
    <button
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
      className={[
        "rounded-full border px-[14px] py-[6px] text-[length:var(--text-sm)] transition-all duration-200",
        isListening
          ? "animate-pulse-ring border-accent bg-accent-dim text-accent"
          : "border-border-default bg-transparent text-text-secondary hover:text-text-primary",
        !isSupported ? "cursor-not-allowed opacity-30" : ""
      ].join(" ")}
      disabled={!isSupported}
      onClick={onToggle}
      title={isSupported ? undefined : "Voice not supported in this browser"}
      type="button"
    >
      {isListening ? "Listening" : "Voice"}
    </button>
  );
}
