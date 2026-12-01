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

export { microphoneStatusSchema, type MicrophoneStatus };
