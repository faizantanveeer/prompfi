"use client";

import { useEffect, useRef, useState } from "react";

import { Header } from "@/components/Header";
import { PromptInput } from "@/components/PromptInput";
import { SessionPanel } from "@/components/SessionPanel";
import { usePromptStore } from "@/hooks/usePromptStore";
import { useSession } from "@/hooks/useSession";
import { toast } from "@/hooks/use-toast";
import { useVoice } from "@/hooks/useVoice";

const MIN_INITIAL_PROMPT_LENGTH = 3;

export default function HomePage() {
  const { finalPrompt, messages, sessionId, status } = usePromptStore();
  const [draft, setDraft] = useState("");
  const lastSpokenMessageRef = useRef<string | null>(null);
  const { finalizeSession, resetSession, sendAnswer, startSession } = useSession();
  const hasSession = Boolean(sessionId || messages.length || finalPrompt);
  const canContinueSession = Boolean(sessionId) && status !== "done";
  const isBusy = status === "streaming" || status === "finalizing";
  const {
    cancelSpeech,
    clearTranscript,
    isListening,
    isSupported,
    speak,
    startListening,
    stopListening,
    transcript
  } = useVoice({
    onCommandDetected: () => {
      void handleFinalize();
    }
  });

  useEffect(() => {
    if (transcript) {
      setDraft(transcript);
    }
  }, [transcript]);

  useEffect(() => {
    const lastQuestion = [...messages]
      .reverse()
      .find((message) => message.role === "ai" && message.kind === "question" && !message.streaming);
    if (!lastQuestion || lastQuestion.id === lastSpokenMessageRef.current) {
      return;
    }
    lastSpokenMessageRef.current = lastQuestion.id;
    void speak(lastQuestion.content);
  }, [messages, speak]);

  async function handleSubmit() {
    const nextDraft = draft.trim();
    if (!nextDraft || isBusy) {
      return;
    }

    if (!canContinueSession && nextDraft.length < MIN_INITIAL_PROMPT_LENGTH) {
      toast({
        title: "Add a little more context",
        description: "Start with at least a few words so Prompfi has something to refine.",
        variant: "destructive"
      });
      return;
    }

    try {
      if (canContinueSession) {
        await sendAnswer(nextDraft);
      } else {
        await startSession(nextDraft);
      }
      setDraft("");
      clearTranscript();
    } catch (error) {
      toast({
        title: "Unable to continue",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive"
      });
    }
  }

  async function handleFinalize() {
    if (!sessionId || status === "done") {
      return;
    }
    stopListening();
    clearTranscript();
    cancelSpeech();
    await finalizeSession();
  }

  function handleNewSession() {
    stopListening();
    clearTranscript();
    cancelSpeech();
    lastSpokenMessageRef.current = null;
    setDraft("");
    resetSession();
  }

  function handleRefineFurther() {
    const nextDraft = finalPrompt ?? "";
    handleNewSession();
    setDraft(nextDraft);
  }

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      <Header onNewSession={handleNewSession} />
      <main className="pt-14">
        {hasSession ? (
          <div className="mx-auto flex min-h-[calc(100vh-56px)] w-full max-w-[660px] flex-col">
            <SessionPanel
              finalPrompt={finalPrompt}
              messages={messages}
              onRefineFurther={handleRefineFurther}
              onStartOver={handleNewSession}
              status={status}
            />
            <div className="fixed bottom-0 left-0 right-0 z-40 sm:sticky sm:bottom-6 sm:z-10 lg:bottom-8">
              <div className="mx-auto w-full max-w-[660px]">
                <PromptInput
                  activeSession
                  canFinalize={Boolean(sessionId) && status !== "done"}
                  disabled={isBusy}
                  isListening={isListening}
                  isSupported={isSupported}
                  onChange={setDraft}
                  onFinalize={() => void handleFinalize()}
                  onSubmit={() => void handleSubmit()}
                  onVoiceToggle={isListening ? stopListening : startListening}
                  transcript={transcript}
                  value={draft}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex min-h-[calc(100vh-56px)] max-w-[660px] flex-col items-center justify-center px-6 pb-44 text-center sm:px-6 sm:pb-24">
            <h1
              className="animate-fade-up font-display text-[clamp(1.75rem,8vw,2.5rem)] leading-[var(--leading-tight)] tracking-[var(--tracking-tight)] text-text-primary sm:text-[clamp(2rem,5vw,3.5rem)]"
            >
              From vague to vivid.
            </h1>
            <p
              className="mt-3 max-w-[420px] animate-fade-up text-[length:var(--text-base)] leading-[var(--leading-normal)] text-text-secondary"
              style={{ animationDelay: "100ms" }}
            >
              Describe what you want - Prompfi will ask the right questions and craft a
              precise prompt for you.
            </p>
            <div
              className="fixed bottom-0 left-0 right-0 z-40 w-full animate-fade-up sm:static sm:mt-10"
              style={{ animationDelay: "200ms" }}
            >
              <div className="mx-auto w-full max-w-[660px]">
                <PromptInput
                  canFinalize={false}
                  disabled={false}
                  isListening={isListening}
                  isSupported={isSupported}
                  onChange={setDraft}
                  onSubmit={() => void handleSubmit()}
                  onVoiceToggle={isListening ? stopListening : startListening}
                  transcript={transcript}
                  value={draft}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
