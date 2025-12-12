import { useRef, useCallback } from "react";
import { INBOUND_INSTRUCTIONS, getOutboundInstructions } from "@/constants/openaiPrompts";
import type { OpenAIVoice } from "@/types/settings";

interface UseOpenAIRealtimeProps {
  apiKey: string;
  mode?: 'inbound' | 'outbound';
  outboundType?: 'telesales' | 'relation';
  voice?: OpenAIVoice; // Selected voice from settings
  textOnlyMode?: boolean; // Disable TTS, only get text responses
  onTranscript?: (text: string) => void;
  onResponse?: (text: string) => void;
  onResponseComplete?: () => void; // Called when full response is done (for Cartesia)
  onThinkingChange?: (thinking: boolean) => void;
  onPlaybackStart?: () => void;
  onPlaybackDone?: () => void;
  onError?: (error: Error) => void;
}

export const useOpenAIRealtime = ({
  apiKey,
  mode = 'inbound',
  outboundType = 'telesales',
  voice,
  textOnlyMode = false,
  onTranscript,
  onResponse,
  onResponseComplete,
  onThinkingChange,
  onPlaybackStart,
  onPlaybackDone,
  onError,
}: UseOpenAIRealtimeProps) => {
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioQueueRef = useRef<Int16Array[]>([]);
  const isPlayingRef = useRef(false);
  const nextPlayTimeRef = useRef(0);
  const thinkingTimerRef = useRef<number | null>(null);
  const isThinkingRef = useRef(false);
  const textBufferRef = useRef<string>("");
  const playbackStartedRef = useRef(false);
  const isAISpeakingRef = useRef(false); // Track if AI is currently speaking to prevent echo detection

  const connect = useCallback(async () => {
    try {
      // Use provided voice or default based on mode
      let selectedVoice: OpenAIVoice = voice || (mode === 'outbound' ? 'nova' : 'shimmer');

      const ws = new WebSocket(
        "wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-10-01",
        [
          "realtime",
          `openai-insecure-api-key.${apiKey}`,
          "openai-beta.realtime-v1",
        ]
      );
      wsRef.current = ws;
      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: "session.update",
            session: {
              modalities: textOnlyMode ? ["text"] : ["text", "audio"],
              instructions: mode === 'inbound' ? INBOUND_INSTRUCTIONS : getOutboundInstructions(outboundType),
              input_audio_format: "pcm16",
              output_audio_format: textOnlyMode ? undefined : "pcm16",
              input_audio_transcription: { model: "whisper-1" },
              turn_detection: {
                type: "server_vad",
                threshold: 0.6,
                prefix_padding_ms: 300,
                silence_duration_ms: 1200,
              },
            },
          })
        );

        // For outbound mode, trigger AI (Diva) to speak first
        if (mode === 'outbound') {
          setTimeout(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: "conversation.item.create",
                item: {
                  type: "message",
                  role: "user",
                  content: [{ type: "input_text", text: "[Connected - Diva please greet Bu Elva and start conversation]" }],
                },
              }));
              ws.send(JSON.stringify({ type: "response.create" }));
            }
          }, 500);
        }
      };
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        switch (data.type) {
          case "input_audio_buffer.speech_started":
            // Don't process if AI is currently speaking (prevent echo detection)
            if (isAISpeakingRef.current) {
              // Clear the buffer to prevent echo
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: "input_audio_buffer.clear" }));
              }
            }
            break;
          case "input_audio_buffer.speech_stopped":
            // Don't commit if AI is speaking or if audio is too short
            if (isAISpeakingRef.current) {
              return;
            }
            // Check if we have enough audio (at least 100ms as required by OpenAI)
            const audioEndMs = data.audio_end_ms || 0;
            const audioStartMs = data.audio_start_ms || 0;
            const audioDuration = audioEndMs - audioStartMs;

            if (audioDuration < 100) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: "input_audio_buffer.clear" }));
              }
              return;
            }

            // Commit the audio buffer to finalize the input
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "input_audio_buffer.commit" }));
            }
            break;
          case "input_audio_buffer.committed":
            // After buffer is committed, request the AI response
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "response.create" }));
            }
            break;
          case "conversation.item.input_audio_transcription.completed":
            if (onTranscript && data.transcript) onTranscript(data.transcript);
            beginThinking();
            break;
          case "response.audio_transcript.delta":
            if (data.delta) bufferText(data.delta);
            break;
          case "response.created":
            // Mark that AI is now speaking/responding
            isAISpeakingRef.current = true;
            break;
          case "response.text.delta":
            // In text-only mode, handle text deltas for Cartesia
            if (textOnlyMode && data.delta && onResponse) {
              onResponse(data.delta);
            }
            break;
          case "response.audio.delta":
            // Skip audio processing in text-only mode
            if (!textOnlyMode && data.delta && audioContextRef.current)
              queueAudioDelta(data.delta);
            break;
          case "response.done":
            // In text-only mode (Cartesia), keep isAISpeakingRef true until external TTS finishes
            // Otherwise (OpenAI TTS), mark as done immediately
            if (!textOnlyMode) {
              isAISpeakingRef.current = false;
            }
            // In text-only mode, trigger callback for Cartesia TTS
            if (textOnlyMode && onResponseComplete) {
              onResponseComplete();
            }
            break;
          case "error":
            // Handle specific non-critical errors gracefully
            if (data.error?.code === "input_audio_buffer_commit_empty") {
              console.warn("⚠️ Audio buffer empty - clearing");
              // Clear the buffer and continue
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: "input_audio_buffer.clear" }));
              }
            } else if (data.error?.code === "conversation_already_has_active_response") {
              console.warn("⚠️ Response already in progress");
            } else {
              // For other errors, log and notify
              console.error("❌ OpenAI Error:", data.error);
              if (onError)
                onError(new Error(data.error?.message || "Unknown error"));
            }
            break;
        }
      };
      ws.onerror = () => {
        if (onError) onError(new Error("WebSocket connection error"));
      };
      ws.onclose = () => {};
    } catch (error) {
      if (onError) onError(error as Error);
    }
  }, [apiKey, mode, outboundType, textOnlyMode, onError, onTranscript, onResponseComplete]);

  const beginThinking = useCallback(() => {
    isThinkingRef.current = true;
    playbackStartedRef.current = false;
    if (onThinkingChange) onThinkingChange(true);
    if (thinkingTimerRef.current) window.clearTimeout(thinkingTimerRef.current);
    thinkingTimerRef.current = window.setTimeout(() => {
      endThinkingAndStartPlayback();
    }, 5000) as unknown as number;
  }, [onThinkingChange]);

  const endThinkingAndStartPlayback = useCallback(() => {
    if (!isThinkingRef.current) return;
    isThinkingRef.current = false;
    if (onThinkingChange) onThinkingChange(false);
    flushText();
    if (onPlaybackStart) onPlaybackStart();
    if (!isPlayingRef.current && audioContextRef.current) playFromQueue();
    playbackStartedRef.current = true;
  }, [onThinkingChange, onPlaybackStart]);

  const bufferText = useCallback(
    (delta: string) => {
      textBufferRef.current += delta;
      if (!isThinkingRef.current && onResponse) {
        onResponse(delta);
      }
    },
    [onResponse]
  );

  const flushText = useCallback(() => {
    if (textBufferRef.current && onResponse) {
      onResponse(textBufferRef.current);
    }
    textBufferRef.current = "";
  }, [onResponse]);

  const queueAudioDelta = useCallback((base64Audio: string) => {
    try {
      const binaryString = atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++)
        bytes[i] = binaryString.charCodeAt(i);
      const int16Data = new Int16Array(bytes.length / 2);
      for (let i = 0; i < int16Data.length; i++)
        int16Data[i] = (bytes[i * 2 + 1] << 8) | bytes[i * 2];
      audioQueueRef.current.push(int16Data);
      if (
        !isThinkingRef.current &&
        !isPlayingRef.current &&
        audioContextRef.current
      ) {
        playFromQueue();
      }
    } catch {}
  }, []);

  const playFromQueue = useCallback(() => {
    if (!audioContextRef.current || audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      if (
        onPlaybackDone &&
        playbackStartedRef.current &&
        audioQueueRef.current.length === 0
      )
        onPlaybackDone();
      return;
    }
    isPlayingRef.current = true;
    const chunk = audioQueueRef.current.shift()!;
    const audioContext = audioContextRef.current;
    const float32Data = new Float32Array(chunk.length);
    for (let i = 0; i < chunk.length; i++)
      float32Data[i] = chunk[i] / (chunk[i] < 0 ? 32768 : 32767);
    const audioBuffer = audioContext.createBuffer(1, float32Data.length, 24000);
    audioBuffer.getChannelData(0).set(float32Data);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    const currentTime = audioContext.currentTime;
    const startTime = Math.max(currentTime, nextPlayTimeRef.current);
    source.start(startTime);
    nextPlayTimeRef.current = startTime + audioBuffer.duration;
    source.onended = () => {
      if (audioQueueRef.current.length === 0) {
        isPlayingRef.current = false;
        if (onPlaybackDone && playbackStartedRef.current) onPlaybackDone();
      } else {
        playFromQueue();
      }
    };
  }, [onPlaybackDone]);

  const startStreaming = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const audioContext = new AudioContext({ sampleRate: 24000 });
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      source.connect(processor);
      processor.connect(audioContext.destination);
      processor.onaudioprocess = (e) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const inputData = e.inputBuffer.getChannelData(0);
          const pcm16 = convertToPCM16(inputData);
          const base64 = btoa(
            String.fromCharCode(...new Uint8Array(pcm16.buffer))
          );
          wsRef.current.send(
            JSON.stringify({ type: "input_audio_buffer.append", audio: base64 })
          );
        }
      };
    } catch (error) {
      if (onError) onError(error as Error);
    }
  }, [onError]);

  const convertToPCM16 = (float32Array: Float32Array): Int16Array => {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return int16Array;
  };

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    audioQueueRef.current = [];
    isPlayingRef.current = false;
    nextPlayTimeRef.current = 0;
    if (thinkingTimerRef.current) window.clearTimeout(thinkingTimerRef.current);
    thinkingTimerRef.current = null;
    isThinkingRef.current = false;
    isAISpeakingRef.current = false; // Reset AI speaking state
    textBufferRef.current = "";
    playbackStartedRef.current = false;
  }, []);

  const sendTextMessage = useCallback((message: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "user",
            content: [{ type: "input_text", text: message }],
          },
        })
      );
      wsRef.current.send(JSON.stringify({ type: "response.create" }));
    }
  }, []);

  const clearAISpeakingState = useCallback(() => {
    // Called when external TTS (Cartesia) finishes speaking
    isAISpeakingRef.current = false;
  }, []);

  return {
    connect,
    disconnect,
    startStreaming,
    sendTextMessage,
    clearAISpeakingState, // Expose method to clear speaking state after external TTS
  };
};
