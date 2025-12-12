import { useRef, useEffect, useState } from "react";

export interface AudioVisualizationData {
  volume: number;
  frequencyData: number[];
  isActive: boolean;
}

export const useAudioVisualization = (isListening: boolean) => {
  const [audioData, setAudioData] = useState<AudioVisualizationData>({
    volume: 0,
    frequencyData: new Array(8).fill(0),
    isActive: false,
  });

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number>();

  const startVisualization = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const audioContext = new (window.AudioContext ||
        (window as any).webkitAudioContext)();
      audioContextRef.current = audioContext;
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.8;
      analyserRef.current = analyser;
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      const updateAudioData = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        const volume =
          dataArray.reduce((acc, val) => acc + val, 0) / dataArray.length / 255;
        const frequencyData = Array.from(dataArray.slice(0, 8)).map(
          (val) => val / 255
        );
        setAudioData({ volume, frequencyData, isActive: true });
        animationFrameRef.current = requestAnimationFrame(updateAudioData);
      };
      updateAudioData();
    } catch {
      setAudioData((prev) => ({ ...prev, isActive: false }));
    }
  };

  const stopVisualization = () => {
    if (animationFrameRef.current)
      cancelAnimationFrame(animationFrameRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setAudioData({
      volume: 0,
      frequencyData: new Array(8).fill(0),
      isActive: false,
    });
  };

  useEffect(() => {
    if (isListening) {
      startVisualization();
    } else {
      stopVisualization();
    }
    return () => {
      stopVisualization();
    };
  }, [isListening]);

  return audioData;
};
