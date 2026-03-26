"use client";

import { useEffect, useRef } from "react";

import { MessageBubble } from "@/components/MessageBubble";
import { PromptOutput } from "@/components/PromptOutput";
import { StatusBar } from "@/components/StatusBar";
import { type AppStatus, type Message } from "@/types";
import { cn } from "@/lib/utils";

type SessionPanelProps = {
  finalPrompt: string | null;
  messages: Message[];
  onRefineFurther: () => void;
  onStartOver: () => void;
  status: AppStatus;
};

export function SessionPanel({
  finalPrompt,
  messages,
  onRefineFurther,
  onStartOver,
  status
}: SessionPanelProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [finalPrompt, messages, status]);

  return (
    <section
      aria-live="polite"
      className="flex-1 overflow-y-auto px-4 pb-44 pt-6 sm:px-6 sm:pb-32"
    >
      <div className="mx-auto flex w-full max-w-[660px] flex-col">
        <StatusBar
          hasFinalPrompt={Boolean(finalPrompt)}
          hasMessages={messages.length > 0}
          status={status}
        />
        <div className="flex flex-col">
          {messages.map((message, index) => {
            const isGrouped = messages[index - 1]?.role === message.role;

            return (
              <div
                key={message.id}
                className={cn(index === 0 ? "mt-0" : isGrouped ? "mt-3" : "mt-6")}
              >
                <MessageBubble index={index} isGrouped={isGrouped} message={message} />
              </div>
            );
          })}
          {finalPrompt ? (
            <PromptOutput
              onRefineFurther={onRefineFurther}
              onStartOver={onStartOver}
              prompt={finalPrompt}
            />
          ) : null}
          <div ref={endRef} />
        </div>
      </div>
    </section>
  );
}
