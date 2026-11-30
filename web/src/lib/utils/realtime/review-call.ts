import type { RealtimeSession } from "@openai/agents-realtime";

import {
    codeToolNameSchema,
    type CallAudio,
    type CallState,
    type LiveCall,
} from "@/lib/types/realtime";
import type { ReviewStart, TranscriptTurn } from "@/lib/types/reviews";
import { summaryRequest } from "@/lib/utils/realtime/call-messages";
import {
    boundTranscript,
    transcriptTurns,
} from "@/lib/utils/realtime/transcript";
import { wait } from "@/lib/utils/wait";

// The steps of one review call that don't depend on React, used by
// hooks/use-review-call.ts.

// How long the room counts the reviewer as working with code after a code
// tool, for the automatic layout.
const codeFocusMs = 45_000;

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
    transcript: [],
    codeActive: false,
    reviewerSpeaking: false,
};

const createLiveCall = (): LiveCall => ({
    firstHeard: new Map(),
    transcript: [],
    responding: false,
    ending: false,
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
// and interruptions, the transcript, whether it is replying or working with
// code, and a dropped connection.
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
    session.on("history_updated", (history) => {
        const seconds = live.connectedAt
            ? Math.round((performance.now() - live.connectedAt) / 1000)
            : 0;
        history.forEach(({ itemId }) => {
            if (!live.firstHeard.has(itemId))
                live.firstHeard.set(itemId, seconds);
        });
        live.transcript = transcriptTurns(history, live.firstHeard);
        update({ transcript: live.transcript });
    });
    session.on("transport_event", ({ type }) => {
        if (type === "response.created") live.responding = true;
        if (type === "response.done") live.responding = false;
    });
    session.on("agent_tool_start", (_context, _agent, { name }) => {
        if (!codeToolNameSchema.safeParse(name).success) return;
        update({ codeActive: true });
        clearTimeout(live.codeTimer);
        live.codeTimer = setTimeout(
            () => update({ codeActive: false }),
            codeFocusMs,
        );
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
