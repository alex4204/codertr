import type { RealtimeItem } from "@openai/agents-realtime";

import type { CaptionLine } from "@/lib/types/realtime";
import type { TranscriptTurn } from "@/lib/types/reviews";
import { toolActivity } from "@/lib/utils/realtime/tool-activity";

// The end request's limits from the review contract, and the per-turn length
// the API accepts.
const maxTurns = 300;
const maxCharacters = 100_000;
const maxTurnLength = 4000;

// The spoken text of a conversation message: what the user said (its
// transcription, when the session transcribes input) or what the reviewer
// said. System items (the app's own notes to the reviewer) aren't part of it.
// Until the provider finishes a reply, its words so far come from `streamed`
// (the reviewer's transcript as it arrives, by item ID), so a reply cut off
// by the end of the call is kept too.
const spokenText = (
    item: RealtimeItem,
    streamed: ReadonlyMap<string, string>,
) => {
    if (item.type !== "message" || item.role === "system") return "";
    const text = item.content
        .map((part) =>
            part.type === "input_audio" || part.type === "output_audio"
                ? (part.transcript ?? "")
                : part.type === "input_text" || part.type === "output_text"
                  ? part.text
                  : "",
        )
        .join(" ")
        .trim();
    return text || (streamed.get(item.itemId) ?? "").trim();
};

// Streamed replies the history doesn't have an item for yet, as items.
const withStreamed = (
    history: RealtimeItem[],
    streamed: ReadonlyMap<string, string>,
): RealtimeItem[] => [
    ...history,
    ...[...streamed.keys()]
        .filter((itemId) => !history.some((item) => item.itemId === itemId))
        .map((itemId): RealtimeItem => ({
            itemId,
            type: "message",
            role: "assistant",
            status: "in_progress",
            content: [],
        })),
];

// The call's lines in order: what was said, and the reviewer's tool calls
// between, where they happened. `firstHeard` gives each item's time in the
// call, in seconds, from when the room first saw it. A tool call runs until
// its result is sent; it is labelled as running only when `live`.
const callLines = (
    history: RealtimeItem[],
    firstHeard: ReadonlyMap<string, number>,
    streamed: ReadonlyMap<string, string>,
    live: boolean,
): CaptionLine[] =>
    withStreamed(history, streamed).flatMap((item): CaptionLine[] => {
        const time_in_call_seconds = firstHeard.get(item.itemId) ?? 0;
        if (item.type === "function_call") {
            const running = live && item.status === "in_progress";
            const message = toolActivity(item.name, item.arguments, !running);
            return message
                ? [{ role: "tool", message, time_in_call_seconds, running }]
                : [];
        }
        const message = spokenText(item, streamed);
        return item.type === "message" && item.role !== "system" && message
            ? [
                  {
                      role: item.role === "user" ? "user" : "agent",
                      message,
                      time_in_call_seconds,
                  },
              ]
            : [];
    });

// The call's turns as the review saves them, each tool call in its finished
// wording ("Read src/app.ts").
const transcriptTurns = (
    history: RealtimeItem[],
    firstHeard: ReadonlyMap<string, number>,
    streamed: ReadonlyMap<string, string> = new Map(),
): TranscriptTurn[] =>
    callLines(history, firstHeard, streamed, false).map(
        ({ role, message, time_in_call_seconds }) => ({
            role,
            message,
            time_in_call_seconds,
        }),
    );

// The room's live captions: the same lines, with running tool calls marked.
const captionLines = (
    history: RealtimeItem[],
    firstHeard: ReadonlyMap<string, number>,
    streamed: ReadonlyMap<string, string>,
) => callLines(history, firstHeard, streamed, true);

// The transcript within the API's limits: each turn cut to its maximum, then
// the most recent turns that fit the turn and character budgets.
const boundTranscript = (turns: TranscriptTurn[]) =>
    turns
        .map((turn) => ({
            ...turn,
            message: turn.message.slice(0, maxTurnLength),
        }))
        .reduceRight<{ kept: TranscriptTurn[]; characters: number }>(
            ({ kept, characters }, turn) =>
                kept.length < maxTurns &&
                characters + turn.message.length <= maxCharacters
                    ? {
                          kept: [turn, ...kept],
                          characters: characters + turn.message.length,
                      }
                    : { kept, characters: maxCharacters + 1 },
            { kept: [], characters: 0 },
        ).kept;

export { boundTranscript, captionLines, transcriptTurns };
