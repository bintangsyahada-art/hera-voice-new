import { useState, useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

export interface VoiceBotState {
  isListening: boolean;
  isSpeaking: boolean;
  isIdle: boolean;
  isThinking: boolean;
  transcript: string;
  response: string;
}

export const useVoiceBot = () => {
  const { toast } = useToast();
  const [state, setState] = useState<VoiceBotState>({
    isListening: false,
    isSpeaking: false,
    isIdle: true,
    isThinking: false,
    transcript: "",
    response: "",
  });

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  const updateState = useCallback((updates: Partial<VoiceBotState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  }, []);

  const startListening = useCallback(() => {
    if (
      !("webkitSpeechRecognition" in window) &&
      !("SpeechRecognition" in window)
    ) {
      toast({
        title: "Speech Recognition Not Supported",
        description: "Your browser doesn't support speech recognition.",
        variant: "destructive",
      });
      return;
    }
    const SpeechRecognitionClass =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognitionClass();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onstart = () => {
      updateState({ isListening: true, isIdle: false, transcript: "" });
    };
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((r: any) => r[0].transcript)
        .join("");
      updateState({ transcript });
    };
    recognition.onend = () => {
      updateState({ isListening: false, isThinking: true });
      const run = async () => {
        await new Promise((res) => setTimeout(res, 5000));
        if (state.transcript) {
          generateResponse(state.transcript);
        } else {
          updateState({ isIdle: true, isThinking: false });
        }
      };
      run();
    };
    recognition.onerror = () => {
      updateState({ isListening: false, isIdle: true, isThinking: false });
      toast({
        title: "Recognition Error",
        description:
          "There was an issue with speech recognition. Please try again.",
        variant: "destructive",
      });
    };
    recognitionRef.current = recognition;
    recognition.start();
  }, [state.transcript, toast, updateState]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  }, []);

  const generateResponse = useCallback(
    async (_userInput: string) => {
      const responses = [
        "Got it. What would you like to do next?",
        "Thanks for sharing. How can HERA Voice Bot help further?",
        "Understood. Want to go deeper on that?",
        "I’m here to assist. What’s next?",
        "Good question. Let me think about that.",
        "Appreciate that. What else should we cover?",
      ];
      const randomResponse =
        responses[Math.floor(Math.random() * responses.length)];
      updateState({
        response: randomResponse,
        isThinking: false,
        isSpeaking: true,
      });
      speak(randomResponse);
    },
    [updateState]
  );

  const speak = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window)) {
        toast({
          title: "Speech Synthesis Not Supported",
          description: "Your browser doesn't support text-to-speech.",
          variant: "destructive",
        });
        updateState({ isSpeaking: false, isIdle: true, isThinking: false });
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.volume = 0.9;
      utterance.onstart = () => {
        updateState({ isSpeaking: true, isIdle: false, isThinking: false });
      };
      utterance.onend = () => {
        updateState({ isSpeaking: false, isIdle: true });
      };
      utterance.onerror = () => {
        updateState({ isSpeaking: false, isIdle: true });
      };
      synthRef.current = window.speechSynthesis;
      window.speechSynthesis.speak(utterance);
    },
    [toast, updateState]
  );

  const stopSpeaking = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.cancel();
      updateState({ isSpeaking: false, isIdle: true, isThinking: false });
    }
  }, [updateState]);

  const reset = useCallback(() => {
    stopListening();
    stopSpeaking();
    updateState({
      isListening: false,
      isSpeaking: false,
      isIdle: true,
      isThinking: false,
      transcript: "",
      response: "",
    });
  }, [stopListening, stopSpeaking, updateState]);

  return {
    state,
    startListening,
    stopListening,
    stopSpeaking,
    reset,
  };
};
