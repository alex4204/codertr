import type { RealtimeItem } from "@openai/agents-realtime";

import type { TranscriptTurn } from "@/lib/types/reviews";

// The end request's limits from the review contract, and the per-turn length
// the API accepts.
const maxTurns = 300;
const maxCharacters = 100_000;
const maxTurnLength = 4000;

// The spoken text of a conversation message: what the user said (its
// transcription, when the session transcribes input) or what the reviewer
// said. System items (the app's own notes to the reviewer) aren't part of it.
const spokenText = (item: RealtimeItem) => {
    if (item.type !== "message" || item.role === "system") return "";
    return item.content
        .map((part) =>
            part.type === "input_audio" || part.type === "output_audio"
                ? (part.transcript ?? "")
                : part.type === "input_text" || part.type === "output_text"
                  ? part.text
                  : "",
        )
        .join(" ")
        .trim();
};

// The call's turns in order. `firstHeard` gives each item's time in the call,
// in seconds, from when the room first saw it.
const transcriptTurns = (
    history: RealtimeItem[],
    firstHeard: ReadonlyMap<string, number>,
): TranscriptTurn[] =>
    history.flatMap((item) => {
        const message = spokenText(item);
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

export { boundTranscript, transcriptTurns };
