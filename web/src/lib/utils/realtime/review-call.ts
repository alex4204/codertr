import type { RealtimeSession } from "@openai/agents-realtime";

import {
    codeToolNameSchema,
    type CallAudio,
    type CallState,
    type LiveCall,
    type ReplyNudge,
    transcriptDeltaSchema,
} from "@/lib/types/realtime";
import type { ReviewStart, TranscriptTurn } from "@/lib/types/reviews";
import {
    boundTranscript,
    captionLines,
    transcriptTurns,
} from "@/lib/utils/realtime/transcript";
import { wait } from "@/lib/utils/wait";

// The steps of one review call that don't depend on React, used by
// hooks/use-review-call.ts.

// How long the room counts the reviewer as working with code after a code
// tool, for the automatic layout.
const codeFocusMs = 45_000;

// How long after a tool's result the reviewer should have started replying
// before the room nudges it.
const replyCheckMs = 5_000;

const isDevelopment = process.env.NODE_ENV === "development";

// How long ending lets the reviewer finish its sentence, and how long its
// audio must be quiet (below `quietLevel`) to count as finished.
const replyWaitMs = 15_000;
const quietMs = 600;
const quietLevel = 0.02;

// From this many seconds left, the call timer warns.
const callWarningSeconds = 60;

// Browsers cap a keepalive request's body at 64 KiB.
const keepaliveLimit = 60_000;

const initialCallState: CallState = {
    phase: "ready",
    muted: false,
    captions: [],
    codeActive: false,
    reviewerSpeaking: false,
};

const createLiveCall = (): LiveCall => ({
    firstHeard: new Map(),
    transcript: [],
    streamed: new Map(),
    responding: false,
    ending: false,
    lookups: new Map(),
    lastReplyAt: 0,
    reviewerAudio: false,
    userSpeaking: false,
});

// What to do about a reply that hasn't started `replyCheckMs` after a tool
// result at `resultAt` (a performance.now() time). Nothing while the call
// ends, another lookup runs, the user speaks, or once a reply has started.
// The SDK holds its reply request until the previous reply is reported done
// (response.done) and has no way to release it, so a reply whose audio has
// finished but was never reported done is cancelled, which reports it done.
// Otherwise the reply was never requested or the provider ignored it, so it
// is asked for.
const replyNudge = (
    live: Pick<
        LiveCall,
        | "ending"
        | "lookups"
        | "lastReplyAt"
        | "responding"
        | "reviewerAudio"
        | "userSpeaking"
    >,
    resultAt: number,
): ReplyNudge => {
    if (
        live.ending ||
        live.lookups.size > 0 ||
        live.userSpeaking ||
        live.lastReplyAt > resultAt
    )
        return "none";
    if (!live.responding) return "request";
    return live.reviewerAudio ? "none" : "release";
};

// Sends the reviewer a note as a system message: context it reads without
// replying, unless `reply` asks it to respond.
const sendNote = (session: RealtimeSession, text: string, reply = false) => {
    session.transport.sendEvent({
        type: "conversation.item.create",
        item: {
            type: "message",
            role: "system",
            content: [{ type: "input_text", text }],
        },
    });
    if (reply) session.transport.sendEvent({ type: "response.create" });
};

// Keeps the room's call state in step with the session: the reviewer's audio
// and interruptions, the transcript and captions, whether it is replying or
// working with code, and a dropped connection.
const followSession = (
    session: RealtimeSession,
    live: LiveCall,
    audio: CallAudio,
    update: (patch: Partial<CallState>) => void,
    onDisconnected: () => void,
) => {
    session.on("audio", ({ data, responseId }) => audio.play(data, responseId));
    session.on("audio_start", () => {
        live.reviewerAudio = true;
        update({ reviewerSpeaking: true });
    });
    session.on("audio_stopped", () => {
        live.reviewerAudio = false;
        update({ reviewerSpeaking: false });
    });
    session.on("audio_interrupted", () => {
        live.reviewerAudio = false;
        audio.interrupt();
        update({ reviewerSpeaking: false });
    });
    // The transcript and captions from the session's history and the
    // reviewer's words so far; each item's time is when the room first saw it.
    const refresh = () => {
        const { history } = session;
        const seconds = live.connectedAt
            ? Math.round((performance.now() - live.connectedAt) / 1000)
            : 0;
        [
            ...history.map(({ itemId }) => itemId),
            ...live.streamed.keys(),
        ].forEach((itemId) => {
            if (!live.firstHeard.has(itemId))
                live.firstHeard.set(itemId, seconds);
        });
        live.transcript = transcriptTurns(
            history,
            live.firstHeard,
            live.streamed,
        );
        update({
            captions: captionLines(history, live.firstHeard, live.streamed),
        });
    };
    session.on("history_updated", refresh);
    session.on("transport_event", (event) => {
        const { type } = event;
        const delta = transcriptDeltaSchema.safeParse(event);
        if (delta.success) {
            const { item_id: itemId } = delta.data;
            live.streamed.set(
                itemId,
                (live.streamed.get(itemId) ?? "") + delta.data.delta,
            );
            refresh();
        }
        if (type === "response.created") {
            live.responding = true;
            live.lastReplyAt = performance.now();
        }
        if (type === "response.done") live.responding = false;
        if (type === "input_audio_buffer.speech_started")
            live.userSpeaking = true;
        if (type === "input_audio_buffer.speech_stopped")
            live.userSpeaking = false;
    });
    session.on(
        "agent_tool_start",
        (_context, _agent, { name }, { toolCall }) => {
            // The reviewer's tools are all function calls.
            if (toolCall.type !== "function_call") return;
            live.lookups.set(toolCall.callId, {
                name,
                startedAt: performance.now(),
            });
            if (!codeToolNameSchema.safeParse(name).success) return;
            update({ codeActive: true });
            clearTimeout(live.codeTimer);
            live.codeTimer = setTimeout(
                () => update({ codeActive: false }),
                codeFocusMs,
            );
        },
    );
    // The SDK sends the result and asks for a reply (response.create),
    // holding that request until any reply in progress is reported done. If
    // no reply has started a few seconds after the last result, the room
    // nudges the reviewer once (see replyNudge). In development, each
    // lookup's duration and each nudge are logged.
    session.on(
        "agent_tool_end",
        (_context, _agent, { name }, _result, { toolCall }) => {
            if (toolCall.type !== "function_call") return;
            const lookup = live.lookups.get(toolCall.callId);
            live.lookups.delete(toolCall.callId);
            const endedAt = performance.now();
            if (isDevelopment)
                console.info(
                    `[review call] ${name} took ${Math.round(endedAt - (lookup?.startedAt ?? endedAt))} ms`,
                );
            clearTimeout(live.replyCheck);
            live.replyCheck = setTimeout(() => {
                const nudge = replyNudge(live, endedAt);
                if (nudge === "none") return;
                if (isDevelopment)
                    console.warn(
                        `[review call] no reply ${replyCheckMs / 1000} s after ${name}'s result.`,
                        nudge === "release"
                            ? "The previous reply was never reported done (no response.done), so the SDK was holding the request; cancelling that reply to release it."
                            : "No reply was requested or the provider ignored it; asking for one.",
                    );
                session.transport.sendEvent({
                    type:
                        nudge === "release"
                            ? "response.cancel"
                            : "response.create",
                });
            }, replyCheckMs);
        },
    );
    // Provider errors, such as a refused reply request, are logged in
    // development; the call carries on either way.
    session.on("error", ({ error }) => {
        if (isDevelopment) console.warn("[review call] provider error", error);
    });
    session.transport.on("connection_change", (status) => {
        if (status === "disconnected" && live.connectedAt) onDisconnected();
    });
};

// Connects before the provider credential expires; false if it couldn't.
const connectInTime = (
    session: RealtimeSession,
    realtime: ReviewStart["realtime"],
) =>
    Promise.race([
        session.connect({ apiKey: realtime.client_secret }).then(
            () => true,
            () => false,
        ),
        wait(Math.max(0, realtime.expires_at * 1000 - Date.now())).then(
            () => false,
        ),
    ]);

// Lets the reviewer finish its sentence before a completed call closes:
// waits until no reply is in progress and its audio has played out, for a
// bounded time.
const letReplyFinish = async (live: LiveCall) => {
    const by = Date.now() + replyWaitMs;
    let quietSince = Date.now();
    while (Date.now() < by) {
        const playing = (live.audio?.reviewerLevel() ?? 0) > quietLevel;
        if (live.responding || playing) quietSince = Date.now();
        else if (Date.now() - quietSince >= quietMs) return;
        await wait(100);
    }
};

// The end request for a page closing mid-call, sent with keepalive: the
// review as interrupted, with the most recent turns that fit.
const endOnLeave = (reviewId: string, transcript: TranscriptTurn[]) => {
    const fitting = (turns: TranscriptTurn[]): string => {
        const body = JSON.stringify({
            outcome: "interrupted",
            transcript: turns,
        });
        return body.length <= keepaliveLimit ? body : fitting(turns.slice(1));
    };
    void fetch(`/api/reviews/${reviewId}/end`, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: fitting(boundTranscript(transcript)),
    }).catch(() => undefined);
};

export {
    callWarningSeconds,
    connectInTime,
    createLiveCall,
    endOnLeave,
    followSession,
    initialCallState,
    letReplyFinish,
    replyNudge,
    sendNote,
};
