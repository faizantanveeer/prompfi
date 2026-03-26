"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const FINALIZE_KEYWORDS = ["stop", "done", "finalize", "that's all"];

type UseVoiceOptions = {
  onCommandDetected?: (command: string) => void;
};

type SpeechRecognitionAlternativeLike = {
  transcript?: string;
};

type SpeechRecognitionResultLike = {
  0?: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function useVoice(options: UseVoiceOptions = {}) {
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const onCommandDetectedRef = useRef(options.onCommandDetected);
  const shouldKeepListeningRef = useRef(false);
  const queueRef = useRef<string[]>([]);
  const speechActiveRef = useRef(false);
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSupported, setIsSupported] = useState(true);

  const flushSpeechQueue = useCallback(() => {
    if (speechActiveRef.current || queueRef.current.length === 0) {
      return;
    }

    const text = queueRef.current.shift();
    if (!text || typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    speechActiveRef.current = true;
    setIsSpeaking(true);

    utterance.onend = () => {
      speechActiveRef.current = false;
      setIsSpeaking(false);
      flushSpeechQueue();
    };
    utterance.onerror = () => {
      speechActiveRef.current = false;
      setIsSpeaking(false);
      flushSpeechQueue();
    };

    window.speechSynthesis.speak(utterance);
  }, []);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setIsSupported(false);
      return;
    }

    shouldKeepListeningRef.current = true;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(true);
    }
  }, []);

  const speak = useCallback(
    async (text: string) => {
      if (typeof window === "undefined" || !window.speechSynthesis || !text.trim()) {
        return;
      }
      queueRef.current.push(text);
      flushSpeechQueue();
    },
    [flushSpeechQueue]
  );

  const clearTranscript = useCallback(() => setTranscript(""), []);
  const cancelSpeech = useCallback(() => {
    queueRef.current = [];
    speechActiveRef.current = false;
    setIsSpeaking(false);
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
  }, []);

  useEffect(() => {
    onCommandDetectedRef.current = options.onCommandDetected;
  }, [options.onCommandDetected]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      const nextTranscript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();

      setTranscript(nextTranscript);

      const latestResult = event.results[event.resultIndex];
      const latestText = latestResult?.[0]?.transcript?.trim().toLowerCase() ?? "";
      const matchedCommand = FINALIZE_KEYWORDS.find((keyword) =>
        latestText.includes(keyword)
      );

      if (latestResult?.isFinal && matchedCommand) {
        onCommandDetectedRef.current?.(matchedCommand);
        stopListening();
      }
    };

    recognition.onend = () => {
      if (shouldKeepListeningRef.current) {
        try {
          recognition.start();
        } catch {
          setIsListening(true);
        }
        return;
      }
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    return () => {
      shouldKeepListeningRef.current = false;
      recognition.stop();
      recognitionRef.current = null;
      window.speechSynthesis?.cancel();
    };
  }, [stopListening]);

  return {
    isListening,
    isSpeaking,
    isSupported,
    transcript,
    startListening,
    stopListening,
    speak,
    clearTranscript,
    cancelSpeech
  };
}
