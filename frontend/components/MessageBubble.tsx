import { type Message } from "@/types";
import { cn } from "@/lib/utils";

type MessageBubbleProps = {
  index: number;
  isGrouped: boolean;
  message: Message;
};

export function MessageBubble({ index, isGrouped, message }: MessageBubbleProps) {
  return (
    <div
      className={cn(
        "animate-fade-up",
        message.role === "user" ? "justify-end" : "justify-start"
      )}
      style={{ animationDelay: `${index * 50}ms` }}
    >
      {message.role === "ai" ? (
        <div className={cn("max-w-full", isGrouped && "pt-1")}>
          <p className="mb-1.5 text-[length:var(--text-xs)] text-text-tertiary">Prompfi</p>
          <p
            className={cn(
              "max-w-full text-[length:var(--text-base)] leading-[var(--leading-normal)] text-text-primary",
              message.streaming && "cursor-blink"
            )}
          >
            {message.content || "\u00A0"}
          </p>
        </div>
      ) : (
        <div className="ml-auto max-w-[80%] rounded-lg border border-border-subtle bg-bg-elevated px-4 py-3 text-[length:var(--text-base)] leading-[var(--leading-normal)] text-text-primary">
          {message.content}
        </div>
      )}
    </div>
  );
}
