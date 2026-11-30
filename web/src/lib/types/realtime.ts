import { z } from "zod";

import type {
    ReviewMode,
    Side,
    Summary,
    TranscriptTurn,
} from "@/lib/types/reviews";
import { sideSchema } from "@/lib/types/reviews";
import type { LineRange, ViewerDocument } from "@/lib/types/viewer";
import type { ReviewClient } from "@/lib/utils/reviews/review-client";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";

// Schemas

// The Realtime session FastAPI minted the client secret with, returned by
// `start` (requested in AGENTS-CONTEXT-SHARE.md). The browser passes it to the
// SDK, whose connect always sends a session.update: this way it repeats
// FastAPI's session instead of replacing it. Snake case, as the provider's
// wire format; unknown fields pass through.
const realtimeAudioFormatSchema = z.looseObject({ type: z.string() });

const realtimeFunctionSchema = z.object({
    type: z.literal("function"),
    name: z.string(),
    description: z.string().optional(),
    parameters: z.record(z.string(), z.unknown()),
});

const realtimeSessionSchema = z.looseObject({
    instructions: z.string(),
    tools: z.array(realtimeFunctionSchema),
    output_modalities: z.array(z.string()).optional(),
    audio: z.object({
        input: z.looseObject({
            format: realtimeAudioFormatSchema.optional(),
            turn_detection: z
                .record(z.string(), z.unknown())
                .nullable()
                .optional(),
            transcription: z
                .record(z.string(), z.unknown())
                .nullable()
                .optional(),
        }),
        output: z.looseObject({
            format: realtimeAudioFormatSchema.optional(),
            voice: z.string().optional(),
        }),
    }),
});

// The reviewer's tool arguments, which come from the model and are validated
// like any other outside input. Lines are one-based and inclusive.
const listFilesArgsSchema = z.object({ path: z.string().optional() });

const searchCodeArgsSchema = z.object({ query: z.string().min(1).max(200) });

const readFileArgsSchema = z.object({
    path: z.string().min(1),
    start_line: z.number().int().optional(),
    end_line: z.number().int().optional(),
    side: sideSchema.optional(),
});

const showCodeArgsSchema = z.object({
    path: z.string().min(1),
    start_line: z.number().int(),
    end_line: z.number().int(),
    side: sideSchema.optional(),
});

const readDiffArgsSchema = z.object({ path: z.string().min(1) });

// Inferred types

type RealtimeFunction = z.infer<typeof realtimeFunctionSchema>;
type RealtimeSessionSettings = z.infer<typeof realtimeSessionSchema>;

// What the reviewer's tool handlers need from the room.
type ToolDependencies = {
    mode: ReviewMode;
    reads: ReviewReads;
    client: Pick<ReviewClient, "reference">;
    // Opens a document in the viewer, highlighting `range` on `side`.
    open: (document: ViewerDocument, range?: LineRange, side?: Side) => void;
    // The reviewer asked to end the review (end_review).
    onEndRequested: () => void;
    // The reviewer submitted its summary (submit_review_summary).
    onSummary: (summary: Summary) => void;
};

// One tool: validated arguments in, short text for the model out.
type ToolHandler = (args: unknown) => Promise<string>;

// Where a review call is: ready to start (again, after a retryable failure),
// starting (microphone and `start`), connecting to the provider, live,
// ending (summary and `end`), or failed for good.
type CallPhase =
    "ready" | "starting" | "connecting" | "live" | "ending" | "failed";

type CallState = {
    phase: CallPhase;
    // Why the last attempt didn't work, for the user.
    message?: string;
    muted: boolean;
    // When the call must end, as a Date.now() timestamp, once live.
    endsAt?: number;
    transcript: TranscriptTurn[];
    // Whether the reviewer is working with code right now (it recently
    // showed, read or listed code), for the room's automatic layout.
    codeActive: boolean;
};

export {
    listFilesArgsSchema,
    readDiffArgsSchema,
    readFileArgsSchema,
    realtimeFunctionSchema,
    realtimeSessionSchema,
    searchCodeArgsSchema,
    showCodeArgsSchema,
    type CallPhase,
    type CallState,
    type RealtimeFunction,
    type RealtimeSessionSettings,
    type ToolDependencies,
    type ToolHandler,
};
