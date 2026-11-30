import type { RealtimeSession } from "@openai/agents-realtime";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { Viewer } from "@/hooks/use-viewer";
import { realtimeSessionSchema, type CallState } from "@/lib/types/realtime";
import type { Review, Summary, TranscriptTurn } from "@/lib/types/reviews";
import { openCallAudio, type CallAudio } from "@/lib/utils/realtime/call-audio";
import {
    selectionNote,
    summaryRequest,
} from "@/lib/utils/realtime/call-messages";
import { createReviewSession } from "@/lib/utils/realtime/review-session";
import { reviewToolHandlers } from "@/lib/utils/realtime/review-tools";
import {
    boundTranscript,
    transcriptTurns,
} from "@/lib/utils/realtime/transcript";
import type { ReviewClient } from "@/lib/utils/reviews/review-client";
import type { ReviewReads } from "@/lib/utils/reviews/review-reads";
import { wait } from "@/lib/utils/wait";

// How long ending waits for the reviewer's summary, and for a reply in
// progress to finish before asking for it.
const summaryWaitMs = 10_000;
const replyWaitMs = 5_000;

// How long the room counts the reviewer as working with code after a code
// tool, for the automatic layout.
const codeFocusMs = 45_000;
const codeTools = new Set([
    "show_code",
    "read_file",
    "read_diff",
    "list_changes",
]);

// `start` failures the user can try again after (never automatically).
const retryable = new Set([
    "capacity_exceeded",
    "rate_limited",
    "network_error",
    "integration_unavailable",
]);

// A page that closes mid-call can still send `end`: a keepalive request,
// whose body browsers cap at 64 KiB.
const keepaliveLimit = 60_000;

// Everything that belongs to one call and changes outside React's render.
type LiveCall = {
    session?: RealtimeSession;
    audio?: CallAudio;
    connectedAt?: number;
    firstHeard: Map<string, number>;
    transcript: TranscriptTurn[];
    summary?: Summary;
    summaryArrived?: () => void;
    responding: boolean;
    ending: boolean;
    sentSelection?: string;
    codeTimer?: ReturnType<typeof setTimeout>;
};

const newCall = (): LiveCall => ({
    firstHeard: new Map(),
    transcript: [],
    responding: false,
    ending: false,
});

// Waits until `done()` is true, checking every 100 ms, for at most `limit`.
const waitUntil = async (done: () => boolean, limit: number) => {
    const until = Date.now() + limit;
    while (!done() && Date.now() < until) await wait(100);
};

// One review call, from the Start press to the results: microphone and
// playback, the Realtime session with FastAPI's settings, the reviewer's
// tools on the shared viewer and reads, the transcript, the time limit,
// selections sent as context, and ending with a summary. Start is only ever
// called from the user's press: each start is paid for and can't be retried.
const useReviewCall = ({
    review,
    reads,
    client,
    viewer,
}: {
    review: Review;
    reads: ReviewReads;
    client: ReviewClient;
    viewer: Viewer;
}) => {
    const router = useRouter();
    const [state, setState] = useState<CallState>({
        phase: "ready",
        muted: false,
        transcript: [],
        codeActive: false,
    });
    const call = useRef<LiveCall>(newCall());
    const update = (patch: Partial<CallState>) =>
        setState((current) => ({ ...current, ...patch }));

    // Ends the call once: asks for the summary if the call was live, closes
    // the connection and audio, submits the transcript and goes to results.
    const finish = useCallback(
        async (outcome: "completed" | "interrupted") => {
            const live = call.current;
            if (live.ending) return;
            live.ending = true;
            setState((current) => ({ ...current, phase: "ending" }));
            await live.audio?.setMuted(true).catch(() => undefined);

            const { session } = live;
            if (
                outcome === "completed" &&
                session &&
                live.connectedAt !== undefined
            ) {
                await waitUntil(() => !live.responding, replyWaitMs);
                const arrived = new Promise<void>((resolve) => {
                    live.summaryArrived = resolve;
                    if (live.summary) resolve();
                });
                session.transport.sendEvent({
                    type: "conversation.item.create",
                    item: {
                        type: "message",
                        role: "system",
                        content: [{ type: "input_text", text: summaryRequest }],
                    },
                });
                session.transport.sendEvent({ type: "response.create" });
                await Promise.race([arrived, wait(summaryWaitMs)]);
            }

            session?.close();
            await live.audio?.close();
            const ended = await client.end({
                outcome,
                transcript: boundTranscript(live.transcript),
                summary: live.summary ?? null,
            });
            if (!ended.success && ended.error.code !== "review_ended") {
                setState((current) => ({
                    ...current,
                    phase: "failed",
                    message: ended.error.message,
                }));
                return;
            }
            router.push(`/reviews/${review.id}/results`);
        },
        [client, review.id, router],
    );

    const start = useCallback(async () => {
        if (state.phase !== "ready") return;
        const live = newCall();
        call.current = live;
        update({ phase: "starting", message: undefined });

        // The microphone first: a refusal costs nothing.
        const audio = await openCallAudio((pcm) => {
            if (live.connectedAt !== undefined && !live.ending)
                live.session?.sendAudio(pcm);
        }).catch(() => null);
        if (!audio) {
            update({
                phase: "ready",
                message:
                    "Allow microphone access in your browser to start the review.",
            });
            return;
        }
        live.audio = audio;

        const started = await client.start();
        if (!started.success) {
            await audio.close();
            const again = retryable.has(started.error.code);
            update({
                phase: again ? "ready" : "failed",
                message: started.error.message,
            });
            if (!again) router.refresh();
            return;
        }

        const settings = realtimeSessionSchema.safeParse(
            started.data.realtime.session,
        );
        if (!settings.success) {
            await audio.close();
            await client.end({
                outcome: "interrupted",
                transcript: [],
                summary: null,
            });
            update({
                phase: "failed",
                message:
                    "The voice session couldn't be set up because the service didn't send its settings.",
            });
            return;
        }

        const handlers = reviewToolHandlers({
            mode: review.target.mode,
            reads,
            client,
            open: viewer.open,
            // Let the tool's answer go back first.
            onEndRequested: () =>
                void wait(500).then(() => finish("completed")),
            onSummary: (summary) => {
                live.summary = summary;
                live.summaryArrived?.();
            },
        });
        const session = createReviewSession(
            started.data.realtime,
            settings.data,
            handlers,
        );
        live.session = session;
        session.on("audio", (event) =>
            audio.play(event.data, event.responseId),
        );
        session.on("audio_interrupted", () => audio.interrupt());
        session.on("history_updated", (history) => {
            const seconds =
                live.connectedAt === undefined
                    ? 0
                    : Math.round((performance.now() - live.connectedAt) / 1000);
            history.forEach((item) => {
                if (!live.firstHeard.has(item.itemId))
                    live.firstHeard.set(item.itemId, seconds);
            });
            live.transcript = transcriptTurns(history, live.firstHeard);
            update({ transcript: live.transcript });
        });
        session.on("agent_tool_start", (_context, _agent, tool) => {
            if (!codeTools.has(tool.name)) return;
            update({ codeActive: true });
            clearTimeout(live.codeTimer);
            live.codeTimer = setTimeout(
                () => update({ codeActive: false }),
                codeFocusMs,
            );
        });
        session.on("transport_event", (event) => {
            if (event.type === "response.created") live.responding = true;
            if (event.type === "response.done") live.responding = false;
        });
        session.transport.on("connection_change", (status) => {
            if (status === "disconnected" && live.connectedAt !== undefined)
                void finish("interrupted");
        });

        update({ phase: "connecting" });
        const connectBy = started.data.realtime.expires_at * 1000 - Date.now();
        const connected = await Promise.race([
            session
                .connect({ apiKey: started.data.realtime.client_secret })
                .then(() => true)
                .catch(() => false),
            wait(Math.max(0, connectBy)).then(() => false),
        ]);
        const confirmed = connected && (await client.connected()).success;
        if (!confirmed) {
            await finish("interrupted");
            return;
        }
        live.connectedAt = performance.now();
        update({
            phase: "live",
            endsAt: Date.now() + started.data.max_duration_seconds * 1000,
        });
    }, [
        state.phase,
        client,
        reads,
        review.target.mode,
        router,
        viewer.open,
        finish,
    ]);

    const toggleMute = useCallback(async () => {
        const muted = !state.muted;
        await call.current.audio?.setMuted(muted);
        update({ muted });
    }, [state.muted]);

    // The time limit ends the call like the End button.
    useEffect(() => {
        if (state.phase !== "live" || state.endsAt === undefined) return;
        const timer = setTimeout(
            () => void finish("completed"),
            Math.max(0, state.endsAt - Date.now()),
        );
        return () => clearTimeout(timer);
    }, [state.phase, state.endsAt, finish]);

    // The user's selection goes to the reviewer as context, once per change.
    const { selection } = viewer.state;
    useEffect(() => {
        const live = call.current;
        if (state.phase !== "live" || !selection || !live.session) return;
        const key = `${selection.documentKey}:${selection.side}:${selection.range.start}-${selection.range.end}`;
        if (live.sentSelection === key) return;
        live.sentSelection = key;
        void reads.file(selection.path, selection.side).then((file) =>
            live.session?.transport.sendEvent({
                type: "conversation.item.create",
                item: {
                    type: "message",
                    role: "system",
                    content: [
                        {
                            type: "input_text",
                            text: selectionNote(
                                selection,
                                file.success ? file.data.file : undefined,
                            ),
                        },
                    ],
                },
            }),
        );
    }, [state.phase, selection, reads]);

    // Leaving the page mid-call still ends the review, as interrupted, with
    // the transcript so far (the oldest turns dropped to fit a keepalive).
    useEffect(() => {
        if (state.phase !== "live") return;
        const leave = () => {
            const live = call.current;
            if (live.ending) return;
            live.ending = true;
            const body = (turns: TranscriptTurn[]): string => {
                const json = JSON.stringify({
                    outcome: "interrupted",
                    transcript: turns,
                    summary: null,
                });
                return json.length <= keepaliveLimit || turns.length === 0
                    ? json
                    : body(turns.slice(1));
            };
            void fetch(`/api/reviews/${review.id}/end`, {
                method: "POST",
                keepalive: true,
                headers: { "Content-Type": "application/json" },
                body: body(boundTranscript(live.transcript)),
            }).catch(() => undefined);
            live.session?.close();
        };
        window.addEventListener("pagehide", leave);
        return () => window.removeEventListener("pagehide", leave);
    }, [state.phase, review.id]);

    // Leaving the room by navigation closes the connection and audio; the
    // review becomes interrupted when its deadline passes.
    useEffect(
        () => () => {
            const live = call.current;
            live.ending = true;
            clearTimeout(live.codeTimer);
            live.session?.close();
            void live.audio?.close();
        },
        [],
    );

    const reviewerLevel = useCallback(
        () => call.current.audio?.reviewerLevel() ?? 0,
        [],
    );
    const userLevel = useCallback(
        () => call.current.audio?.userLevel() ?? 0,
        [],
    );

    return {
        state,
        start,
        end: useCallback(() => finish("completed"), [finish]),
        toggleMute,
        reviewerLevel,
        userLevel,
    };
};

type ReviewCall = ReturnType<typeof useReviewCall>;

export { useReviewCall, type ReviewCall };
