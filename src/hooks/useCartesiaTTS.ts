import { useRef, useCallback } from 'react';
import { CartesiaClient } from '@cartesia/cartesia-js';
import {
  getVoiceConfig,
  CARTESIA_MODEL,
  CARTESIA_AUDIO_CONFIG_LOW_LATENCY,
  type VoiceMode,
} from '@/constants/cartesiaVoices';

interface UseCartesiaTTSProps {
  apiKey: string;
  mode: VoiceMode;
  voiceId?: string; // Optional voice ID override from settings
  onPlaybackStart?: () => void;
  onPlaybackDone?: () => void;
  onError?: (error: Error) => void;
}

export const useCartesiaTTS = ({
  apiKey,
  mode,
  voiceId,
  onPlaybackStart,
  onPlaybackDone,
  onError,
}: UseCartesiaTTSProps) => {
  const cartesiaRef = useRef<CartesiaClient | null>(null);
  const websocketRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<Float32Array[]>([]);
  const isPlayingRef = useRef(false);
  const nextPlayTimeRef = useRef(0);
  const speechCompleteRef = useRef(false); // Track if Cartesia has finished sending chunks

  const connect = useCallback(async () => {
    try {
      console.log('🔌 Connecting to Cartesia...');
      // Initialize Cartesia client
      const cartesia = new CartesiaClient({
        apiKey: apiKey,
      });
      cartesiaRef.current = cartesia;

      // Initialize audio context
      const audioContext = new AudioContext({ sampleRate: 24000 });
      audioContextRef.current = audioContext;
      console.log('✅ Cartesia connected, audio context state:', audioContext.state);
    } catch (error) {
      console.error('❌ Cartesia connection error:', error instanceof Error ? error.message : error);
      if (onError) onError(error as Error);
    }
  }, [apiKey, onError]);

  const disconnect = useCallback(() => {
    // Close WebSocket if open (websocketRef stores the response object, not raw WebSocket)
    if (websocketRef.current) {
      try {
        // The websocket response object doesn't need explicit closing
        websocketRef.current = null;
      } catch (error) {
        // Silent error - not critical
      }
    }

    // Close audio context
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    // Clear audio queue and reset state
    audioQueueRef.current = [];
    isPlayingRef.current = false;
    nextPlayTimeRef.current = 0;
    speechCompleteRef.current = false;

    cartesiaRef.current = null;
  }, []);

  const queueAudioChunk = useCallback((audioData: Float32Array) => {
    console.log(`🎶 Queuing audio chunk (${audioData.length} samples)`);
    audioQueueRef.current.push(audioData);
    if (!isPlayingRef.current && audioContextRef.current) {
      console.log('▶️ Starting playback from queue');
      playFromQueue();
    }
  }, []);

  const playFromQueue = useCallback(() => {
    if (!audioContextRef.current || audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      // Only call onPlaybackDone if speech is complete and queue is empty
      if (onPlaybackDone && audioQueueRef.current.length === 0 && speechCompleteRef.current) {
        console.log('🏁 Playback done');
        onPlaybackDone();
        speechCompleteRef.current = false; // Reset for next speech
      }
      return;
    }

    isPlayingRef.current = true;
    const chunk = audioQueueRef.current.shift()!;
    const audioContext = audioContextRef.current;

    console.log(`🔊 Playing audio chunk (${chunk.length} samples, ${audioQueueRef.current.length} remaining in queue)`);

    // Create audio buffer from Float32Array
    const audioBuffer = audioContext.createBuffer(1, chunk.length, 24000);
    audioBuffer.getChannelData(0).set(chunk);

    // Create source and play
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);

    const currentTime = audioContext.currentTime;
    const startTime = Math.max(currentTime, nextPlayTimeRef.current);
    source.start(startTime);
    nextPlayTimeRef.current = startTime + audioBuffer.duration;

    console.log(`⏰ Scheduled playback at ${startTime.toFixed(3)}s (current: ${currentTime.toFixed(3)}s, duration: ${audioBuffer.duration.toFixed(3)}s)`);

    source.onended = () => {
      if (audioQueueRef.current.length === 0 && speechCompleteRef.current) {
        isPlayingRef.current = false;
        if (onPlaybackDone) {
          console.log('🏁 Playback done');
          onPlaybackDone();
          speechCompleteRef.current = false; // Reset for next speech
        }
      } else {
        playFromQueue();
      }
    };
  }, [onPlaybackDone]);

  const speak = useCallback(
    async (text: string) => {
      if (!cartesiaRef.current || !audioContextRef.current) {
        console.error('❌ Cartesia not connected');
        if (onError) onError(new Error('Cartesia not connected'));
        return;
      }

      try {
        console.log('🎤 Starting TTS for text:', text.substring(0, 50) + '...');

        // Get voice configuration for current mode or use override
        const voiceConfig = getVoiceConfig(mode);
        const finalVoiceId = voiceId || voiceConfig.id;
        console.log('🎵 Voice config:', { mode, voiceId: finalVoiceId, speed: voiceConfig.speed });

        // Clear any previous audio queue and reset state
        audioQueueRef.current = [];
        isPlayingRef.current = false;
        nextPlayTimeRef.current = 0;
        speechCompleteRef.current = false; // Reset completion flag

        // Create WebSocket connection
        console.log('🔗 Creating WebSocket connection...');
        const websocket = cartesiaRef.current.tts.websocket({
          container: CARTESIA_AUDIO_CONFIG_LOW_LATENCY.container,
          encoding: CARTESIA_AUDIO_CONFIG_LOW_LATENCY.encoding,
          sampleRate: CARTESIA_AUDIO_CONFIG_LOW_LATENCY.sampleRate,
        });

        websocketRef.current = websocket;

        // Send TTS request
        console.log('📤 Sending TTS request to Cartesia...');

        // Signal playback start
        if (onPlaybackStart) onPlaybackStart();

        let chunkCount = 0;

        const response = await websocket.send({
          modelId: CARTESIA_MODEL,
          voice: {
            mode: 'id',
            id: finalVoiceId,
          },
          transcript: text,
          language: voiceConfig.language,
          output_format: {
            container: CARTESIA_AUDIO_CONFIG_LOW_LATENCY.container,
            encoding: CARTESIA_AUDIO_CONFIG_LOW_LATENCY.encoding,
            sample_rate: CARTESIA_AUDIO_CONFIG_LOW_LATENCY.sampleRate,
          },
          speed: 'normal',
          generation_config: {
            speed: voiceConfig.speed || 1.0,
            volume: 1.0,
          },
        });

        console.log('📨 TTS request sent, waiting for audio chunks...');

        // Listen for audio chunks using callback pattern
        response.on('message', (messageStr: string) => {
          // Parse the JSON message
          const message = JSON.parse(messageStr);

          if (message.type === 'chunk' && message.data) {
            chunkCount++;
            console.log(`🎵 Received audio chunk #${chunkCount}`);

            // Convert base64 to Float32Array
            const binaryString = atob(message.data);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }

            // Convert to Int16Array first (since encoding is pcm_s16le)
            const int16Data = new Int16Array(bytes.buffer);

            // Convert Int16 to Float32 for Web Audio API
            const float32Data = new Float32Array(int16Data.length);
            for (let i = 0; i < int16Data.length; i++) {
              float32Data[i] = int16Data[i] / (int16Data[i] < 0 ? 32768 : 32767);
            }

            queueAudioChunk(float32Data);
          } else if (message.type === 'done') {
            console.log(`✅ TTS complete - received ${chunkCount} chunks total`);
            speechCompleteRef.current = true; // Mark that all chunks have been received
            // Trigger playback completion check if queue is already empty
            if (audioQueueRef.current.length === 0 && !isPlayingRef.current) {
              if (onPlaybackDone) {
                onPlaybackDone();
                speechCompleteRef.current = false;
              }
            }
          } else if (message.type === 'error') {
            console.error('❌ Cartesia TTS:', message.error || message);
            if (onError) onError(new Error(message.error));
          }
        });
      } catch (error) {
        console.error('❌ Cartesia speak error:', error instanceof Error ? error.message : error);
        if (onError) onError(error as Error);
      }
    },
    [mode, onPlaybackStart, onError, queueAudioChunk]
  );

  return {
    connect,
    disconnect,
    speak,
  };
};
