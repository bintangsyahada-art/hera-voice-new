import React from 'react';
import { cn } from '@/lib/utils';
import { useAudioVisualization } from '@/hooks/useAudioVisualization';

interface VoiceOrbProps {
  isListening: boolean;
  isSpeaking: boolean;
  isThinking: boolean;
  isIdle: boolean;
  onClick: () => void;
  volume?: number;
}

export const VoiceOrb: React.FC<VoiceOrbProps> = ({
  isListening,
  isSpeaking,
  isThinking,
  isIdle,
  onClick,
  volume = 0
}) => {
  const audioData = useAudioVisualization(isListening);
  const getOrbState = () => {
    if (isListening) return 'listening';
    if (isThinking) return 'thinking';
    if (isSpeaking) return 'speaking';
    return 'idle';
  };
  const orbState = getOrbState();
  const currentVolume = audioData.isActive ? audioData.volume : volume;

  return (
    <div className="flex flex-col items-center justify-center space-y-8">
      {isListening && audioData.isActive && (
        <div className="flex items-center justify-center space-x-1 mb-4">
          {audioData.frequencyData.map((freq, index) => (
            <div
              key={index}
              className="bg-primary rounded-full w-1 transition-all duration-100"
              style={{
                height: `${Math.max(4, freq * 30)}px`,
                opacity: 0.7 + freq * 0.3
              }}
            />
          ))}
        </div>
      )}
      <div className="relative">
        <div className={cn(
          "absolute -inset-20 opacity-30",
          orbState === 'idle' && "animate-float"
        )}>
          <div className="absolute top-0 left-8 w-2 h-2 bg-primary/40 rounded-full animate-float animation-delay-150" />
          <div className="absolute bottom-4 right-4 w-1 h-1 bg-primary/30 rounded-full animate-float animation-delay-300" />
          <div className="absolute top-8 right-12 w-1.5 h-1.5 bg-primary/20 rounded-full animate-float animation-delay-450" />
        </div>
        <div
          className={cn(
            "relative cursor-pointer transition-all duration-500 ease-out",
            "w-48 h-48 rounded-full",
            "bg-gradient-to-br from-primary/80 via-primary to-primary/90",
            "shadow-2xl",
            "hover:scale-105 hover:shadow-primary/40",
            "group",
            orbState === 'idle' && "animate-breathe shadow-primary/30",
            orbState === 'listening' && "animate-listening-pulse scale-110 shadow-primary/60",
            orbState === 'speaking' && "animate-speaking-bounce scale-105 shadow-primary/50",
            orbState === 'thinking' && "animate-pulse shadow-primary/40"
          )}
          onClick={onClick}
          style={{
            transform: isListening && currentVolume > 0.1 ? `scale(${1 + currentVolume * 0.2})` : undefined,
            boxShadow: isListening && currentVolume > 0.1 ? `0 0 ${40 + currentVolume * 60}px hsl(var(--primary) / ${0.4 + currentVolume * 0.4})` : undefined
          }}
        >
          <div className={cn(
            "absolute -inset-4 rounded-full opacity-50",
            "bg-gradient-to-br from-primary/20 via-primary/10 to-transparent",
            "transition-all duration-300",
            orbState === 'listening' && "animate-glow-pulse",
            orbState === 'speaking' && "animate-ripple-wave",
            orbState === 'thinking' && "animate-glow-pulse"
          )} />
          <div className={cn(
            "absolute inset-2 rounded-full",
            "bg-gradient-to-br from-primary/40 via-primary/30 to-primary/20",
            "transition-all duration-500",
            orbState === 'listening' && "animate-glow-pulse",
            orbState === 'speaking' && "animate-ripple-wave animation-delay-150",
            orbState === 'thinking' && "animate-glow-pulse"
          )} />
          <div className={cn(
            "absolute inset-8 rounded-full",
            "bg-gradient-to-br from-background/20 to-transparent",
            "backdrop-blur-sm border border-primary/20",
            "transition-all duration-300",
            orbState !== 'idle' && "animate-glow-pulse"
          )} />
          {isSpeaking && (
            <>
              <div className="absolute inset-0 rounded-full bg-primary/20 animate-ripple-wave" />
              <div className="absolute inset-4 rounded-full bg-primary/15 animate-ripple-wave animation-delay-150" />
              <div className="absolute inset-8 rounded-full bg-primary/10 animate-ripple-wave animation-delay-300" />
              <div className="absolute inset-12 rounded-full bg-primary/5 animate-ripple-wave animation-delay-450" />
            </>
          )}
          {isThinking && (
            <>
              <div className="absolute inset-6 rounded-full border-2 border-primary/30 border-t-transparent animate-spin" />
              <div className="absolute inset-10 rounded-full border-2 border-primary/20 border-b-transparent animate-spin animation-delay-150" />
            </>
          )}
          {isListening && (
            <div
              className={cn(
                "absolute inset-12 rounded-full bg-background/30 transition-all duration-100",
                audioData.isActive && "animate-glow-pulse"
              )}
              style={{
                opacity: 0.3 + currentVolume * 0.7,
                transform: `scale(${1 + currentVolume * 0.5})`
              }}
            />
          )}
          <div className="absolute inset-0 rounded-full bg-primary/0 group-hover:bg-primary/10 transition-all duration-300" />
        </div>
      </div>
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-light text-foreground">
          {orbState === 'listening' && "I'm listening..."}
          {orbState === 'thinking' && "Thinking..."}
          {orbState === 'speaking' && "Speaking..."}
          {orbState === 'idle' && "Hi, I’m HERA Voice Bot."}
        </h2>
        <p className="text-muted-foreground max-w-md">
          {orbState === 'idle' && "Tap to start. Avoid sharing sensitive info."}
          {orbState === 'listening' && "Go ahead, I'm all ears."}
          {orbState === 'thinking' && "Give me a moment to prepare a reply."}
          {orbState === 'speaking' && "Let me respond to that."}
        </p>
      </div>
    </div>
  );
}; 