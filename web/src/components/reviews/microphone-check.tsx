"use client";

import { MicrophoneIcon, StopIcon } from "@heroicons/react/24/outline";

import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { Button } from "@/components/ui/button/button";
import { Progress } from "@/components/ui/progress/progress";
import {
    failedMicrophoneStatusSchema,
    type MicrophoneStatus,
} from "@/lib/types/audio";
import { microphoneMessages } from "@/lib/utils/audio/microphone-messages";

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
        {failedMicrophoneStatusSchema.safeParse(status).success ? (
            <Alert variant="destructive">
                <AlertDescription>
                    {microphoneMessages[status]}
                </AlertDescription>
            </Alert>
        ) : (
            <p role="status" className="text-sm text-muted-foreground">
                {microphoneMessages[status]}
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
