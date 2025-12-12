import { useRef, useCallback } from "react";

interface UseExternalModelProps {
  baseUrl: string;
  onTranscript?: (text: string) => void;
  onResponse?: (text: string) => void;
  onThinkingChange?: (thinking: boolean) => void;
  onPlaybackStart?: () => void;
  onPlaybackDone?: () => void;
  onError?: (error: Error) => void;
  ttsLang?: string;
}

export const useExternalModel = ({
  baseUrl,
  onTranscript,
  onResponse,
  onThinkingChange,
  onPlaybackStart,
  onPlaybackDone,
  onError,
  ttsLang = "en-US",
}: UseExternalModelProps) => {
  const recognitionRef = useRef<SpeechRecognition | null>(null as any);
  const lastTranscriptRef = useRef<string>("");

  const speak = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window)) {
        if (onPlaybackDone) onPlaybackDone();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = ttsLang;
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      utterance.onstart = () => {
        if (onPlaybackStart) onPlaybackStart();
      };
      utterance.onend = () => {
        if (onPlaybackDone) onPlaybackDone();
      };
      utterance.onerror = () => {
        if (onPlaybackDone) onPlaybackDone();
      };
      window.speechSynthesis.speak(utterance);
    },
    [onPlaybackDone, onPlaybackStart, ttsLang]
  );

  const sendTextMessage = useCallback(
    async (message: string) => {
      try {
        if (onThinkingChange) onThinkingChange(true);
        const res = await fetch(baseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: message }),
        });
        let replyText = "";
        try {
          const data = await res.json();
          replyText =
            data?.reply ??
            data?.response ??
            data?.text ??
            data?.message ??
            (typeof data === "string" ? data : "");
        } catch {
          const raw = await res.text();
          replyText = raw || "";
        }
        if (!replyText) replyText = "Sorry, I could not generate a response.";
        if (onThinkingChange) onThinkingChange(false);
        if (onResponse) onResponse(replyText);
        speak(replyText);
      } catch (e) {
        if (onThinkingChange) onThinkingChange(false);
        if (onError) onError(e as Error);
      }
    },
    [baseUrl, onError, onResponse, onThinkingChange, speak]
  );

  const start = useCallback(() => {
    const SR: any =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SR) {
      if (onError)
        onError(new Error("SpeechRecognition not supported by this browser"));
      return;
    }
    const recognition: SpeechRecognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = ttsLang;
    lastTranscriptRef.current = "";
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join("");
      lastTranscriptRef.current = transcript;
      if (onTranscript) onTranscript(transcript);
    };
    recognition.onend = () => {
      const finalText = lastTranscriptRef.current.trim();
      if (finalText) {
        sendTextMessage(finalText);
      }
    };
    recognition.onerror = () => {
      if (onError) onError(new Error("Speech recognition error"));
    };
    recognitionRef.current = recognition;
    recognition.start();
  }, [onError, onTranscript, sendTextMessage, ttsLang]);

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, []);

  return {
    start,
    stop,
    sendTextMessage,
  };
};
