// LocalStorage utilities for settings persistence

import type { VoiceSettings } from '@/types/settings';
import { DEFAULT_SETTINGS } from '@/types/settings';

const SETTINGS_KEY = 'hera-voice-settings';

export const loadSettings = (): VoiceSettings => {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Merge with defaults to ensure all fields exist
      return {
        general: { ...DEFAULT_SETTINGS.general, ...parsed.general },
        openai: { ...DEFAULT_SETTINGS.openai, ...parsed.openai },
        cartesia: { ...DEFAULT_SETTINGS.cartesia, ...parsed.cartesia },
        vapi: {
          inbound: { ...DEFAULT_SETTINGS.vapi.inbound, ...parsed.vapi?.inbound },
          outbound: { ...DEFAULT_SETTINGS.vapi.outbound, ...parsed.vapi?.outbound },
        },
      };
    }
  } catch (error) {
    console.error('Failed to load settings from localStorage:', error);
  }
  return DEFAULT_SETTINGS;
};

export const saveSettings = (settings: VoiceSettings): void => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Failed to save settings to localStorage:', error);
  }
};

export const resetSettings = (): VoiceSettings => {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch (error) {
    console.error('Failed to reset settings:', error);
  }
  return DEFAULT_SETTINGS;
};
