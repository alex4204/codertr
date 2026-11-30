import {
    OpenAIRealtimeWebSocket,
    RealtimeAgent,
    RealtimeSession,
    tool,
    type RealtimeAudioFormat,
} from "@openai/agents-realtime";

import {
    reviewToolNameSchema,
    type RealtimeSessionSettings,
    type ReviewToolName,
    type ToolHandler,
} from "@/lib/types/realtime";
import type { ReviewStart } from "@/lib/types/reviews";

// A Realtime session for one review call, set up as in ElevenLabs' Next.js
// example: the OpenAI SDK over ElevenLabs' WebSocket. The SDK sends a
// session.update on connect built from this agent and config, so both come
// from the session FastAPI minted: its instructions, tools, audio formats,
// turn detection and voice. Each of FastAPI's tools runs its handler here;
// one without a handler, or a handler that fails, still answers in words.
const createReviewSession = (
    realtime: ReviewStart["realtime"],
    settings: RealtimeSessionSettings,
    handlers: Record<ReviewToolName, ToolHandler>,
) => {
    const { input, output } = settings.audio;
    const tools = settings.tools.map(({ name, description, parameters }) =>
        tool({
            name,
            description: description ?? "",
            // Sent as FastAPI wrote it; the cast only satisfies tool()'s type
            // for a non-strict JSON Schema.
            parameters: parameters as {
                type: "object";
                properties: Record<string, never>;
                required: never[];
                additionalProperties: true;
            },
            strict: false,
            execute: async (args: unknown) => {
                const known = reviewToolNameSchema.safeParse(name);
                return known.success
                    ? handlers[known.data](args).catch(
                          () => "That didn't work. Try again.",
                      )
                    : `The ${name} tool isn't available.`;
            },
        }),
    );

    return new RealtimeSession(
        new RealtimeAgent({
            name: "Reviewer",
            instructions: settings.instructions,
            tools,
        }),
        {
            transport: new OpenAIRealtimeWebSocket({
                url: realtime.websocket_url,
                // The SDK only recognises OpenAI's `ek_` prefix for short-lived
                // secrets; FastAPI's secret is short-lived whatever its prefix.
                useInsecureApiKey: !realtime.client_secret.startsWith("ek_"),
            }),
            model: realtime.model,
            config: {
                outputModalities: settings.output_modalities,
                audio: {
                    input: {
                        format: input.format as RealtimeAudioFormat | undefined,
                        turnDetection: input.turn_detection,
                        // FastAPI's, or the SDK default as in the example.
                        transcription: input.transcription,
                    },
                    output: {
                        format: output.format as
                            RealtimeAudioFormat | undefined,
                        voice: output.voice,
                    },
                },
            },
        },
    );
};

export { createReviewSession };
