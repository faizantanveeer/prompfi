"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { createSession } from "@/lib/api";
import { SessionWebSocket } from "@/lib/websocket";
import { usePromptStore } from "@/hooks/usePromptStore";
import { toast } from "@/hooks/use-toast";
import { type AppStatus, type BackendStatus, type SocketFrame } from "@/types";

type ConnectionState = "idle" | "connecting" | "open" | "closed";

function mapBackendStatus(status: BackendStatus): AppStatus {
  if (status === "done") {
    return "done";
  }
  if (status === "finalizing") {
    return "finalizing";
  }
  return "questioning";
}

export function useSession() {
  const actions = usePromptStore((state) => state.actions);
  const socketRef = useRef<SessionWebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const finalPromptBufferRef = useRef("");
  const manualCloseRef = useRef(false);
  const [connectionState, setConnectionState] = useState<ConnectionState>("idle");

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const closeSocket = useCallback(() => {
    clearReconnectTimer();
    manualCloseRef.current = true;
    socketRef.current?.close();
    socketRef.current = null;
    setConnectionState("idle");
  }, [clearReconnectTimer]);

  const handleFrame = useCallback(
    (frame: SocketFrame) => {
      if (frame.type === "status") {
        actions.setStatus(mapBackendStatus(frame.content as BackendStatus));
        return;
      }

      if (frame.type === "error") {
        toast({
          title: "Session error",
          description: frame.content,
          variant: "destructive"
        });
        return;
      }

      if (frame.type === "question") {
        const messages = usePromptStore.getState().messages;
        const lastMessage = messages[messages.length - 1];

        if (!frame.done && lastMessage?.streaming !== true) {
          actions.addMessage({
            id: crypto.randomUUID(),
            role: "ai",
            content: "",
            kind: "question",
            streaming: true
          });
        }

        if (frame.done) {
          if (frame.content && lastMessage?.streaming !== true) {
            actions.addMessage({
              id: crypto.randomUUID(),
              role: "ai",
              content: frame.content,
              kind: "question",
              streaming: false
            });
          } else {
            actions.finishLastMessage();
          }
          actions.setStatus("questioning");
          return;
        }

        actions.setStatus("streaming");
        actions.appendToLastMessage(frame.content);
        return;
      }

      if (!frame.done) {
        finalPromptBufferRef.current += frame.content;
        actions.setFinalPrompt(finalPromptBufferRef.current);
        actions.setStatus("finalizing");
        return;
      }

      if (frame.content) {
        finalPromptBufferRef.current = frame.content;
        actions.setFinalPrompt(frame.content);
      }
      actions.setStatus("done");
    },
    [actions]
  );

  const connect = useCallback(
    (sessionId: string) => {
      clearReconnectTimer();
      manualCloseRef.current = false;
      setConnectionState("connecting");

      const websocket = new SessionWebSocket(sessionId, {
        onOpen: () => {
          reconnectAttemptsRef.current = 0;
          setConnectionState("open");
        },
        onMessage: handleFrame,
        onClose: () => {
          if (manualCloseRef.current) {
            manualCloseRef.current = false;
            return;
          }
          setConnectionState("closed");
          if (usePromptStore.getState().status === "done") {
            return;
          }
          if (reconnectAttemptsRef.current >= 3) {
            toast({
              title: "Connection lost",
              description: "Prompfi could not reconnect to the live session.",
              variant: "destructive"
            });
            return;
          }

          const delay = 500 * 2 ** reconnectAttemptsRef.current;
          reconnectAttemptsRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(() => connect(sessionId), delay);
        },
        onError: (error) =>
          toast({
            title: "Streaming issue",
            description: error.message,
            variant: "destructive"
          })
      });

      socketRef.current = websocket;
      websocket.connect();
    },
    [clearReconnectTimer, handleFrame]
  );

  const startSession = useCallback(
    async (initialPrompt: string) => {
      const prompt = initialPrompt.trim();
      if (!prompt) {
        return;
      }

      closeSocket();
      finalPromptBufferRef.current = "";
      actions.reset();

      const response = await createSession(prompt);
      actions.setSessionId(response.session_id);
      actions.setStatus("streaming");
      actions.addMessage({
        id: crypto.randomUUID(),
        role: "user",
        content: prompt,
        kind: "prompt"
      });
      connect(response.session_id);
    },
    [actions, closeSocket, connect]
  );

  const sendAnswer = useCallback(
    async (content: string) => {
      const answer = content.trim();
      if (!answer) {
        return;
      }

      actions.addMessage({
        id: crypto.randomUUID(),
        role: "user",
        content: answer,
        kind: "answer"
      });
      actions.setStatus("streaming");
      try {
        socketRef.current?.send({ type: "answer", content: answer });
      } catch (error) {
        toast({
          title: "Message not sent",
          description: error instanceof Error ? error.message : "Reconnect and try again.",
          variant: "destructive"
        });
      }
    },
    [actions]
  );

  const finalizeSession = useCallback(async () => {
    finalPromptBufferRef.current = "";
    actions.setFinalPrompt(null);
    actions.setStatus("finalizing");
    try {
      socketRef.current?.send({ type: "finalize", content: "" });
    } catch (error) {
      toast({
        title: "Unable to finalize",
        description: error instanceof Error ? error.message : "Reconnect and try again.",
        variant: "destructive"
      });
    }
  }, [actions]);

  const resetSession = useCallback(() => {
    closeSocket();
    finalPromptBufferRef.current = "";
    reconnectAttemptsRef.current = 0;
    actions.reset();
  }, [actions, closeSocket]);

  useEffect(() => () => closeSocket(), [closeSocket]);

  return {
    connectionState,
    startSession,
    sendAnswer,
    finalizeSession,
    resetSession
  };
}
