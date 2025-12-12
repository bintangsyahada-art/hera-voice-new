// Settings types for HERA Voice Bot

export type OpenAIVoice = 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';

export type CartesiaGender = 'feminine' | 'masculine' | 'gender_neutral';

export type CartesiaCategory = 'professional' | 'character' | 'news' | 'anime';

// VAPI Voice Gender
export type VAPIVoiceGender = 'masculine' | 'feminine';

// VAPI ElevenLabs Voice IDs (hardcoded)
export const VAPI_VOICE_IDS: Record<VAPIVoiceGender, string> = {
  masculine: '401JBh3qavLxL2CJfqvZ',
  feminine: 'JHVoEhIATOgU9MXpfMYg',
};

// VAPI ElevenLabs Voice Settings
export interface VAPIVoiceSettings {
  gender: VAPIVoiceGender;
  stability: number; // 0-1
  similarityBoost: number; // 0-1
  style: number; // 0-1
  useSpeakerBoost: boolean;
}

export interface VAPIVoiceConfig {
  inbound: VAPIVoiceSettings;
  outbound: VAPIVoiceSettings;
}

export interface OpenAIVoiceConfig {
  inbound: OpenAIVoice;
  telesales: OpenAIVoice;
  relation: OpenAIVoice;
}

export interface CartesiaVoicePreference {
  gender: CartesiaGender;
  category: CartesiaCategory;
}

export interface CartesiaVoiceConfig {
  inbound: CartesiaVoicePreference;
  telesales: CartesiaVoicePreference;
  relation: CartesiaVoicePreference;
}

export interface GeneralSettings {
  language: 'en' | 'id';
  theme: 'light' | 'dark' | 'system';
  volume: number;
}

export interface VoiceSettings {
  general: GeneralSettings;
  openai: OpenAIVoiceConfig;
  cartesia: CartesiaVoiceConfig;
  vapi: VAPIVoiceConfig;
}

// Cartesia Voice API Response
export interface CartesiaVoice {
  id: string;
  name: string;
  description: string;
  gender?: CartesiaGender;
  language?: string;
  is_public?: boolean;
  created_at?: string;
}

export interface CartesiaVoicesResponse {
  data: CartesiaVoice[];
  has_more: boolean;
}

// Default VAPI voice settings
export const DEFAULT_VAPI_VOICE: VAPIVoiceSettings = {
  gender: 'feminine',
  stability: 0.5,
  similarityBoost: 0.75,
  style: 0.0,
  useSpeakerBoost: true,
};

// Default settings
export const DEFAULT_SETTINGS: VoiceSettings = {
  general: {
    language: 'en',
    theme: 'system',
    volume: 1.0,
  },
  openai: {
    inbound: 'alloy',
    telesales: 'nova',
    relation: 'shimmer',
  },
  cartesia: {
    inbound: {
      gender: 'feminine',
      category: 'professional',
    },
    telesales: {
      gender: 'feminine',
      category: 'character',
    },
    relation: {
      gender: 'feminine',
      category: 'professional',
    },
  },
  vapi: {
    inbound: { ...DEFAULT_VAPI_VOICE },
    outbound: { ...DEFAULT_VAPI_VOICE },
  },
};
