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

// The call's turns in order, as the review saves them. `firstHeard` gives
// each item's time in the call, in seconds, from when the room first saw it.
const transcriptTurns = (
    history: RealtimeItem[],
    firstHeard: ReadonlyMap<string, number>,
    streamed: ReadonlyMap<string, string> = new Map(),
): TranscriptTurn[] =>
    withStreamed(history, streamed).flatMap((item) => {
        const message = spokenText(item, streamed);
        return item.type === "message" && item.role !== "system" && message
            ? [
                  {
                      role: item.role === "user" ? "user" : "agent",
                      message,
                      time_in_call_seconds: firstHeard.get(item.itemId) ?? 0,
                  } satisfies TranscriptTurn,
              ]
            : [];
    });

// The room's live captions: the spoken turns with the reviewer's lookups in
// between, where they happened, each running until its result is sent.
const captionLines = (
    history: RealtimeItem[],
    streamed: ReadonlyMap<string, string>,
): CaptionLine[] =>
    withStreamed(history, streamed).flatMap((item): CaptionLine[] => {
        if (item.type === "function_call") {
            const running = item.status === "in_progress";
            const message = toolActivity(item.name, item.arguments, !running);
            return message ? [{ role: "tool", message, running }] : [];
        }
        const message = spokenText(item, streamed);
        return item.type === "message" && item.role !== "system" && message
            ? [{ role: item.role === "user" ? "user" : "agent", message }]
            : [];
    });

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
