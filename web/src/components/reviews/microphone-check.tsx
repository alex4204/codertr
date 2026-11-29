"use client";

import { MicrophoneIcon, StopIcon } from "@heroicons/react/24/outline";

import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Progress } from "@/components/ui/progress/progress";
import type { MicrophoneStatus } from "@/hooks/use-microphone-check";

const messages = {
    idle: "Test your microphone before you start. Nothing is recorded or sent.",
    requesting: "Allow microphone access in your browser…",
    listening: "Say something. The bar should move when you speak.",
    passed: "Your microphone works.",
    denied: "Microphone access is blocked. Allow it in your browser's site settings, then test again.",
    "no-device": "No microphone was found. Connect one and test again.",
    unsupported:
        "This browser can't access a microphone. Try a current browser.",
    error: "The microphone couldn't be opened. Check it isn't in use elsewhere.",
} satisfies Record<MicrophoneStatus, string>;

const failed = new Set<MicrophoneStatus>([
    "denied",
    "no-device",
    "unsupported",
    "error",
]);

// Presentational: the setup form owns the hook so it can gate submission.
const MicrophoneCheck = ({
    status,
    level,
    onStart,
    onStop,
}: {
    status: MicrophoneStatus;
    level: number;
    onStart: () => void;
    onStop: () => void;
}) => (
    <div className="space-y-3">
        {failed.has(status) ? (
            <Alert variant="destructive">
                <AlertDescription>{messages[status]}</AlertDescription>
            </Alert>
        ) : (
            <p role="status" className="text-sm text-muted-foreground">
                {messages[status]}
            </p>
        )}
        {status === "listening" && (
            <Progress value={level} aria-label="Microphone input level" />
        )}
        {status === "listening" ? (
            <Button variant="outline" onPress={onStop}>
                <StopIcon aria-hidden="true" />
                Stop test
            </Button>
        ) : (
            <Button
                variant="outline"
                onPress={onStart}
                isDisabled={status === "requesting"}
            >
                <MicrophoneIcon aria-hidden="true" />
                {status === "idle" ? "Test microphone" : "Test again"}
            </Button>
        )}
    </div>
);

export { MicrophoneCheck };
