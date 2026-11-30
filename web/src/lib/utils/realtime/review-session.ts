import {
    OpenAIRealtimeWebSocket,
    RealtimeAgent,
    RealtimeSession,
    tool,
    type RealtimeAudioFormat,
} from "@openai/agents-realtime";

import type {
    RealtimeFunction,
    RealtimeSessionSettings,
    ToolHandler,
} from "@/lib/types/realtime";
import type { ReviewStart } from "@/lib/types/reviews";

// The JSON Schema shape the SDK's tool() takes for non-strict parameters.
// FastAPI's definitions are sent as they are; the type only satisfies tool().
type ToolParameters = Extract<
    NonNullable<Parameters<typeof tool>[0]["parameters"]>,
    { additionalProperties: true }
>;

// One of FastAPI's tool definitions, run by its handler. The SDK sends the
// result back to the model and asks it to continue. A missing handler or an
// unexpected failure still answers in words.
const reviewTool = (
    definition: RealtimeFunction,
    handlers: Record<string, ToolHandler>,
) =>
    tool({
        name: definition.name,
        description: definition.description ?? "",
        parameters: definition.parameters as ToolParameters,
        strict: false,
        execute: async (input: unknown) => {
            const handler = handlers[definition.name];
            if (!handler) return `The ${definition.name} tool isn't available.`;
            return handler(input).catch(() => "That didn't work. Try again.");
        },
    });

// A Realtime session for one review call, over ElevenLabs' WebSocket with the
// OpenAI SDK, as ElevenLabs recommends. The SDK sends a session.update on
// connect built from this agent and config, so both come from the session
// FastAPI minted (`settings`): the instructions and tools are FastAPI's, and
// input transcription is off unless FastAPI set it, instead of the SDK's
// OpenAI default.
const createReviewSession = (
    realtime: ReviewStart["realtime"],
    settings: RealtimeSessionSettings,
    handlers: Record<string, ToolHandler>,
) => {
    const { input, output } = settings.audio;
    const agent = new RealtimeAgent({
        name: "Reviewer",
        instructions: settings.instructions,
        tools: settings.tools.map((definition) =>
            reviewTool(definition, handlers),
        ),
    });
    const transport = new OpenAIRealtimeWebSocket({
        url: realtime.websocket_url,
        // The secret is FastAPI's short-lived client secret either way; the
        // SDK only recognises OpenAI's `ek_` prefix, so for any other prefix
        // its browser guard against long-lived keys is switched off.
        useInsecureApiKey: !realtime.client_secret.startsWith("ek_"),
    });
    return new RealtimeSession(agent, {
        transport,
        model: realtime.model,
        config: {
            ...(settings.output_modalities && {
                outputModalities: settings.output_modalities as (
                    "audio" | "text"
                )[],
            }),
            audio: {
                input: {
                    format: input.format as RealtimeAudioFormat | undefined,
                    turnDetection: input.turn_detection ?? null,
                    transcription: input.transcription ?? null,
                    noiseReduction: null,
                },
                output: {
                    format: output.format as RealtimeAudioFormat | undefined,
                    voice: output.voice,
                },
            },
        },
    });
};

export { createReviewSession };
