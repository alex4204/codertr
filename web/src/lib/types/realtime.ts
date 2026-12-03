import type { RealtimeSession } from "@openai/agents-realtime";
import { z } from "zod";

import {
    sideSchema,
    type ReviewClient,
    type ReviewMode,
    type ReviewReads,
    type Side,
    type TranscriptTurn,
} from "@/lib/types/reviews";
import type { LineRange, ViewerDocument } from "@/lib/types/viewer";
import type { openCallAudio } from "@/lib/utils/realtime/call-audio";

// Schemas

// The Realtime session FastAPI minted the client secret with, returned by
// `start`. The SDK always sends a session.update on connect, so the browser
// builds it from these settings and repeats FastAPI's session instead of
// replacing it. Snake case, as the provider's wire format.
const realtimeFunctionSchema = z.object({
    type: z.literal("function"),
    name: z.string(),
    description: z.string().optional(),
    parameters: z.record(z.string(), z.unknown()),
});

const realtimeSessionSchema = z.looseObject({
    instructions: z.string(),
    tools: z.array(realtimeFunctionSchema),
    output_modalities: z.array(z.enum(["audio", "text"])).optional(),
    audio: z.object({
        input: z.looseObject({
            format: z.looseObject({ type: z.string() }).optional(),
            turn_detection: z.record(z.string(), z.unknown()).optional(),
            transcription: z.record(z.string(), z.unknown()).optional(),
        }),
        output: z.looseObject({
            format: z.looseObject({ type: z.string() }).optional(),
            voice: z.string().optional(),
        }),
    }),
});

// The reviewer's tools, as the review contract names them, and those that
// mean it is working with code (for the room's automatic layout).
const reviewToolNameSchema = z.enum([
    "list_files",
    "search_code",
    "read_file",
    "show_code",
    "list_changes",
    "read_diff",
    "end_review",
]);

const codeToolNameSchema = reviewToolNameSchema.extract([
    "read_file",
    "show_code",
    "list_changes",
    "read_diff",
]);

// The tools' arguments come from the model and are validated like any other
// outside input. Lines are one-based and inclusive.
const listFilesArgsSchema = z.object({ path: z.string().optional() });

const searchCodeArgsSchema = z.object({ query: z.string().min(1).max(200) });

const readFileArgsSchema = z.object({
    path: z.string().min(1),
    start_line: z.number().int().optional(),
    end_line: z.number().int().optional(),
    side: sideSchema.default("head"),
});

const showCodeArgsSchema = z.object({
    path: z.string().min(1),
    start_line: z.number().int(),
    end_line: z.number().int(),
    side: sideSchema.default("head"),
});

const readDiffArgsSchema = z.object({ path: z.string().min(1) });

// A piece of the reviewer's transcript as it speaks, under the current and
// the older (beta) event names.
const transcriptDeltaSchema = z.object({
    type: z.enum([
        "response.output_audio_transcript.delta",
        "response.audio_transcript.delta",
    ]),
    item_id: z.string(),
    delta: z.string(),
});

// `start` failures the user can try again after (never automatically). A
// used-up daily voice budget leaves the review ready for tomorrow.
const retryableStartErrorSchema = z.enum([
    "capacity_exceeded",
    "daily_budget_reached",
    "rate_limited",
    "network_error",
    "integration_unavailable",
]);

// Where a call is: ready to start (again, after a retryable failure),
// starting (microphone and `start`), connecting to the provider, live,
// ending (closing and `end`), or failed for good.
const callPhaseSchema = z.enum([
    "ready",
    "starting",
    "connecting",
    "live",
    "ending",
    "failed",
]);

// What the room does when the reviewer hasn't replied a few seconds after a
// tool's result: nothing (it has, or shouldn't yet), ask for the reply, or
// cancel a reply the provider never reported done, which releases the reply
// request the SDK holds until then.
const replyNudgeSchema = z.enum(["none", "request", "release"]);

// The room's layouts: automatic (following the reviewer), the participants
// beside the code, the code with the participants small, or the call alone.
const roomLayoutSchema = z.enum(["auto", "side", "code", "call"]);

// Inferred types

type RealtimeFunction = z.infer<typeof realtimeFunctionSchema>;
type RealtimeSessionSettings = z.infer<typeof realtimeSessionSchema>;
type ReviewToolName = z.infer<typeof reviewToolNameSchema>;
type CallPhase = z.infer<typeof callPhaseSchema>;
type RoomLayout = z.infer<typeof roomLayoutSchema>;
type ReplyNudge = z.infer<typeof replyNudgeSchema>;

// The call's microphone and speaker (lib/utils/realtime/call-audio.ts).
type CallAudio = Awaited<ReturnType<typeof openCallAudio>>;

// One tool: validated arguments in, short text for the model out.
type ToolHandler = (args: unknown) => Promise<string>;

// What the reviewer's tool handlers need from the room.
type ToolDependencies = {
    mode: ReviewMode;
    reads: ReviewReads;
    client: Pick<ReviewClient, "reference">;
    open: (document: ViewerDocument, range?: LineRange, side?: Side) => void;
    reveal: (document: ViewerDocument, range?: LineRange, side?: Side) => void;
    onEndRequested: () => void;
};

// One line of the room's captions: something said, or one of the reviewer's
// tool calls ("Reading src/app.ts…" while `running`, then "Read src/app.ts").
type CaptionLine = TranscriptTurn & { running?: boolean };

// What the room shows about the call.
type CallState = {
    phase: CallPhase;
    // Why the last attempt didn't work.
    message?: string;
    muted: boolean;
    // When the call must end (a Date.now() timestamp), once live.
    endsAt?: number;
    captions: CaptionLine[];
    // The reviewer recently showed, read or listed code.
    codeActive: boolean;
    reviewerSpeaking: boolean;
};

// The parts of one call that live outside React's render.
type LiveCall = {
    session?: RealtimeSession;
    audio?: CallAudio;
    // performance.now() when the call went live.
    connectedAt?: number;
    // Each conversation item's time in the call, in seconds.
    firstHeard: Map<string, number>;
    transcript: TranscriptTurn[];
    // The reviewer's words so far in each reply, by item ID, as they arrive.
    streamed: Map<string, string>;
    summaryArrived?: () => void;
    responding: boolean;
    ending: boolean;
    sentSelection?: string;
    codeTimer?: ReturnType<typeof setTimeout>;
    // Tool calls in flight, by call ID, in the order they started.
    lookups: Map<string, { name: string; startedAt: number }>;
    // performance.now() of the last reply the provider started.
    lastReplyAt: number;
    // The provider is still sending the reviewer's audio for a reply.
    reviewerAudio: boolean;
    // The provider hears the user speaking.
    userSpeaking: boolean;
    replyCheck?: ReturnType<typeof setTimeout>;
};

export {
    callPhaseSchema,
    codeToolNameSchema,
    listFilesArgsSchema,
    readDiffArgsSchema,
    readFileArgsSchema,
    realtimeFunctionSchema,
    replyNudgeSchema,
    realtimeSessionSchema,
    retryableStartErrorSchema,
    reviewToolNameSchema,
    roomLayoutSchema,
    searchCodeArgsSchema,
    showCodeArgsSchema,
    transcriptDeltaSchema,
    type CallAudio,
    type CallPhase,
    type CallState,
    type CaptionLine,
    type LiveCall,
    type RealtimeFunction,
    type RealtimeSessionSettings,
    type ReplyNudge,
    type ReviewToolName,
    type RoomLayout,
    type ToolDependencies,
    type ToolHandler,
};
