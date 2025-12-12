import { useState, useCallback, useRef } from 'react';
import Vapi from '@vapi-ai/web';
import { loadSettings } from '@/lib/settingsStorage';
import type { VAPIVoiceSettings } from '@/types/settings';
import { VAPI_VOICE_IDS } from '@/types/settings';

export type VAPIMode = 'inbound' | 'outbound';
export type VAPICallStatus = 'idle' | 'connecting' | 'connected' | 'disconnecting';

interface UseVAPIAssistantOptions {
  mode: VAPIMode;
  onTranscript?: (text: string, isFinal: boolean, role: 'user' | 'assistant') => void;
  onError?: (error: Error) => void;
  onCallStart?: () => void;
  onCallEnd?: () => void;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
  onUserSpeechStart?: () => void;
  onUserSpeechEnd?: () => void;
  onThinkingStart?: () => void;
  onThinkingEnd?: () => void;
}

interface UseVAPIAssistantReturn {
  startCall: () => Promise<void>;
  stopCall: () => void;
  callStatus: VAPICallStatus;
  isListening: boolean;
  isSpeaking: boolean;
  error: Error | null;
}

const VAPI_PUBLIC_KEY = import.meta.env.VITE_VAPI_PUBLIC_KEY;
const INBOUND_ASSISTANT_ID = import.meta.env.VITE_VAPI_INBOUND_ASSISTANT_ID;
const OUTBOUND_ASSISTANT_ID = import.meta.env.VITE_VAPI_OUTBOUND_ASSISTANT_ID;

export const useVAPIAssistant = (options: UseVAPIAssistantOptions): UseVAPIAssistantReturn => {
  const { mode } = options;

  const [callStatus, setCallStatus] = useState<VAPICallStatus>('idle');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const vapiRef = useRef<Vapi | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Track last transcript to avoid duplicates
  const lastTranscriptRef = useRef<{ text: string; role: string; timestamp: number }>({ text: '', role: '', timestamp: 0 });
  // Track if call is fully ready for audio
  const callReadyRef = useRef(false);
  // Track thinking state
  const isThinkingRef = useRef(false);
  // Track last user speech end time for thinking detection
  const lastUserSpeechEndRef = useRef<number>(0);

  const startCall = useCallback(async () => {
    const assistantId = mode === 'inbound' ? INBOUND_ASSISTANT_ID : OUTBOUND_ASSISTANT_ID;

    if (!VAPI_PUBLIC_KEY) {
      const err = new Error('VAPI Public Key is not configured');
      setError(err);
      optionsRef.current.onError?.(err);
      return;
    }

    if (!assistantId) {
      const err = new Error(`${mode} assistant ID is not configured`);
      setError(err);
      optionsRef.current.onError?.(err);
      return;
    }

    // Clean up existing instance if any
    if (vapiRef.current) {
      try {
        vapiRef.current.stop();
      } catch (e) {
        // ignore
      }
      vapiRef.current = null;
    }

    // Reset refs
    callReadyRef.current = false;
    isThinkingRef.current = false;
    lastUserSpeechEndRef.current = 0;
    lastTranscriptRef.current = { text: '', role: '', timestamp: 0 };

    try {
      setError(null);
      setCallStatus('connecting');

      // Create fresh VAPI instance for each call
      const vapi = new Vapi(VAPI_PUBLIC_KEY);
      vapiRef.current = vapi;

      // Setup event listeners
      vapi.on('call-start', () => {
        console.log('[VAPI] Call started - waiting for audio connection');
        setCallStatus('connected');
        // Small delay to ensure audio stream is ready
        setTimeout(() => {
          callReadyRef.current = true;
          setIsListening(true);
          console.log('[VAPI] Audio ready - now listening');
          optionsRef.current.onCallStart?.();
        }, 300);
      });

      vapi.on('call-end', () => {
        console.log('[VAPI] Call ended');
        callReadyRef.current = false;
        isThinkingRef.current = false;
        setCallStatus('idle');
        setIsListening(false);
        setIsSpeaking(false);
        optionsRef.current.onCallEnd?.();
      });

      vapi.on('speech-start', () => {
        console.log('[VAPI] Assistant speaking');
        // AI is speaking, so not thinking anymore
        if (isThinkingRef.current) {
          isThinkingRef.current = false;
          optionsRef.current.onThinkingEnd?.();
        }
        setIsSpeaking(true);
        setIsListening(false);
        optionsRef.current.onSpeechStart?.();
      });

      vapi.on('speech-end', () => {
        console.log('[VAPI] Assistant stopped speaking');
        setIsSpeaking(false);
        if (callReadyRef.current) {
          setIsListening(true);
        }
        optionsRef.current.onSpeechEnd?.();
      });

      // Handle user speech detection for more responsive feedback
      vapi.on('volume-level', (volume: number) => {
        // Volume level can indicate user is speaking
        if (volume > 0.1 && callReadyRef.current && !isSpeaking) {
          optionsRef.current.onUserSpeechStart?.();
        }
      });

      vapi.on('message', (message) => {
        if (message.type === 'transcript') {
          const role = message.role as 'user' | 'assistant';
          const isFinal = message.transcriptType === 'final';
          const transcript = message.transcript;
          const now = Date.now();

          // Deduplicate rapid-fire identical transcripts (within 100ms)
          const isDuplicate =
            lastTranscriptRef.current.text === transcript &&
            lastTranscriptRef.current.role === role &&
            (now - lastTranscriptRef.current.timestamp) < 100;

          if (!isDuplicate && transcript) {
            lastTranscriptRef.current = { text: transcript, role, timestamp: now };

            // Log for debugging
            console.log(`[VAPI] Transcript (${role}, ${isFinal ? 'final' : 'partial'}):`, transcript);

            // Track thinking state based on user speech
            if (role === 'user' && isFinal) {
              // User finished speaking - AI is now thinking
              lastUserSpeechEndRef.current = now;
              if (!isThinkingRef.current) {
                isThinkingRef.current = true;
                console.log('[VAPI] AI is thinking...');
                optionsRef.current.onThinkingStart?.();
              }
            } else if (role === 'assistant') {
              // AI is responding - no longer thinking
              if (isThinkingRef.current) {
                isThinkingRef.current = false;
                console.log('[VAPI] AI started responding');
                optionsRef.current.onThinkingEnd?.();
              }
            }

            // Always send transcript immediately for responsiveness
            optionsRef.current.onTranscript?.(transcript, isFinal, role);
          }
        }
      });

      vapi.on('error', (err) => {
        console.error('[VAPI] Error:', err);
        callReadyRef.current = false;
        isThinkingRef.current = false;
        const error = new Error(err.message || 'VAPI Error');
        setError(error);
        optionsRef.current.onError?.(error);
      });

      console.log(`[VAPI] Starting ${mode} call with assistant:`, assistantId);

      // Load voice settings from localStorage
      const settings = loadSettings();
      const voiceSettings: VAPIVoiceSettings = mode === 'inbound'
        ? settings.vapi.inbound
        : settings.vapi.outbound;

      // Get voice ID based on gender selection
      const voiceId = VAPI_VOICE_IDS[voiceSettings.gender];
      console.log(`[VAPI] Using ${voiceSettings.gender} voice:`, voiceId);

      const assistantOverrides = {
        voice: {
          provider: '11labs' as const,
          voiceId: voiceId,
          model: 'eleven_turbo_v2_5' as const,
          stability: voiceSettings.stability,
          similarityBoost: voiceSettings.similarityBoost,
          style: voiceSettings.style,
          useSpeakerBoost: voiceSettings.useSpeakerBoost,
          optimizeStreamingLatency: 4,
        },
      };

      await vapi.start(assistantId, assistantOverrides);

    } catch (err) {
      console.error('[VAPI] Failed to start call:', err);
      callReadyRef.current = false;
      const error = err instanceof Error ? err : new Error('Failed to start call');
      setError(error);
      setCallStatus('idle');
      optionsRef.current.onError?.(error);
    }
  }, [mode, isSpeaking]);

  const stopCall = useCallback(() => {
    if (!vapiRef.current) {
      setCallStatus('idle');
      setIsListening(false);
      setIsSpeaking(false);
      return;
    }

    try {
      console.log('[VAPI] Stopping call');
      callReadyRef.current = false;
      isThinkingRef.current = false;
      vapiRef.current.stop();
      vapiRef.current = null;
      setCallStatus('idle');
      setIsListening(false);
      setIsSpeaking(false);
    } catch (err) {
      console.error('[VAPI] Failed to stop call:', err);
      callReadyRef.current = false;
      setCallStatus('idle');
      setIsListening(false);
      setIsSpeaking(false);
    }
  }, []);

  return {
    startCall,
    stopCall,
    callStatus,
    isListening,
    isSpeaking,
    error,
  };
};
