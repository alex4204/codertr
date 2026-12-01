"use client";

import { PlayIcon, StopIcon } from "@heroicons/react/24/outline";
import { use, useActionState, useState } from "react";

import { saveVoiceAction } from "@/app/(site)/actions";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { RadioCard } from "@/components/ui/radio-group/radio-card";
import { RadioGroup } from "@/components/ui/radio-group/radio-group";
import { useVoicePreview } from "@/hooks/use-voice-preview";
import type { ApiResponse } from "@/lib/types/api";
import type { VoiceSettings as VoiceSettingsData } from "@/lib/types/settings";

// The voice section: the voices offered, each with a sample to play when it
// has one, the user's saved voice selected, and Save. A voice the API no
// longer offers (`invalid_voice`) reloads the list and goes back to the saved
// voice. A change applies from the next call.
const VoiceSettings = ({
    settings,
    onReload,
}: {
    settings: Promise<ApiResponse<VoiceSettingsData>>;
    onReload: () => void;
}) => {
    const loaded = use(settings);
    const [chosen, setChosen] = useState<string | null>(null);
    const preview = useVoicePreview();
    const [state, formAction, isPending] = useActionState(
        async (...args: Parameters<typeof saveVoiceAction>) => {
            const result = await saveVoiceAction(...args);
            if (result?.isOutdated) {
                setChosen(null);
                onReload();
            }
            return result;
        },
        null,
    );

    if (!loaded.success)
        return (
            <Alert variant="destructive">
                <AlertDescription>{loaded.error.message}</AlertDescription>
            </Alert>
        );

    const saved = state?.voice ?? loaded.data.voice;
    const selected = chosen ?? saved;

    return (
        <form action={formAction} className="space-y-4">
            <RadioGroup
                name="voice"
                aria-label="Reviewer voice"
                value={selected}
                onChange={setChosen}
            >
                {loaded.data.voices.map((voice) => {
                    const isPlaying = preview.playingId === voice.id;
                    return (
                        <div key={voice.id} className="flex items-start gap-2">
                            <RadioCard
                                value={voice.id}
                                title={voice.name}
                                description={voice.description}
                                className="flex-1"
                            />
                            {voice.preview_url &&
                                !preview.failed.includes(voice.id) && (
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        aria-label={`${isPlaying ? "Stop" : "Play"} a sample of ${voice.name}`}
                                        onPress={() => preview.toggle(voice)}
                                    >
                                        {isPlaying ? (
                                            <StopIcon aria-hidden="true" />
                                        ) : (
                                            <PlayIcon aria-hidden="true" />
                                        )}
                                    </Button>
                                )}
                        </div>
                    );
                })}
            </RadioGroup>
            <p className="text-muted-foreground">
                Applies from your next call. A call in progress keeps its voice.
            </p>
            {state?.message && (
                <Alert variant="destructive">
                    <AlertDescription>{state.message}</AlertDescription>
                </Alert>
            )}
            <div className="flex items-center justify-end gap-3">
                {state?.voice && selected === saved && (
                    <p role="status" className="text-muted-foreground">
                        Saved.
                    </p>
                )}
                <Button
                    type="submit"
                    isDisabled={selected === saved}
                    isPending={isPending}
                >
                    {isPending ? "Saving…" : "Save"}
                </Button>
            </div>
        </form>
    );
};

export { VoiceSettings };
