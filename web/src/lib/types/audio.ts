import { z } from "zod";

// Schemas

// Where the local microphone check is.
const microphoneStatusSchema = z.enum([
    "idle",
    "requesting",
    "listening",
    "passed",
    "denied",
    "no-device",
    "unsupported",
    "error",
]);

// Inferred types

type MicrophoneStatus = z.infer<typeof microphoneStatusSchema>;

// What the microphone check holds open, to release when it stops.
type MicrophoneResources = {
    stream: MediaStream;
    context: AudioContext;
    frame: { id: number };
};

export {
    microphoneStatusSchema,
    type MicrophoneResources,
    type MicrophoneStatus,
};
