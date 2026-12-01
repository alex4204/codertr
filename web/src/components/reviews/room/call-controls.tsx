"use client";

import {
    MicrophoneIcon,
    PhoneIcon,
    PhoneXMarkIcon,
} from "@heroicons/react/24/outline";

import { CallTimer } from "@/components/reviews/room/call-timer";
import { Button } from "@/components/ui/button/button";
import { LinkButton } from "@/components/ui/button/link-button";
import { Spinner } from "@/components/ui/spinner";
import { Toggle } from "@/components/ui/toggle/toggle";
import type { CallState } from "@/lib/types/realtime";

// The call's controls, like a video call's, beside the review's menu at the
// top of the room: Start before the call (only ever on the user's press),
// then the time left, Mute and End. On small screens the buttons keep their
// icons and the labels go to screen readers only. `startable` is false when
// this review's call has already started or ended elsewhere. The room shows
// the call's message.
const CallControls = ({
    state,
    startable,
    resultsHref,
    onStart,
    onToggleMute,
    onEnd,
}: {
    state: CallState;
    startable: boolean;
    resultsHref: string;
    onStart: () => void;
    onToggleMute: () => void;
    onEnd: () => void;
}) => {
    const { phase } = state;
    const busy = phase === "starting" || phase === "connecting";

    return (
        <div
            role="toolbar"
            aria-label="Call controls"
            className="flex flex-wrap items-center justify-end gap-2"
        >
            {phase === "live" ? (
                <>
                    {state.endsAt !== undefined && (
                        <CallTimer endsAt={state.endsAt} />
                    )}
                    <Toggle
                        variant="outline"
                        isSelected={state.muted}
                        onChange={onToggleMute}
                    >
                        <MicrophoneIcon aria-hidden="true" />
                        <span className="max-sm:sr-only">Mute</span>
                    </Toggle>
                    <Button variant="destructive" onPress={onEnd}>
                        <PhoneXMarkIcon aria-hidden="true" />
                        <span className="max-sm:sr-only">End review</span>
                    </Button>
                </>
            ) : phase === "ending" ? (
                <span
                    role="status"
                    className="flex items-center gap-2 p-1.5 text-sm"
                >
                    <Spinner aria-hidden="true" />
                    Ending the review and saving the summary…
                </span>
            ) : startable && phase !== "failed" ? (
                <Button isDisabled={busy} onPress={onStart}>
                    {busy ? (
                        <Spinner aria-hidden="true" />
                    ) : (
                        <PhoneIcon aria-hidden="true" />
                    )}
                    {phase === "connecting"
                        ? "Connecting…"
                        : phase === "starting"
                          ? "Starting…"
                          : "Start the review"}
                </Button>
            ) : (
                <>
                    <span className="p-1.5 text-sm text-muted-foreground">
                        This review&apos;s call has already started or ended.
                    </span>
                    <LinkButton variant="outline" href={resultsHref}>
                        See the results
                    </LinkButton>
                </>
            )}
        </div>
    );
};

export { CallControls };
