import React, { useEffect, useState, useRef } from "react";
import { VoiceOrb } from "@/components/VoiceOrb";
import { VoiceControls } from "@/components/VoiceControls";
import { ConversationDisplay } from "@/components/ConversationDisplay";
import { SettingsModal } from "@/components/SettingsModal";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Languages, ChevronDown, Volume2, Settings } from "lucide-react";
import { useOpenAIRealtime } from "@/hooks/useOpenAIRealtime";
import { useNewModelWS } from "@/hooks/useNewModelWS";
import { useCartesiaTTS } from "@/hooks/useCartesiaTTS";
import { useVAPIAssistant, type VAPIMode } from "@/hooks/useVAPIAssistant";
import type { VoiceMode } from "@/constants/cartesiaVoices";
import { loadSettings } from "@/lib/settingsStorage";
import {
    fetchCartesiaVoices,
    getVoiceIdByPreferences,
} from "@/lib/cartesiaVoiceApi";
import type { CartesiaVoice } from "@/types/settings";

const Index = () => {
    const [isActive, setIsActive] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isThinking, setIsThinking] = useState(false);
    const [transcript, setTranscript] = useState("");
    const [response, setResponse] = useState("");
    const [language, setLanguage] = useState<"en" | "id">("en");
    const [provider, setProvider] = useState<"chatgpt" | "newmodel" | "vapi">("chatgpt");
    const [newMode, setNewMode] = useState<"text" | "speech">("speech");
    const [textInput, setTextInput] = useState("");
    const [advancedMode, setAdvancedMode] = useState<"inbound" | "outbound">(
        "inbound",
    );
    const [outboundType, setOutboundType] = useState<"telesales" | "relation">(
        "telesales",
    );
    const [ttsProvider, setTtsProvider] = useState<"openai" | "cartesia">(
        "openai",
    );
    const [vapiMode, setVapiMode] = useState<VAPIMode>("inbound");
    const [fullResponseText, setFullResponseText] = useState("");

    // Test TTS Modal States
    const [testTTSOpen, setTestTTSOpen] = useState(false);
    const [testText, setTestText] = useState(
        "Halo! Selamat datang di CBN Customer Care. Saya akan membantu Anda hari ini.",
    );
    const [isTestSpeaking, setIsTestSpeaking] = useState(false);

    // Settings Modal State
    const [settingsOpen, setSettingsOpen] = useState(false);

    // Voice settings from localStorage
    const [cartesiaVoices, setCartesiaVoices] = useState<CartesiaVoice[]>([]);
    const [selectedVoiceIds, setSelectedVoiceIds] = useState<
        Record<string, string>
    >({});

    // Use ref to track response text synchronously for Cartesia
    const responseTextRef = useRef("");

    const ui = {
        prototypePill: language === "id" ? "Prototipe" : "Prototype",
        subTagline:
            language === "id"
                ? "Pratinjau • Belum dilatih dengan CCSEI"
                : "Preview • Not trained with CCSEI",
        disclaimer:
            language === "id"
                ? "Catatan: Ini adalah prototipe dan belum dilatih dengan data CCSEI. Hasil dapat belum lengkap atau akurat."
                : "Note: This is a prototype and is not trained with CCSEI data yet. Responses may be incomplete or inaccurate.",
        footerNote:
            language === "id"
                ? "Prototipe awal • Jangan bagikan informasi sensitif."
                : "Early prototype • Please avoid sharing sensitive information.",
        brandName: "HERA Voice Bot",
        listeningText: language === "id" ? "Mendengarkan…" : "Listening…",
    };

    // Load settings and prepare voice IDs on mount
    useEffect(() => {
        const loadVoiceSettings = async () => {
            const settings = loadSettings();

            // Load Cartesia voices if API key is available
            if (import.meta.env.VITE_CARTESIA_API_KEY) {
                try {
                    const voices = await fetchCartesiaVoices(
                        import.meta.env.VITE_CARTESIA_API_KEY,
                    );
                    setCartesiaVoices(voices);

                    // Generate voice IDs based on settings
                    const voiceIds: Record<string, string> = {};

                    const inboundId = getVoiceIdByPreferences(
                        voices,
                        settings.cartesia.inbound.gender,
                        settings.cartesia.inbound.category,
                    );
                    if (inboundId) voiceIds.inbound = inboundId;

                    const telesalesId = getVoiceIdByPreferences(
                        voices,
                        settings.cartesia.telesales.gender,
                        settings.cartesia.telesales.category,
                    );
                    if (telesalesId) voiceIds.telesales = telesalesId;

                    const relationId = getVoiceIdByPreferences(
                        voices,
                        settings.cartesia.relation.gender,
                        settings.cartesia.relation.category,
                    );
                    if (relationId) voiceIds.relation = relationId;

                    setSelectedVoiceIds(voiceIds);
                    console.log("📝 Loaded Cartesia voice IDs:", voiceIds);
                } catch (error) {
                    console.error("Failed to load Cartesia voices:", error);
                }
            }
        };

        loadVoiceSettings();
    }, []);

    const useOpenAI =
        provider === "chatgpt" &&
        language === "en" &&
        !!import.meta.env.VITE_OPENAI_API_KEY;

    // Get current voice settings
    const settings = loadSettings();
    const currentOpenAIVoice =
        advancedMode === "inbound"
            ? settings.openai.inbound
            : outboundType === "telesales"
              ? settings.openai.telesales
              : settings.openai.relation;

    const currentCartesiaVoiceId =
        advancedMode === "inbound"
            ? selectedVoiceIds.inbound
            : outboundType === "telesales"
              ? selectedVoiceIds.telesales
              : selectedVoiceIds.relation;

    const openai = useOpenAIRealtime({
        apiKey: import.meta.env.VITE_OPENAI_API_KEY || "",
        mode: advancedMode,
        outboundType: outboundType,
        voice: currentOpenAIVoice,
        textOnlyMode: ttsProvider === "cartesia", // Disable OpenAI TTS when using Cartesia
        onTranscript: (text) => setTranscript(text),
        onResponse: (text) => {
            setResponse((prev) => prev + text);
            setFullResponseText((prev) => prev + text);

            // Accumulate in ref synchronously for Cartesia
            responseTextRef.current += text;

            // Only set speaking if using OpenAI TTS
            if (ttsProvider === "openai") {
                setIsSpeaking(true);
            }
        },
        onResponseComplete: () => {
            // When OpenAI response is complete (text-only mode), send to Cartesia
            if (ttsProvider === "cartesia" && responseTextRef.current.trim()) {
                cartesia.speak(responseTextRef.current);
            }
        },
        onThinkingChange: (thinking) => {
            setIsThinking(thinking);
            if (thinking) {
                setIsSpeaking(false);
                setIsListening(false);
                // Reset response text when new thinking starts
                setFullResponseText("");
                responseTextRef.current = "";
            }
        },
        onPlaybackStart: () => {
            setIsThinking(false);
            // Only set speaking for OpenAI TTS
            if (ttsProvider === "openai") {
                setIsSpeaking(true);
            }
        },
        onPlaybackDone: () => {
            // Only handle playback done for OpenAI TTS
            if (ttsProvider === "openai") {
                setIsSpeaking(false);
                if (isActive) setIsListening(true);
            }
        },
        onError: () => setIsThinking(false),
    });

    const newModel = useNewModelWS({
        mode: newMode,
        agentMode: advancedMode,
        outboundType: outboundType,
        onTranscript: (t) => setTranscript(t),
        onWaitingChange: (w) => {
            setIsThinking(w);
            if (w) {
                setIsListening(false);
                setIsSpeaking(false);
            } else {
                if (isActive && newMode === "speech") setIsListening(true);
            }
        },
        onPlaybackStart: () => {
            setIsThinking(false);
            setIsSpeaking(true);
        },
        onPlaybackDone: () => {
            setIsSpeaking(false);
            if (isActive && newMode === "speech") setIsListening(true);
        },
        onError: () => setIsThinking(false),
    });

    // Cartesia TTS hook - determine voice mode based on advanced mode
    const cartesiaMode: VoiceMode =
        advancedMode === "inbound" ? "inbound" : outboundType;

    const cartesia = useCartesiaTTS({
        apiKey: import.meta.env.VITE_CARTESIA_API_KEY || "",
        mode: cartesiaMode,
        voiceId: currentCartesiaVoiceId,
        onPlaybackStart: () => {
            setIsThinking(false);
            setIsSpeaking(true);
        },
        onPlaybackDone: () => {
            setIsSpeaking(false);
            // Clear AI speaking state in OpenAI to allow new user input
            if (ttsProvider === "cartesia") {
                openai.clearAISpeakingState();
            }
            if (isActive) setIsListening(true);
        },
        onError: (error) => {
            console.error("❌ Cartesia:", error.message || error);
            setIsThinking(false);
            setIsSpeaking(false);
            // Clear AI speaking state on error too
            if (ttsProvider === "cartesia") {
                openai.clearAISpeakingState();
            }
        },
    });

    // Separate Cartesia TTS instance for testing
    const cartesiaTest = useCartesiaTTS({
        apiKey: import.meta.env.VITE_CARTESIA_API_KEY || "",
        mode: cartesiaMode,
        voiceId: currentCartesiaVoiceId,
        onPlaybackStart: () => {
            setIsTestSpeaking(true);
        },
        onPlaybackDone: () => {
            setIsTestSpeaking(false);
        },
        onError: (error) => {
            console.error("❌ Cartesia Test:", error.message || error);
            setIsTestSpeaking(false);
        },
    });

    // VAPI Assistant hook
    const vapi = useVAPIAssistant({
        mode: vapiMode,
        onTranscript: (text, _isFinal, role) => {
            if (role === 'user') {
                // Show partial transcripts immediately for responsiveness
                setTranscript(text);
            } else if (role === 'assistant') {
                // Show assistant response
                setResponse(text);
            }
        },
        onCallStart: () => {
            console.log('[VAPI] Call started - ready to listen');
            setIsThinking(false);
            setIsListening(true);
            setTranscript(""); // Clear any old transcript
            setResponse(""); // Clear any old response
        },
        onCallEnd: () => {
            console.log('[VAPI] Call ended');
            setIsActive(false);
            setIsListening(false);
            setIsSpeaking(false);
            setIsThinking(false);
        },
        onSpeechStart: () => {
            setIsSpeaking(true);
            setIsListening(false);
            setIsThinking(false);
        },
        onSpeechEnd: () => {
            setIsSpeaking(false);
            if (isActive) setIsListening(true);
        },
        onUserSpeechStart: () => {
            // User started speaking - give visual feedback
            if (!isSpeaking && isListening) {
                console.log('[VAPI] User speaking detected');
            }
        },
        onThinkingStart: () => {
            // AI is processing user input
            console.log('[VAPI] AI thinking started');
            setIsThinking(true);
            setIsListening(false);
        },
        onThinkingEnd: () => {
            // AI is about to respond
            console.log('[VAPI] AI thinking ended');
            setIsThinking(false);
        },
        onError: (error) => {
            console.error('[VAPI] Error:', error);
            setIsThinking(false);
        },
    });

    useEffect(() => {
        if (!isActive) {
            setTranscript("");
            setResponse("");
            setIsThinking(false);
            setIsSpeaking(false);
            setIsListening(false);
            responseTextRef.current = "";
        }
    }, [isActive]);

    // Reset chat UUID when switching between inbound/outbound modes
    const prevModeRef = useRef(advancedMode);
    const resetUuidRef = useRef<(() => void) | null>(null);
    resetUuidRef.current = () => {
        if (provider === "newmodel") {
            newModel.resetChatUuid();
        }
    };

    useEffect(() => {
        if (prevModeRef.current !== advancedMode && resetUuidRef.current) {
            resetUuidRef.current();
            prevModeRef.current = advancedMode;
        }
    }, [advancedMode]);

    const handleToggle = async () => {
        if (isActive) {
            setIsActive(false);
            if (provider === "chatgpt") {
                openai.disconnect();
                if (ttsProvider === "cartesia") {
                    cartesia.disconnect();
                }
            } else if (provider === "vapi") {
                vapi.stopCall();
            } else {
                newModel.disconnect();
            }
            setIsThinking(false);
            setIsSpeaking(false);
            setIsListening(false);
            setResponse("");
            setTranscript("");
            setFullResponseText("");
            responseTextRef.current = "";
        } else {
            setIsActive(true);
            setTranscript("");
            setResponse("");
            setFullResponseText("");
            responseTextRef.current = "";
            setIsThinking(false);
            setIsSpeaking(false);
            if (provider === "chatgpt") {
                await openai.connect();
                if (ttsProvider === "cartesia") {
                    await cartesia.connect();
                }
                await openai.startStreaming();
                setIsListening(true);
            } else if (provider === "vapi") {
                // Don't set isThinking here - let onCallStart handle the state
                // This prevents the "thinking" indicator from showing during connection
                await vapi.startCall();
            } else {
                await newModel.connect();
                if (newMode === "speech") {
                    await newModel.startStreamingMic();
                    setIsListening(true);
                    setTranscript(ui.listeningText);
                }
            }
        }
    };

    const sendTextToNewModel = () => {
        if (!textInput.trim()) return;
        setTranscript(textInput.trim());
        setResponse("");

        // Add prefix for outbound mode to track demo usage on server
        const messageText =
            advancedMode === "outbound"
                ? `SYSTEM_OUTBOUND_DEMO ${outboundType === "telesales" ? "TELESALES" : "CUSTOMER"} ${textInput.trim()}`
                : textInput.trim();

        newModel.sendText(messageText);
        setTextInput("");
    };

    const handleTestTTS = async () => {
        if (!testText.trim()) return;
        if (isTestSpeaking) return; // Prevent multiple clicks

        // Connect if not already connected
        await cartesiaTest.connect();

        // Speak the test text
        cartesiaTest.speak(testText);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
            <div className="absolute top-4 right-4 flex items-center gap-2">
                <div className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/40 dark:text-amber-100">
                    {ui.prototypePill}
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSettingsOpen(true)}
                    disabled={isActive}
                    className="flex items-center space-x-2"
                >
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLanguage(language === "en" ? "id" : "en")}
                    disabled={isActive}
                    className="flex items-center space-x-2"
                >
                    <Languages className="h-4 w-4" />
                    <span>{language === "en" ? "EN" : "ID"}</span>
                </Button>
                <Button
                    variant={provider === "chatgpt" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setProvider("chatgpt")}
                    disabled={isActive}
                >
                    Advance Model
                </Button>
                <Button
                    variant={provider === "newmodel" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setProvider("newmodel")}
                    disabled={isActive}
                >
                    Basic Model
                </Button>
                {(provider === "chatgpt" || provider === "vapi") && (
                    <>
                        {provider === "chatgpt" && (
                            <>
                                <Button
                                    variant={
                                        advancedMode === "inbound"
                                            ? "default"
                                            : "outline"
                                    }
                                    size="sm"
                                    onClick={() => setAdvancedMode("inbound")}
                                    disabled={isActive}
                                >
                                    Inbound
                                </Button>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant={
                                                advancedMode === "outbound"
                                                    ? "default"
                                                    : "outline"
                                            }
                                            size="sm"
                                            disabled={isActive}
                                            className="flex items-center gap-1"
                                        >
                                            Outbound
                                            {advancedMode === "outbound" &&
                                                ` (${outboundType === "telesales" ? "Telesales" : "Customer Relation"})`}
                                            <ChevronDown className="h-3 w-3" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <DropdownMenuItem
                                            onClick={() => {
                                                setAdvancedMode("outbound");
                                                setOutboundType("telesales");
                                            }}
                                        >
                                            Telesales
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            onClick={() => {
                                                setAdvancedMode("outbound");
                                                setOutboundType("relation");
                                            }}
                                        >
                                            Customer Relation
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </>
                        )}
                        {provider === "vapi" && (
                            <>
                                <Button
                                    variant={
                                        vapiMode === "inbound" ? "default" : "outline"
                                    }
                                    size="sm"
                                    onClick={() => setVapiMode("inbound")}
                                    disabled={isActive}
                                >
                                    Inbound
                                </Button>
                                <Button
                                    variant={
                                        vapiMode === "outbound" ? "default" : "outline"
                                    }
                                    size="sm"
                                    onClick={() => setVapiMode("outbound")}
                                    disabled={isActive || !import.meta.env.VITE_VAPI_OUTBOUND_ASSISTANT_ID}
                                    title={!import.meta.env.VITE_VAPI_OUTBOUND_ASSISTANT_ID ? "Outbound Assistant ID not configured" : ""}
                                >
                                    Outbound
                                </Button>
                            </>
                        )}
                        <div className="h-4 w-px bg-gray-300 dark:bg-gray-600" />
                        <span className="text-xs text-muted-foreground">
                            Model:
                        </span>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={isActive}
                                    className="flex items-center gap-1"
                                >
                                    {provider === "vapi"
                                        ? "Model 3"
                                        : ttsProvider === "openai"
                                          ? "Model 1"
                                          : "Model 2"}
                                    <ChevronDown className="h-3 w-3" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuItem
                                    onClick={() => {
                                        setProvider("chatgpt");
                                        setTtsProvider("openai");
                                    }}
                                >
                                    Model 1
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => {
                                        setProvider("chatgpt");
                                        setTtsProvider("cartesia");
                                    }}
                                >
                                    Model 2
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => setProvider("vapi")}
                                >
                                    Model 3 (VAPI)
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <Dialog
                            open={testTTSOpen}
                            onOpenChange={setTestTTSOpen}
                        >
                            <DialogTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/30"
                                >
                                    <Volume2 className="h-4 w-4" />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-[500px]">
                                <DialogHeader>
                                    <DialogTitle>Test Cartesia TTS</DialogTitle>
                                    <DialogDescription>
                                        Enter custom text to test the Cartesia
                                        Text-to-Speech with {cartesiaMode} voice
                                        mode.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4 py-4">
                                    <div className="space-y-2">
                                        <label
                                            htmlFor="test-text"
                                            className="text-sm font-medium"
                                        >
                                            Text to Speech
                                        </label>
                                        <Textarea
                                            id="test-text"
                                            placeholder="Enter text to convert to speech..."
                                            value={testText}
                                            onChange={(e) =>
                                                setTestText(e.target.value)
                                            }
                                            rows={6}
                                            className="resize-none"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <span>
                                            Voice Mode:{" "}
                                            <strong>{cartesiaMode}</strong>
                                        </span>
                                        <span>•</span>
                                        <span>
                                            Model: <strong>sonic-3</strong>
                                        </span>
                                    </div>
                                    <Button
                                        onClick={handleTestTTS}
                                        disabled={
                                            !testText.trim() || isTestSpeaking
                                        }
                                        className="w-full"
                                    >
                                        {isTestSpeaking ? (
                                            <>
                                                <Volume2 className="mr-2 h-4 w-4 animate-pulse" />
                                                Speaking...
                                            </>
                                        ) : (
                                            <>
                                                <Volume2 className="mr-2 h-4 w-4" />
                                                Speak Text
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </DialogContent>
                        </Dialog>
                    </>
                )}
                {provider === "newmodel" && (
                    <>
                        <Button
                            variant={
                                advancedMode === "inbound"
                                    ? "default"
                                    : "outline"
                            }
                            size="sm"
                            onClick={() => setAdvancedMode("inbound")}
                            disabled={isActive}
                        >
                            Inbound
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant={
                                        advancedMode === "outbound"
                                            ? "default"
                                            : "outline"
                                    }
                                    size="sm"
                                    disabled={isActive}
                                    className="flex items-center gap-1"
                                >
                                    Outbound
                                    {advancedMode === "outbound" &&
                                        ` (${outboundType === "telesales" ? "Telesales" : "Customer Relation"})`}
                                    <ChevronDown className="h-3 w-3" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                                <DropdownMenuItem
                                    onClick={() => {
                                        setAdvancedMode("outbound");
                                        setOutboundType("telesales");
                                    }}
                                >
                                    Telesales
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onClick={() => {
                                        setAdvancedMode("outbound");
                                        setOutboundType("relation");
                                    }}
                                >
                                    Customer Relation
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <div className="h-4 w-px bg-gray-300 dark:bg-gray-600" />
                        <Button
                            variant={
                                newMode === "speech" ? "default" : "outline"
                            }
                            size="sm"
                            onClick={() => setNewMode("speech")}
                            disabled={isActive}
                        >
                            Streaming
                        </Button>
                        <Button
                            variant={newMode === "text" ? "default" : "outline"}
                            size="sm"
                            onClick={() => setNewMode("text")}
                            disabled={isActive}
                        >
                            Text
                        </Button>
                    </>
                )}
            </div>
            <header className="pt-8 pb-3">
                <div className="container mx-auto px-4">
                    <div className="flex items-center justify-start space-x-3 mb-1">
                        <img
                            src="/HERA H.svg"
                            alt="HERA Logo"
                            className="w-8 h-8"
                        />
                        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-blue-600 to-blue-800 bg-clip-text text-transparent">
                            {ui.brandName}
                        </h1>
                    </div>
                    <p className="text-sm text-muted-foreground uppercase tracking-wider text-left">
                        Human Touch. High Tech.
                    </p>
                    <p className="text-[12px] mt-1 text-amber-700 dark:text-amber-300 text-center">
                        {ui.subTagline}
                    </p>
                </div>
            </header>
            <div className="container mx-auto px-4">
                <div className="mx-auto max-w-2xl">
                    <div className="rounded-xl border border-amber-300/60 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100 px-4 py-3 text-sm flex items-start gap-3">
                        <span className="mt-0.5">⚠️</span>
                        <p className="leading-relaxed">{ui.disclaimer}</p>
                    </div>
                </div>
            </div>
            <main className="container mx-auto px-4 py-6">
                <div className="flex flex-col items-center justify-center space-y-6 min-h-[calc(100vh-300px)]">
                    <VoiceOrb
                        isListening={isListening}
                        isSpeaking={isSpeaking}
                        isThinking={isThinking}
                        isIdle={!isActive}
                        onClick={handleToggle}
                        volume={0}
                    />
                    <VoiceControls
                        isActive={isActive}
                        onToggle={handleToggle}
                    />
                    {provider === "newmodel" && newMode === "text" && (
                        <div className="w-full max-w-2xl flex items-center gap-2">
                            <textarea
                                className="w-full border rounded-md p-3 text-sm h-24"
                                placeholder={
                                    language === "id"
                                        ? "Ketik pesan…"
                                        : "Type a message…"
                                }
                                value={textInput}
                                onChange={(e) => setTextInput(e.target.value)}
                                disabled={!isActive}
                            />
                            <Button
                                onClick={sendTextToNewModel}
                                disabled={!isActive || !textInput.trim()}
                            >
                                Send
                            </Button>
                        </div>
                    )}
                    <ConversationDisplay
                        transcript={
                            transcript || (isListening ? ui.listeningText : "")
                        }
                        response={response}
                        isListening={isListening}
                        isSpeaking={isSpeaking}
                        isThinking={isThinking}
                    />
                </div>
            </main>
            <footer className="container mx-auto px-4 pb-6">
                <div className="max-w-2xl mx-auto text-center text-xs text-muted-foreground">
                    {ui.footerNote}
                </div>
            </footer>

            {/* Settings Modal */}
            <SettingsModal
                open={settingsOpen}
                onOpenChange={setSettingsOpen}
                cartesiaApiKey={import.meta.env.VITE_CARTESIA_API_KEY}
            />
        </div>
    );
};

export default Index;
