"use client";

import { PlayIcon, StopIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import { startTransition, use, useActionState, useState } from "react";

import { saveVoiceAction } from "@/app/(site)/actions";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Progress } from "@/components/ui/progress/progress";
import { RadioCard } from "@/components/ui/radio-group/radio-card";
import { RadioGroup } from "@/components/ui/radio-group/radio-group";
import { useVoicePreview } from "@/hooks/use-voice-preview";
import type { ApiResponse } from "@/lib/types/api";
import type { VoiceSettings as VoiceSettingsData } from "@/lib/types/settings";

// The voice section: the voices offered, each with a sample to play when it
// has one (with a bar, always shown so nothing moves, filling as it plays),
// the user's saved voice selected, and Save. A voice the API no longer offers
// (`invalid_voice`) reloads the list and goes back to the saved voice. A
// change applies from the next call.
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
        <form
            className="space-y-6"
            onSubmit={(event) => {
                // Submitted by hand rather than through `action`, because
                // React resets a form after its action, which sends the radio
                // group back to the voice it started with.
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                startTransition(() => formAction(data));
            }}
        >
            <RadioGroup
                name="voice"
                aria-label="Reviewer voice"
                value={selected}
                onChange={setChosen}
            >
                {loaded.data.voices.map((voice) => {
                    const isPlaying = preview.playingId === voice.id;
                    const canPreview =
                        voice.preview_url !== null &&
                        !preview.failed.includes(voice.id);
                    return (
                        <div key={voice.id} className="relative">
                            <RadioCard
                                value={voice.id}
                                title={voice.name}
                                description={voice.description}
                                className={cn(canPreview && "pe-14 pb-8")}
                            />
                            {canPreview && (
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`${isPlaying ? "Stop" : "Play"} a sample of ${voice.name}`}
                                    onPress={() => preview.toggle(voice)}
                                    className="absolute top-3 right-3"
                                >
                                    {isPlaying ? (
                                        <StopIcon aria-hidden="true" />
                                    ) : (
                                        <PlayIcon aria-hidden="true" />
                                    )}
                                </Button>
                            )}
                            {canPreview && (
                                <Progress
                                    value={isPlaying ? preview.progress : 0}
                                    aria-label={`${voice.name} sample played`}
                                    className="pointer-events-none absolute inset-x-4 bottom-3"
                                />
                            )}
                        </div>
                    );
                })}
            </RadioGroup>
            {state?.message && (
                <Alert variant="destructive">
                    <AlertDescription>{state.message}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-muted-foreground">
                    Applies from your next call.
                </p>
                <div className="flex items-center gap-3">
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
            </div>
        </form>
    );
};

export { VoiceSettings };
