"use client";

type HeaderProps = {
  onNewSession: () => void;
};

export function Header({ onNewSession }: HeaderProps) {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border-subtle bg-[var(--bg-header)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[960px] items-center justify-between px-4 sm:px-6">
        <span className="font-display text-[1.25rem] text-text-primary">Prompfi</span>
        <button
          className="text-[length:var(--text-sm)] text-text-secondary transition-colors hover:text-text-primary"
          onClick={onNewSession}
          type="button"
        >
          New Session
        </button>
      </div>
    </header>
  );
}
