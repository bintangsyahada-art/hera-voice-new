import { useCallback, useRef } from "react";
import {
    INBOUND_INSTRUCTIONS,
    getOutboundInstructions,
} from "@/constants/openaiPrompts";

type Mode = "text" | "speech";

interface UseNewModelWSProps {
    baseWsUrl?: string;
    mode: Mode;
    agentMode?: "inbound" | "outbound";
    outboundType?: "telesales" | "relation";
    onTranscript?: (text: string) => void;
    onWaitingChange?: (waiting: boolean) => void;
    onPlaybackStart?: () => void;
    onPlaybackDone?: () => void;
    onError?: (e: Error) => void;
}

function generateUUID() {
    return ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) =>
        (
            c ^
            (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))
        ).toString(16),
    );
}

export const useNewModelWS = ({
    baseWsUrl = import.meta.env.VITE_NEW_MODEL_WS_URL ||
        "ws://36.94.42.122:8888",
    mode,
    agentMode = "inbound",
    outboundType = "telesales",
    onTranscript,
    onWaitingChange,
    onPlaybackStart,
    onPlaybackDone,
    onError,
}: UseNewModelWSProps) => {
    const wsRef = useRef<WebSocket | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const micStreamRef = useRef<MediaStream | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const isConnectedRef = useRef(false);
    const isPlayingResponseRef = useRef(false);
    const isWaitingForResponseRef = useRef(false);
    const isStreamingAudioRef = useRef(false);
    const expectedPCMRef = useRef<{
        sampleRate: number;
        channels: number;
        samples: number;
    } | null>(null);
    const nextPlayTimeRef = useRef(0);
    const bufferQueueRef = useRef<AudioBuffer[]>([]);
    const rafRef = useRef<number | null>(null);
    const chatUuidRef = useRef<string | null>(null);

    const ensureAudioContext = () => {
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext ||
                (window as any).webkitAudioContext)();
        }
        return audioContextRef.current!;
    };

    const scheduleBuffers = useCallback(() => {
        const ac = audioContextRef.current;
        if (!ac) return;
        const scheduleAheadTime = 0.1;
        let scheduled = 0;
        while (
            bufferQueueRef.current.length > 0 &&
            nextPlayTimeRef.current < ac.currentTime + scheduleAheadTime
        ) {
            const buffer = bufferQueueRef.current.shift()!;
            const source = ac.createBufferSource();
            source.buffer = buffer;
            source.connect(ac.destination);
            const startTime = Math.max(nextPlayTimeRef.current, ac.currentTime);
            source.start(startTime);
            nextPlayTimeRef.current = startTime + buffer.duration;
            scheduled++;
            source.onended = () => {
                if (
                    bufferQueueRef.current.length === 0 &&
                    isStreamingAudioRef.current === false &&
                    isPlayingResponseRef.current
                ) {
                    isPlayingResponseRef.current = false;
                    if (onPlaybackDone) onPlaybackDone();
                }
            };
        }
        if (isPlayingResponseRef.current) {
            rafRef.current = requestAnimationFrame(scheduleBuffers);
        } else if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
    }, [onPlaybackDone]);

    const pcmStart = useCallback(async () => {
        const ac = ensureAudioContext();
        if (ac.state === "suspended") await ac.resume();
        isPlayingResponseRef.current = true;
        nextPlayTimeRef.current = ac.currentTime;
        if (onPlaybackStart) onPlaybackStart();
        scheduleBuffers();
    }, [onPlaybackStart, scheduleBuffers]);

    const pcmStop = useCallback(() => {
        isPlayingResponseRef.current = false;
        bufferQueueRef.current = [];
        expectedPCMRef.current = null;
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
    }, []);

    const addPCMChunk = useCallback(
        (
            u8: Uint8Array,
            sampleRate: number,
            channels: number,
            samples: number,
        ) => {
            const ac = ensureAudioContext();
            const audioBuffer = ac.createBuffer(channels, samples, sampleRate);
            const int16 = new Int16Array(u8.buffer);
            const float32 = new Float32Array(samples);
            for (let i = 0; i < samples; i++) float32[i] = int16[i] / 32768;
            audioBuffer.getChannelData(0).set(float32);
            bufferQueueRef.current.push(audioBuffer);
            if (isPlayingResponseRef.current) scheduleBuffers();
        },
        [scheduleBuffers],
    );

    const connect = useCallback(async () => {
        try {
            const chatUuid = generateUUID();
            chatUuidRef.current = chatUuid;
            const endpoint =
                mode === "speech"
                    ? `${baseWsUrl}/speech-ws`
                    : `${baseWsUrl}/text-ws`;
            const ws = new WebSocket(endpoint);
            wsRef.current = ws;
            ws.onopen = () => {
                isConnectedRef.current = true;
            };
            //     // Send system context to backend with agent mode configuration
            //     const systemPrompt =
            //         agentMode === "inbound"
            //             ? INBOUND_INSTRUCTIONS
            //             : getOutboundInstructions(outboundType);

            // ws.send(
            //     JSON.stringify({
            //         type: "system_context",
            //         agentMode,
            //         outboundType:
            //             agentMode === "outbound" ? outboundType : undefined,
            //         systemPrompt,
            //     }),
            //     );

            //     console.log(
            //         `📤 Sent system context: ${agentMode}${agentMode === "outbound" ? ` (${outboundType})` : ""}`,
            //     );
            // };
            ws.onmessage = async (event) => {
                if (typeof event.data === "string") {
                    if (event.data === "text_received") {
                        if (onWaitingChange) onWaitingChange(true);
                    } else if (event.data === "waiting_for_response") {
                        isWaitingForResponseRef.current = true;
                        if (onWaitingChange) onWaitingChange(true);
                    } else if (event.data === "response_timeout") {
                        isWaitingForResponseRef.current = false;
                        if (onWaitingChange) onWaitingChange(false);
                        pcmStop();
                    } else if (event.data === "stream_start") {
                        isWaitingForResponseRef.current = false;
                        isStreamingAudioRef.current = true;
                        await pcmStart();
                    } else if (event.data === "stream_end") {
                        isStreamingAudioRef.current = false;
                        pcmStop();
                        if (onWaitingChange) onWaitingChange(false);
                    } else if (event.data === "stream_error") {
                        isStreamingAudioRef.current = false;
                        pcmStop();
                        if (onWaitingChange) onWaitingChange(false);
                    } else if (event.data.startsWith("pcm_chunk:")) {
                        const parts = event.data.split(":");
                        if (parts.length === 4) {
                            expectedPCMRef.current = {
                                sampleRate: parseInt(parts[1]),
                                channels: parseInt(parts[2]),
                                samples: parseInt(parts[3]),
                            };
                        }
                    } else if (event.data === "voice_detected") {
                        if (onTranscript) onTranscript("Listening…");
                    } else if (event.data === "silence_detected") {
                    }
                } else if (event.data instanceof ArrayBuffer) {
                    if (expectedPCMRef.current && isStreamingAudioRef.current) {
                        addPCMChunk(
                            new Uint8Array(event.data),
                            expectedPCMRef.current.sampleRate,
                            expectedPCMRef.current.channels,
                            expectedPCMRef.current.samples,
                        );
                        expectedPCMRef.current = null;
                    }
                } else if (event.data instanceof Blob) {
                    if (expectedPCMRef.current && isStreamingAudioRef.current) {
                        const ab = await event.data.arrayBuffer();
                        addPCMChunk(
                            new Uint8Array(ab),
                            expectedPCMRef.current.sampleRate,
                            expectedPCMRef.current.channels,
                            expectedPCMRef.current.samples,
                        );
                        expectedPCMRef.current = null;
                    }
                }
            };
            ws.onerror = () => {
                if (onError) onError(new Error("WebSocket error"));
            };
            ws.onclose = () => {
                isConnectedRef.current = false;
                pcmStop();
            };
        } catch (e) {
            if (onError) onError(e as Error);
        }
    }, [
        baseWsUrl,
        mode,
        agentMode,
        outboundType,
        onError,
        onTranscript,
        onWaitingChange,
        pcmStart,
        pcmStop,
        addPCMChunk,
    ]);

    const startStreamingMic = useCallback(async () => {
        if (mode !== "speech") return;
        const ac = ensureAudioContext();
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                channelCount: 1,
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
            },
        });
        micStreamRef.current = stream;
        const source = ac.createMediaStreamSource(stream);
        const processor = ac.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;
        source.connect(processor);
        processor.connect(ac.destination);
        processor.onaudioprocess = (e) => {
            if (!isConnectedRef.current) return;
            if (isPlayingResponseRef.current || isWaitingForResponseRef.current)
                return;
            const input = e.inputBuffer.getChannelData(0);
            const pcm = new Int16Array(input.length);
            for (let i = 0; i < input.length; i++) {
                const s = Math.max(-1, Math.min(1, input[i]));
                pcm[i] = s < 0 ? s * 32768 : s * 32767;
            }
            const sr = ac.sampleRate;
            let data = pcm;
            if (sr !== 32000) {
                const ratio = sr / 32000;
                const target = Math.floor(pcm.length / ratio);
                const res = new Int16Array(target);
                for (let i = 0; i < target; i++) {
                    const idx = Math.floor(i * ratio);
                    res[i] = pcm[idx];
                }
                data = res;
            }
            const frameSize = 320;
            for (let i = 0; i + frameSize <= data.length; i += frameSize) {
                const frame = data.slice(i, i + frameSize);
                wsRef.current?.send(frame.buffer);
            }
        };
    }, [mode]);

    const sendText = useCallback(
        (text: string) => {
            if (mode !== "text") return;
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN)
                return;
            wsRef.current.send(
                JSON.stringify({
                    type: "text",
                    data: text,
                    uuid: chatUuidRef.current,
                }),
            );
            // onTranscript call removed to prevent showing system prefix in UI
            // Transcript is set manually in Index.tsx with clean user input
        },
        [mode, onTranscript],
    );

    const disconnect = useCallback(() => {
        try {
            wsRef.current?.close();
            wsRef.current = null;
        } catch {}
        if (processorRef.current) {
            try {
                processorRef.current.disconnect();
            } catch {}
            processorRef.current = null;
        }
        if (micStreamRef.current) {
            micStreamRef.current.getTracks().forEach((t) => t.stop());
            micStreamRef.current = null;
        }
        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        bufferQueueRef.current = [];
        expectedPCMRef.current = null;
        chatUuidRef.current = null;
        isConnectedRef.current = false;
        isPlayingResponseRef.current = false;
        isWaitingForResponseRef.current = false;
        isStreamingAudioRef.current = false;
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
    }, []);

    // Reset chat UUID when switching between inbound/outbound modes
    const resetChatUuid = useCallback(() => {
        chatUuidRef.current = generateUUID();
    }, []);

    return {
        connect,
        disconnect,
        startStreamingMic,
        sendText,
        resetChatUuid,
    };
};
