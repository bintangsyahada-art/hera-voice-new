// Cartesia Voice API utilities

import type {
  CartesiaVoice,
  CartesiaVoicesResponse,
  CartesiaGender,
  CartesiaCategory,
} from '@/types/settings';

const CARTESIA_API_BASE = 'https://api.cartesia.ai';

/**
 * Fetch available voices from Cartesia API
 */
export const fetchCartesiaVoices = async (
  apiKey: string
): Promise<CartesiaVoice[]> => {
  try {
    const response = await fetch(`${CARTESIA_API_BASE}/voices?limit=100`, {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
        'Cartesia-Version': '2024-06-10',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch voices: ${response.statusText}`);
    }

    const data: CartesiaVoicesResponse = await response.json();
    return data.data || [];
  } catch (error) {
    console.error('Error fetching Cartesia voices:', error);
    throw error;
  }
};

/**
 * Filter voices by gender and category
 * Note: Category filtering is based on voice name/description since API doesn't provide category field
 */
export const filterVoicesByPreferences = (
  voices: CartesiaVoice[],
  gender: CartesiaGender,
  category: CartesiaCategory,
  language: string = 'id'
): CartesiaVoice[] => {
  return voices.filter((voice) => {
    // Filter by gender
    const matchesGender = voice.gender === gender;

    // Filter by language (Indonesian)
    const matchesLanguage =
      voice.language === language ||
      voice.language === 'multilingual' ||
      !voice.language;

    // Filter by category (based on name/description keywords)
    const matchesCategory = matchesCategoryKeywords(voice, category);

    return matchesGender && matchesLanguage && matchesCategory;
  });
};

/**
 * Check if voice matches category based on name/description keywords
 */
const matchesCategoryKeywords = (
  voice: CartesiaVoice,
  category: CartesiaCategory
): boolean => {
  const text = `${voice.name} ${voice.description || ''}`.toLowerCase();

  const categoryKeywords: Record<CartesiaCategory, string[]> = {
    professional: [
      'professional',
      'business',
      'corporate',
      'formal',
      'agent',
      'support',
      'customer service',
      'representative',
    ],
    character: [
      'character',
      'energetic',
      'enthusiastic',
      'fun',
      'playful',
      'vibrant',
      'dynamic',
    ],
    news: [
      'news',
      'anchor',
      'reporter',
      'broadcast',
      'journalist',
      'authoritative',
    ],
    anime: ['anime', 'animation', 'cartoon', 'kawaii', 'manga'],
  };

  const keywords = categoryKeywords[category] || [];
  return keywords.some((keyword) => text.includes(keyword));
};

/**
 * Randomly select a voice from filtered list
 */
export const selectRandomVoice = (voices: CartesiaVoice[]): CartesiaVoice | null => {
  if (voices.length === 0) return null;
  const randomIndex = Math.floor(Math.random() * voices.length);
  return voices[randomIndex];
};

/**
 * Get a voice ID based on gender and category preferences
 */
export const getVoiceIdByPreferences = (
  voices: CartesiaVoice[],
  gender: CartesiaGender,
  category: CartesiaCategory,
  language: string = 'id'
): string | null => {
  const filtered = filterVoicesByPreferences(voices, gender, category, language);
  const selected = selectRandomVoice(filtered);
  return selected?.id || null;
};
