import type { RealtimeSession } from "@openai/agents-realtime";

import {
    codeToolNameSchema,
    type CallAudio,
    type CallState,
    type LiveCall,
    transcriptDeltaSchema,
} from "@/lib/types/realtime";
import type { ReviewStart, TranscriptTurn } from "@/lib/types/reviews";
import { summaryRequest } from "@/lib/utils/realtime/call-messages";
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

// How long after a tool's result the reviewer should have started replying;
// in development, a quieter gap is logged.
const replyCheckMs = 5_000;

const isDevelopment = process.env.NODE_ENV === "development";

// How long ending waits for a reply in progress, then for the summary.
const replyWaitMs = 5_000;
const summaryWaitMs = 10_000;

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
});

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
    session.on("audio_start", () => update({ reviewerSpeaking: true }));
    session.on("audio_stopped", () => update({ reviewerSpeaking: false }));
    session.on("audio_interrupted", () => {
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
        update({ captions: captionLines(history, live.streamed) });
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
    // holding that request until any reply in progress is reported done. In
    // development, each lookup's duration is logged, and so is a reply that
    // hasn't started a few seconds after the last result.
    session.on(
        "agent_tool_end",
        (_context, _agent, { name }, _result, { toolCall }) => {
            if (toolCall.type !== "function_call") return;
            const lookup = live.lookups.get(toolCall.callId);
            live.lookups.delete(toolCall.callId);
            if (!isDevelopment) return;
            const endedAt = performance.now();
            console.info(
                `[review call] ${name} took ${Math.round(endedAt - (lookup?.startedAt ?? endedAt))} ms`,
            );
            clearTimeout(live.replyCheck);
            live.replyCheck = setTimeout(() => {
                if (
                    live.ending ||
                    live.lookups.size > 0 ||
                    live.lastReplyAt > endedAt
                )
                    return;
                console.warn(
                    `[review call] no reply ${replyCheckMs / 1000} s after ${name}'s result.`,
                    live.responding
                        ? "The previous reply was never reported done (no response.done), so the SDK is still holding the request."
                        : "No reply was requested or the provider ignored it.",
                );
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

// Asks the reviewer for its summary once any reply in progress finishes,
// then waits for it, for a bounded time either way.
const requestSummary = async (session: RealtimeSession, live: LiveCall) => {
    const replyBy = Date.now() + replyWaitMs;
    while (live.responding && Date.now() < replyBy) await wait(100);
    const arrived = new Promise<void>((resolve) => {
        live.summaryArrived = resolve;
        if (live.summary) resolve();
    });
    sendNote(session, summaryRequest, true);
    await Promise.race([arrived, wait(summaryWaitMs)]);
};

// The end request for a page closing mid-call, sent with keepalive: the
// review as interrupted, with the most recent turns that fit.
const endOnLeave = (reviewId: string, transcript: TranscriptTurn[]) => {
    const fitting = (turns: TranscriptTurn[]): string => {
        const body = JSON.stringify({
            outcome: "interrupted",
            transcript: turns,
            summary: null,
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
    requestSummary,
    sendNote,
};
