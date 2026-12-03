import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
    realtimeSessionSchema,
    retryableStartErrorSchema,
    type CallState,
} from "@/lib/types/realtime";
import type {
    Review,
    ReviewClient,
    ReviewEnd,
    ReviewReads,
} from "@/lib/types/reviews";
import type { Viewer } from "@/lib/types/viewer";
import { openCallAudio } from "@/lib/utils/realtime/call-audio";
import { selectionNote } from "@/lib/utils/realtime/call-messages";
import {
    connectInTime,
    createLiveCall,
    initialCallState,
    endOnLeave,
    followSession,
    letReplyFinish,
    sendNote,
} from "@/lib/utils/realtime/review-call";
import { createReviewSession } from "@/lib/utils/realtime/review-session";
import { reviewToolHandlers } from "@/lib/utils/realtime/review-tools";
import { startErrorMessage } from "@/lib/utils/realtime/start-errors";
import { boundTranscript } from "@/lib/utils/realtime/transcript";
import { wait } from "@/lib/utils/wait";

// One review call, from the Start press to the results. Start is only ever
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
    const [state, setState] = useState(initialCallState);
    const call = useRef(createLiveCall());
    // Applies a change to the call's state. A message (why the call couldn't
    // start, or went wrong) is shown as an error toast.
    const update = useCallback((patch: Partial<CallState>) => {
        if (patch.message) toast.error(patch.message);
        setState((current) => ({ ...current, ...patch }));
    }, []);

    // Ends the call once: the reviewer's sentence when it was live and
    // completed, then the connection, the audio, `end` (the API writes the
    // summary) and the results page.
    const finish = useCallback(
        async (outcome: ReviewEnd["outcome"]) => {
            const live = call.current;
            if (live.ending) return;
            live.ending = true;
            update({ phase: "ending" });
            await live.audio?.setMuted(true);
            if (outcome === "completed" && live.connectedAt)
                await letReplyFinish(live);
            live.session?.close();
            await live.audio?.close();

            const ended = await client.end({
                outcome,
                transcript: boundTranscript(live.transcript),
            });
            if (ended.success || ended.error.code === "review_ended") {
                toast.success("Review ended", {
                    description: "Your summary is on its way.",
                });
                router.push(`/reviews/${review.id}/results`);
            } else update({ phase: "failed", message: ended.error.message });
        },
        [client, review.id, router, update],
    );

    // The microphone first (a refusal costs nothing), then one `start`, the
    // session with FastAPI's settings, and `connected` once the provider is.
    const start = useCallback(async () => {
        const live = createLiveCall();
        call.current = live;
        update({ phase: "starting", message: undefined });

        const audio = await openCallAudio((pcm) => {
            if (live.connectedAt && !live.ending) live.session?.sendAudio(pcm);
        }).catch(() => null);
        if (!audio)
            return update({
                phase: "ready",
                message: "Allow microphone access in your browser to start.",
            });
        live.audio = audio;

        const started = await client.start();
        if (!started.success) {
            await audio.close();
            const again = retryableStartErrorSchema.safeParse(
                started.error.code,
            ).success;
            update({
                phase: again ? "ready" : "failed",
                message: startErrorMessage(started.error),
            });
            if (!again) router.refresh();
            return;
        }

        const { realtime, max_duration_seconds: maxSeconds } = started.data;
        const settings = realtimeSessionSchema.safeParse(realtime.session);
        if (!settings.success) {
            await audio.close();
            await client.end({
                outcome: "interrupted",
                transcript: [],
            });
            return update({
                phase: "failed",
                message:
                    "The voice session couldn't be set up because the service didn't send its settings.",
            });
        }

        const session = createReviewSession(
            realtime,
            settings.data,
            reviewToolHandlers({
                mode: review.target.mode,
                reads,
                client,
                open: viewer.open,
                reveal: viewer.reveal,
                // After the tool's answer has gone back.
                onEndRequested: () =>
                    void wait(500).then(() => finish("completed")),
            }),
        );
        live.session = session;
        followSession(session, live, audio, update, () =>
            finish("interrupted"),
        );

        update({ phase: "connecting" });
        const connected =
            (await connectInTime(session, realtime)) &&
            (await client.connected()).success;
        if (!connected) return finish("interrupted");
        live.connectedAt = performance.now();
        update({ phase: "live", endsAt: Date.now() + maxSeconds * 1000 });
        // Nothing else asks for a reply until the user speaks, so ask for the
        // reviewer's one-sentence greeting.
        session.transport.sendEvent({ type: "response.create" });
    }, [
        client,
        finish,
        reads,
        review.target.mode,
        router,
        update,
        viewer.open,
        viewer.reveal,
    ]);

    const toggleMute = useCallback(async () => {
        await call.current.audio?.setMuted(!state.muted);
        update({ muted: !state.muted });
    }, [state.muted, update]);

    // The time limit ends the call like the End button.
    useEffect(() => {
        if (state.phase !== "live" || !state.endsAt) return;
        const timer = setTimeout(
            () => finish("completed"),
            state.endsAt - Date.now(),
        );
        return () => clearTimeout(timer);
    }, [state.phase, state.endsAt, finish]);

    // The user's selection goes to the reviewer as context, once per change.
    const { selection } = viewer.state;
    useEffect(() => {
        const { session } = call.current;
        if (state.phase !== "live" || !selection || !session) return;
        const key = JSON.stringify(selection);
        if (call.current.sentSelection === key) return;
        call.current.sentSelection = key;
        void reads
            .file(selection.path, selection.side)
            .then((file) =>
                sendNote(
                    session,
                    selectionNote(
                        selection,
                        file.success ? file.data.file : undefined,
                    ),
                ),
            );
    }, [state.phase, selection, reads]);

    // Closing the page mid-call still ends the review, as interrupted.
    useEffect(() => {
        if (state.phase !== "live") return;
        const leave = () => {
            const live = call.current;
            if (live.ending) return;
            live.ending = true;
            endOnLeave(review.id, live.transcript);
            live.session?.close();
        };
        window.addEventListener("pagehide", leave);
        return () => window.removeEventListener("pagehide", leave);
    }, [state.phase, review.id]);

    // Leaving the room another way closes the connection and audio; the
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

    return {
        state,
        start,
        end: useCallback(() => finish("completed"), [finish]),
        toggleMute,
        reviewerLevel: useCallback(
            () => call.current.audio?.reviewerLevel() ?? 0,
            [],
        ),
        userLevel: useCallback(() => call.current.audio?.userLevel() ?? 0, []),
    };
};

export { useReviewCall };
