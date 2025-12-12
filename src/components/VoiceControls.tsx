import React from 'react';
import { Button } from '@/components/ui/button';
import { Square } from 'lucide-react';

interface VoiceControlsProps {
  isActive: boolean;
  onToggle: () => void;
}

export const VoiceControls: React.FC<VoiceControlsProps> = ({
  isActive,
  onToggle
}) => {
  return (
    <div className="flex items-center justify-center">
      <Button
        variant={isActive ? "destructive" : "default"}
        size="lg"
        className="rounded-full px-8 py-6 shadow-lg transition-all duration-200"
        onClick={onToggle}
      >
        {isActive ? (
          <>
            <Square className="h-6 w-6 mr-2" />
            Stop
          </>
        ) : (
          <>
            <Square className="h-6 w-6 mr-2" />
            Start
          </>
        )}
      </Button>
    </div>
  );
};