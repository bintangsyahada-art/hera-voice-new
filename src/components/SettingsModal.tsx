import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type {
  VoiceSettings,
  OpenAIVoice,
  CartesiaGender,
  CartesiaCategory,
  CartesiaVoice,
  VAPIVoiceGender,
} from '@/types/settings';
import { DEFAULT_SETTINGS } from '@/types/settings';
import { loadSettings, saveSettings } from '@/lib/settingsStorage';
import { fetchCartesiaVoices } from '@/lib/cartesiaVoiceApi';
import { Loader2 } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cartesiaApiKey?: string;
}

const OPENAI_VOICES: OpenAIVoice[] = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];
const CARTESIA_GENDERS: CartesiaGender[] = ['feminine', 'masculine', 'gender_neutral'];
const CARTESIA_CATEGORIES: CartesiaCategory[] = ['professional', 'character', 'news', 'anime'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onOpenChange,
  cartesiaApiKey,
}) => {
  const [settings, setSettings] = useState<VoiceSettings>(DEFAULT_SETTINGS);
  const [cartesiaVoices, setCartesiaVoices] = useState<CartesiaVoice[]>([]);
  const [isLoadingVoices, setIsLoadingVoices] = useState(false);
  const [voicesError, setVoicesError] = useState<string | null>(null);

  // Load settings from localStorage on mount
  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
  }, []);

  // Fetch Cartesia voices when modal opens
  useEffect(() => {
    if (open && cartesiaApiKey && cartesiaVoices.length === 0) {
      loadCartesiaVoices();
    }
  }, [open, cartesiaApiKey]);

  const loadCartesiaVoices = async () => {
    if (!cartesiaApiKey) {
      setVoicesError('Cartesia API key not configured');
      return;
    }

    setIsLoadingVoices(true);
    setVoicesError(null);

    try {
      const voices = await fetchCartesiaVoices(cartesiaApiKey);
      setCartesiaVoices(voices);
      console.log(`Loaded ${voices.length} Cartesia voices`);
    } catch (error) {
      console.error('Failed to load Cartesia voices:', error);
      setVoicesError('Failed to load voices. Check API key.');
    } finally {
      setIsLoadingVoices(false);
    }
  };

  const handleSave = () => {
    saveSettings(settings);
    onOpenChange(false);
    // Reload page to apply settings
    window.location.reload();
  };

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Configuration</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="model1" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="model1">Model 1 (OpenAI)</TabsTrigger>
            <TabsTrigger value="model2">Model 2 (Cartesia)</TabsTrigger>
            <TabsTrigger value="model3">Model 3 (VAPI)</TabsTrigger>
          </TabsList>

          {/* Model 1 (OpenAI) Settings */}
          <TabsContent value="model1" className="space-y-6 pt-4">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold mb-3">Voice Configuration</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  Select OpenAI voice for each use case
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="openai-inbound">Inbound Voice</Label>
                <Select
                  value={settings.openai.inbound}
                  onValueChange={(value: OpenAIVoice) =>
                    setSettings({
                      ...settings,
                      openai: { ...settings.openai, inbound: value },
                    })
                  }
                >
                  <SelectTrigger id="openai-inbound">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OPENAI_VOICES.map((voice) => (
                      <SelectItem key={voice} value={voice}>
                        {voice.charAt(0).toUpperCase() + voice.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="openai-telesales">Telesales Voice</Label>
                <Select
                  value={settings.openai.telesales}
                  onValueChange={(value: OpenAIVoice) =>
                    setSettings({
                      ...settings,
                      openai: { ...settings.openai, telesales: value },
                    })
                  }
                >
                  <SelectTrigger id="openai-telesales">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OPENAI_VOICES.map((voice) => (
                      <SelectItem key={voice} value={voice}>
                        {voice.charAt(0).toUpperCase() + voice.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="openai-relation">Customer Relation Voice</Label>
                <Select
                  value={settings.openai.relation}
                  onValueChange={(value: OpenAIVoice) =>
                    setSettings({
                      ...settings,
                      openai: { ...settings.openai, relation: value },
                    })
                  }
                >
                  <SelectTrigger id="openai-relation">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OPENAI_VOICES.map((voice) => (
                      <SelectItem key={voice} value={voice}>
                        {voice.charAt(0).toUpperCase() + voice.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </TabsContent>

          {/* Model 2 (Cartesia) Settings */}
          <TabsContent value="model2" className="space-y-6 pt-4">
            {isLoadingVoices ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
                <span className="ml-2 text-sm text-muted-foreground">
                  Loading voices...
                </span>
              </div>
            ) : voicesError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {voicesError}
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold mb-3">Voice Configuration</h3>
                  <p className="text-xs text-muted-foreground mb-4">
                    Select gender and category for each use case. Voice will be randomly
                    selected from matching options.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Language: <strong>Indonesian</strong> (default)
                    {cartesiaVoices.length > 0 && (
                      <> • {cartesiaVoices.length} voices available</>
                    )}
                  </p>
                </div>

                {/* Inbound */}
                <div className="space-y-3 rounded-lg border p-4">
                  <h4 className="text-sm font-medium">Inbound</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="cartesia-inbound-gender">Gender</Label>
                      <Select
                        value={settings.cartesia.inbound.gender}
                        onValueChange={(value: CartesiaGender) =>
                          setSettings({
                            ...settings,
                            cartesia: {
                              ...settings.cartesia,
                              inbound: { ...settings.cartesia.inbound, gender: value },
                            },
                          })
                        }
                      >
                        <SelectTrigger id="cartesia-inbound-gender">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CARTESIA_GENDERS.map((gender) => (
                            <SelectItem key={gender} value={gender}>
                              {gender.charAt(0).toUpperCase() + gender.slice(1).replace('_', ' ')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cartesia-inbound-category">Category</Label>
                      <Select
                        value={settings.cartesia.inbound.category}
                        onValueChange={(value: CartesiaCategory) =>
                          setSettings({
                            ...settings,
                            cartesia: {
                              ...settings.cartesia,
                              inbound: {
                                ...settings.cartesia.inbound,
                                category: value,
                              },
                            },
                          })
                        }
                      >
                        <SelectTrigger id="cartesia-inbound-category">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CARTESIA_CATEGORIES.map((category) => (
                            <SelectItem key={category} value={category}>
                              {category.charAt(0).toUpperCase() + category.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Telesales */}
                <div className="space-y-3 rounded-lg border p-4">
                  <h4 className="text-sm font-medium">Telesales</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="cartesia-telesales-gender">Gender</Label>
                      <Select
                        value={settings.cartesia.telesales.gender}
                        onValueChange={(value: CartesiaGender) =>
                          setSettings({
                            ...settings,
                            cartesia: {
                              ...settings.cartesia,
                              telesales: {
                                ...settings.cartesia.telesales,
                                gender: value,
                              },
                            },
                          })
                        }
                      >
                        <SelectTrigger id="cartesia-telesales-gender">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CARTESIA_GENDERS.map((gender) => (
                            <SelectItem key={gender} value={gender}>
                              {gender.charAt(0).toUpperCase() + gender.slice(1).replace('_', ' ')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cartesia-telesales-category">Category</Label>
                      <Select
                        value={settings.cartesia.telesales.category}
                        onValueChange={(value: CartesiaCategory) =>
                          setSettings({
                            ...settings,
                            cartesia: {
                              ...settings.cartesia,
                              telesales: {
                                ...settings.cartesia.telesales,
                                category: value,
                              },
                            },
                          })
                        }
                      >
                        <SelectTrigger id="cartesia-telesales-category">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CARTESIA_CATEGORIES.map((category) => (
                            <SelectItem key={category} value={category}>
                              {category.charAt(0).toUpperCase() + category.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Customer Relation */}
                <div className="space-y-3 rounded-lg border p-4">
                  <h4 className="text-sm font-medium">Customer Relation</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="cartesia-relation-gender">Gender</Label>
                      <Select
                        value={settings.cartesia.relation.gender}
                        onValueChange={(value: CartesiaGender) =>
                          setSettings({
                            ...settings,
                            cartesia: {
                              ...settings.cartesia,
                              relation: {
                                ...settings.cartesia.relation,
                                gender: value,
                              },
                            },
                          })
                        }
                      >
                        <SelectTrigger id="cartesia-relation-gender">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CARTESIA_GENDERS.map((gender) => (
                            <SelectItem key={gender} value={gender}>
                              {gender.charAt(0).toUpperCase() + gender.slice(1).replace('_', ' ')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cartesia-relation-category">Category</Label>
                      <Select
                        value={settings.cartesia.relation.category}
                        onValueChange={(value: CartesiaCategory) =>
                          setSettings({
                            ...settings,
                            cartesia: {
                              ...settings.cartesia,
                              relation: {
                                ...settings.cartesia.relation,
                                category: value,
                              },
                            },
                          })
                        }
                      >
                        <SelectTrigger id="cartesia-relation-category">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CARTESIA_CATEGORIES.map((category) => (
                            <SelectItem key={category} value={category}>
                              {category.charAt(0).toUpperCase() + category.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </TabsContent>

          {/* Model 3 (VAPI) Settings */}
          <TabsContent value="model3" className="space-y-6 pt-4">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold mb-3">VAPI Voice Configuration</h3>
                <p className="text-xs text-muted-foreground mb-2">
                  Select voice gender and adjust voice settings for VAPI.
                </p>
              </div>

              {/* Inbound Voice Settings */}
              <div className="space-y-4 rounded-lg border p-4">
                <h4 className="text-sm font-medium">Inbound Voice</h4>

                <div className="space-y-2">
                  <Label htmlFor="vapi-inbound-gender">Voice Gender</Label>
                  <Select
                    value={settings.vapi.inbound.gender}
                    onValueChange={(value: VAPIVoiceGender) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          inbound: { ...settings.vapi.inbound, gender: value },
                        },
                      })
                    }
                  >
                    <SelectTrigger id="vapi-inbound-gender">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="feminine">Feminine</SelectItem>
                      <SelectItem value="masculine">Masculine</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Stability: {settings.vapi.inbound.stability.toFixed(2)}</Label>
                  </div>
                  <Slider
                    value={[settings.vapi.inbound.stability]}
                    min={0}
                    max={1}
                    step={0.05}
                    onValueChange={([value]) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          inbound: { ...settings.vapi.inbound, stability: value },
                        },
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Lower = more expressive, Higher = more consistent
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Similarity Boost: {settings.vapi.inbound.similarityBoost.toFixed(2)}</Label>
                  </div>
                  <Slider
                    value={[settings.vapi.inbound.similarityBoost]}
                    min={0}
                    max={1}
                    step={0.05}
                    onValueChange={([value]) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          inbound: { ...settings.vapi.inbound, similarityBoost: value },
                        },
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Higher = more similar to original voice
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Style: {settings.vapi.inbound.style.toFixed(2)}</Label>
                  </div>
                  <Slider
                    value={[settings.vapi.inbound.style]}
                    min={0}
                    max={1}
                    step={0.05}
                    onValueChange={([value]) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          inbound: { ...settings.vapi.inbound, style: value },
                        },
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Higher = more expressive style
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Speaker Boost</Label>
                    <p className="text-xs text-muted-foreground">Enhance voice clarity</p>
                  </div>
                  <Switch
                    checked={settings.vapi.inbound.useSpeakerBoost}
                    onCheckedChange={(checked) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          inbound: { ...settings.vapi.inbound, useSpeakerBoost: checked },
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Outbound Voice Settings */}
              <div className="space-y-4 rounded-lg border p-4">
                <h4 className="text-sm font-medium">Outbound Voice</h4>

                <div className="space-y-2">
                  <Label htmlFor="vapi-outbound-gender">Voice Gender</Label>
                  <Select
                    value={settings.vapi.outbound.gender}
                    onValueChange={(value: VAPIVoiceGender) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          outbound: { ...settings.vapi.outbound, gender: value },
                        },
                      })
                    }
                  >
                    <SelectTrigger id="vapi-outbound-gender">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="feminine">Feminine</SelectItem>
                      <SelectItem value="masculine">Masculine</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Stability: {settings.vapi.outbound.stability.toFixed(2)}</Label>
                  </div>
                  <Slider
                    value={[settings.vapi.outbound.stability]}
                    min={0}
                    max={1}
                    step={0.05}
                    onValueChange={([value]) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          outbound: { ...settings.vapi.outbound, stability: value },
                        },
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Lower = more expressive, Higher = more consistent
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Similarity Boost: {settings.vapi.outbound.similarityBoost.toFixed(2)}</Label>
                  </div>
                  <Slider
                    value={[settings.vapi.outbound.similarityBoost]}
                    min={0}
                    max={1}
                    step={0.05}
                    onValueChange={([value]) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          outbound: { ...settings.vapi.outbound, similarityBoost: value },
                        },
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Higher = more similar to original voice
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label>Style: {settings.vapi.outbound.style.toFixed(2)}</Label>
                  </div>
                  <Slider
                    value={[settings.vapi.outbound.style]}
                    min={0}
                    max={1}
                    step={0.05}
                    onValueChange={([value]) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          outbound: { ...settings.vapi.outbound, style: value },
                        },
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Higher = more expressive style
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Speaker Boost</Label>
                    <p className="text-xs text-muted-foreground">Enhance voice clarity</p>
                  </div>
                  <Switch
                    checked={settings.vapi.outbound.useSpeakerBoost}
                    onCheckedChange={(checked) =>
                      setSettings({
                        ...settings,
                        vapi: {
                          ...settings.vapi,
                          outbound: { ...settings.vapi.outbound, useSpeakerBoost: checked },
                        },
                      })
                    }
                  />
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-between pt-4 border-t">
          <Button variant="outline" onClick={handleReset}>
            Reset to Defaults
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save Settings</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
