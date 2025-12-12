import React from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { TypewriterText } from './TypewriterText';

interface ConversationDisplayProps {
  transcript: string;
  response: string;
  isListening: boolean;
  isSpeaking: boolean;
  isThinking: boolean;
}

export const ConversationDisplay: React.FC<ConversationDisplayProps> = ({
  transcript,
  response,
  isListening,
  isSpeaking,
  isThinking
}) => {
  if (!transcript && !response && !isListening && !isThinking) {
    return null;
  }
  return (
    <div className="w-full max-w-2xl space-y-4">
      {(transcript || isListening) && (
        <Card className={cn(
          "p-6 bg-card/80 backdrop-blur-sm border border-border/50",
          "shadow-lg hover:shadow-xl transition-all duration-300",
          "animate-fade-in transform hover:scale-[1.02]",
          isListening && "animate-glow-pulse ring-2 ring-primary/30"
        )}>
          <div className="flex items-start space-x-4">
            <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium shadow-lg">
              U
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex items-center space-x-2">
                <p className="text-sm font-semibold text-foreground">You</p>
                {isListening && (
                  <div className="flex space-x-1">
                    <div className="w-1 h-1 bg-primary rounded-full animate-audio-bar" />
                    <div className="w-1 h-1 bg-primary rounded-full animate-audio-bar animation-delay-150" />
                    <div className="w-1 h-1 bg-primary rounded-full animate-audio-bar animation-delay-300" />
                  </div>
                )}
              </div>
              <div className="text-muted-foreground leading-relaxed">
                {isListening ? (
                  <span className="text-primary animate-glow-pulse">Listening...</span>
                ) : (
                  <TypewriterText text={transcript} speed={30} />
                )}
              </div>
            </div>
          </div>
        </Card>
      )}
      {(isThinking || response || isSpeaking) && (
        <Card className={cn(
          "p-6 bg-card/80 backdrop-blur-sm border border-border/50",
          "shadow-lg hover:shadow-xl transition-all duration-300",
          "animate-fade-in transform hover:scale-[1.02]",
          (isSpeaking || isThinking) && "animate-glow-pulse ring-2 ring-primary/30"
        )}>
          <div className="flex items-start space-x-4">
            <div className="w-10 h-10 bg-gradient-to-br from-primary/20 to-primary/10 rounded-full flex items-center justify-center text-primary text-sm font-medium shadow-lg border border-primary/20">
              AI
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex items-center space-x-2">
                <p className="text-sm font-semibold text-foreground">HERA Voice Bot</p>
                {(isSpeaking || isThinking) && (
                  <div className="flex space-x-1">
                    <div className="w-1 h-1 bg-primary rounded-full animate-audio-bar" />
                    <div className="w-1 h-1 bg-primary rounded-full animate-audio-bar animation-delay-150" />
                    <div className="w-1 h-1 bg-primary rounded-full animate-audio-bar animation-delay-300" />
                  </div>
                )}
              </div>
              <div className="text-muted-foreground leading-relaxed min-h-[1.25rem]">
                {isThinking ? (
                  <span className="text-primary animate-pulse">Thinking…</span>
                ) : isSpeaking ? (
                  <span className="text-primary animate-glow-pulse">Speaking...</span>
                ) : (
                  <TypewriterText text={response} speed={40} />
                )}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};