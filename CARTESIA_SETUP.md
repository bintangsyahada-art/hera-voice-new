# Cartesia TTS Integration - Setup Guide

## 🎯 Overview

This branch adds **Cartesia.ai Sonic TTS** integration to HERA Voice Bot, providing an alternative to OpenAI's built-in TTS with:

- **Better voice quality** - More natural, emotional range
- **Lower latency** - ~135ms vs OpenAI's ~200-300ms for TTS
- **Cost savings** - Approximately 50% reduction in TTS costs
- **Multi-voice support** - Different voices for inbound/telesales/relation modes
- **Better Indonesian support** - Native multilingual model

## 🏗️ Architecture

### Hybrid Approach (Option B)
We use a **hybrid architecture** that keeps OpenAI for speech recognition and language understanding, but uses Cartesia for superior voice synthesis:

```
User Speech → OpenAI Realtime (STT + LLM) → Cartesia Sonic (TTS) → User
```

### Key Changes

1. **Modified `useOpenAIRealtime` hook** - Added `textOnlyMode` to disable OpenAI TTS
2. **New `useCartesiaTTS` hook** - Handles Cartesia WebSocket connection and audio playback
3. **New voice configuration** - `/src/constants/cartesiaVoices.ts` maps modes to voices
4. **UI toggle** - Switch between OpenAI TTS and Cartesia TTS in real-time

## 📋 Prerequisites

### 1. Get Cartesia API Key

1. Visit [https://cartesia.ai](https://cartesia.ai)
2. Sign up for an account
3. Navigate to [https://play.cartesia.ai/console](https://play.cartesia.ai/console)
4. Generate an API key
5. Add to `.env` file:

```bash
VITE_CARTESIA_API_KEY=your-cartesia-api-key-here
```

### 2. Test Voice Samples

Visit the [Cartesia Playground](https://play.cartesia.ai) to test different voices:

1. Try different voice IDs
2. Test Indonesian language support
3. Adjust speed and emotion parameters
4. Find the best voices for each mode (inbound/telesales/relation)

## 🎤 Voice Configuration

Current voice mappings in `/src/constants/cartesiaVoices.ts`:

```typescript
{
  inbound: {
    id: 'a0e99841-438c-4a64-b679-ae501e7d6091',
    name: 'Support Agent',
    description: 'Calm, patient voice for troubleshooting',
    speed: 0.95, // Slightly slower for clarity
  },
  telesales: {
    id: '694f9389-aac1-45b6-b726-9d9369183238',
    name: 'Sales Agent - Diva',
    description: 'Energetic, enthusiastic voice',
    speed: 1.05, // Slightly faster for engagement
  },
  relation: {
    id: 'f9836c6e-a0bd-460e-9d3c-f7299fa60f94',
    name: 'Relation Manager - Diva',
    description: 'Warm, friendly voice',
    speed: 1.0, // Normal conversation pace
  },
}
```

### Customizing Voices

To use different voices:

1. Visit the Cartesia playground
2. Find voice IDs that work well for your use case
3. Update the IDs in `/src/constants/cartesiaVoices.ts`
4. Adjust `speed` parameter (0.5 - 2.0)
5. Restart dev server

## 🚀 Usage

### Starting the App

```bash
npm run dev
```

### Using Cartesia TTS

1. Select **"Advance Model"** (ChatGPT provider)
2. Choose mode: **Inbound** or **Outbound** (Telesales/Customer Relation)
3. In the **TTS section**, click **"Cartesia 🆕"** button
4. Click the voice orb to start
5. Speak and listen to Cartesia's voice synthesis

### Switching Between Providers

You can switch between OpenAI TTS and Cartesia TTS **before** starting a session:

- **OpenAI TTS**: Original OpenAI voice synthesis
- **Cartesia TTS**: New Cartesia voice synthesis with multi-voice support

## 🔧 Technical Details

### Files Changed/Added

#### New Files
- `/src/hooks/useCartesiaTTS.ts` - Cartesia TTS hook
- `/src/constants/cartesiaVoices.ts` - Voice configuration
- `CARTESIA_SETUP.md` - This file

#### Modified Files
- `/src/hooks/useOpenAIRealtime.ts` - Added `textOnlyMode` parameter
- `/src/pages/Index.tsx` - Integrated Cartesia hook and UI toggle
- `.env` - Added `VITE_CARTESIA_API_KEY`
- `package.json` - Added `@cartesia/cartesia-js` dependency

### How It Works

1. **Session Start**:
   - If Cartesia is selected, OpenAI connects in text-only mode (no audio output)
   - Cartesia client initializes WebSocket connection

2. **During Conversation**:
   - User speaks → OpenAI processes speech (STT + LLM)
   - OpenAI returns text response (no audio)
   - Text is captured and sent to Cartesia
   - Cartesia generates audio and streams back
   - Audio is played through Web Audio API

3. **Voice Selection**:
   - Mode determines which voice to use
   - Inbound → Calm support voice
   - Telesales → Energetic sales voice
   - Customer Relation → Warm friendly voice

## 🧪 Testing Checklist

- [ ] Cartesia API key is set in `.env`
- [ ] Dev server starts without errors
- [ ] Can switch to Cartesia TTS in UI
- [ ] Inbound mode uses calm voice
- [ ] Telesales mode uses energetic voice
- [ ] Customer Relation mode uses warm voice
- [ ] Audio plays smoothly without stuttering
- [ ] Can switch back to OpenAI TTS
- [ ] Indonesian language works correctly

## 🎨 Side-by-Side Comparison Demo

To compare OpenAI TTS vs Cartesia TTS:

1. Start a session with OpenAI TTS
2. Ask a question and listen to the response
3. Stop the session
4. Switch to Cartesia TTS
5. Start a new session and ask the same question
6. Compare voice quality, latency, and naturalness

## 📊 Performance Comparison

| Metric | OpenAI TTS | Cartesia TTS |
|--------|-----------|--------------|
| Latency (TTS only) | ~200-300ms | ~135ms |
| Cost per minute | $0.24 | ~$0.05 |
| Voice options | 6 preset | Custom + cloning |
| Indonesian support | Good | Excellent (native multilingual) |
| Emotion control | Limited | Advanced |

## 🐛 Troubleshooting

### "Cartesia not connected" error
- Check that `VITE_CARTESIA_API_KEY` is set in `.env`
- Restart dev server after adding the key
- Verify API key is valid in Cartesia console

### Audio not playing
- Check browser console for errors
- Ensure microphone permissions are granted
- Try refreshing the page

### Voice sounds wrong
- Verify voice IDs in `/src/constants/cartesiaVoices.ts`
- Test voices in Cartesia playground first
- Adjust speed parameter if needed

### Text-only mode not working
- Check that `textOnlyMode` is properly set in hook
- Verify OpenAI connection is established
- Check console for WebSocket errors

## 🔜 Future Enhancements

- [ ] Add voice preview in UI
- [ ] Support voice cloning for custom voices
- [ ] Add emotion intensity controls
- [ ] Implement streaming text-to-speech for even lower latency
- [ ] Add A/B testing metrics dashboard
- [ ] Support multiple languages with language-specific voices

## 📚 Resources

- [Cartesia Documentation](https://docs.cartesia.ai)
- [Cartesia Playground](https://play.cartesia.ai)
- [Cartesia JS SDK](https://github.com/cartesia-ai/cartesia-js)
- [Voice IDs Reference](https://docs.cartesia.ai/voices)

## 💡 Notes

- Voice IDs in the config are **examples** - test and replace with voices that work for your use case
- The `sonic-multilingual` model supports Indonesian natively
- Speed parameter affects naturalness - test different values
- Cartesia charges by character count, so longer responses cost more
- Consider implementing caching for frequently used phrases

## 🤝 Contributing

To improve the Cartesia integration:

1. Test different voice configurations
2. Optimize audio buffering and playback
3. Add error handling and retry logic
4. Implement usage analytics
5. Document best practices

---

**Branch**: `feature/cartesia-tts-integration`
**Status**: Ready for testing
**Last Updated**: November 14, 2025
