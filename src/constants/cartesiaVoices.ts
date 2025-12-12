// Cartesia Voice Configuration for HERA Voice Bot
// Each mode has optimized voice selection for the use case

export interface CartesiaVoiceConfig {
  id: string;
  name: string;
  description: string;
  language: string;
  speed: number; // 0.5 to 2.0, default 1.0
  emotion?: string[];
}

export type VoiceMode = 'inbound' | 'telesales' | 'relation';

// Voice ID mappings for different modes
// Note: These are example voice IDs from Cartesia documentation
// Replace with actual voice IDs after testing on Cartesia playground

export const CARTESIA_VOICES: Record<VoiceMode, CartesiaVoiceConfig> = {
  inbound: {
    id: 'a0e99841-438c-4a64-b679-ae501e7d6091', // Calm, empathetic female voice
    name: 'Support Agent',
    description: 'Calm, patient voice for troubleshooting - Indonesian female',
    language: 'id',
    speed: 0.95, // Slightly slower for clarity in technical support
    emotion: ['calm', 'empathetic', 'patient'],
  },
  telesales: {
    id: '694f9389-aac1-45b6-b726-9d9369183238', // Energetic, enthusiastic female voice
    name: 'Sales Agent - Diva',
    description: 'Energetic, enthusiastic voice for telesales - Indonesian female',
    language: 'id',
    speed: 1.05, // Slightly faster to maintain engagement
    emotion: ['enthusiastic', 'confident', 'energetic'],
  },
  relation: {
    id: 'f9836c6e-a0bd-460e-9d3c-f7299fa60f94', // Warm, friendly female voice
    name: 'Relation Manager - Diva',
    description: 'Warm, friendly voice for customer relations - Indonesian female',
    language: 'id',
    speed: 1.0, // Normal speed for natural conversation
    emotion: ['warm', 'friendly', 'caring'],
  },
};

// Model configuration
export const CARTESIA_MODEL = 'sonic-3'; // Latest Cartesia model with multilingual support

// Audio format configuration for browser playback
export const CARTESIA_AUDIO_CONFIG = {
  container: 'wav' as const,
  encoding: 'pcm_f32le' as const, // 32-bit float PCM, little-endian
  sampleRate: 44100, // High quality audio
};

// Alternative: For lower latency, use 24000 Hz like OpenAI
export const CARTESIA_AUDIO_CONFIG_LOW_LATENCY = {
  container: 'raw' as const,
  encoding: 'pcm_s16le' as const, // 16-bit PCM, little-endian
  sampleRate: 24000, // Lower latency, matches OpenAI
};

export const getVoiceConfig = (mode: VoiceMode): CartesiaVoiceConfig => {
  return CARTESIA_VOICES[mode];
};
