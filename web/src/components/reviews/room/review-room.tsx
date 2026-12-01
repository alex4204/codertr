"use client";

import { cn } from "cn";
import { useMemo, useState, useSyncExternalStore } from "react";

import { ReviewOverview } from "@/components/reviews/review-overview";
import { ReviewTranscript } from "@/components/reviews/review-transcript";
import { CallControls } from "@/components/reviews/room/call-controls";
import { UserTile } from "@/components/reviews/room/user-tile";
import { VoiceOrb } from "@/components/reviews/voice-orb";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { ReviewViewer } from "@/components/viewer/review-viewer";
import { useReviewCall } from "@/hooks/use-review-call";
import { useViewer } from "@/hooks/use-viewer";
import type { RoomLayout } from "@/lib/types/realtime";
import type { Review } from "@/lib/types/reviews";
import { reviewClient } from "@/lib/utils/reviews/review-client";
import { reviewReads } from "@/lib/utils/reviews/review-reads";
import {
    readStoredLayout,
    resolveLayout,
    storeLayout,
    subscribeToStoredLayout,
} from "@/lib/utils/reviews/room-layouts";
import { viewerDocuments } from "@/lib/utils/viewer/viewer-documents";

// The review room, laid out like a video call: the review's overview card
// with the call controls at the top, then the reviewer's orb and the user's
// tile, the code viewer and captions. Side by side gives the tiles' column
// the viewer's height: the live captions fill it under the tiles, or the
// tiles share it when captions are off. Elsewhere captions go below. It owns the
// viewer state, the review's reads and the call, so the viewer and the
// reviewer's tools share them. Side by side puts the tiles beside the code,
// code focus shrinks them above it, call focus hides the code; automatic
// follows what the reviewer is doing.
const ReviewRoom = ({
    review,
    githubLogin,
}: {
    review: Review;
    githubLogin?: string;
}) => {
    const client = useMemo(() => reviewClient(review.id), [review.id]);
    const reads = useMemo(() => reviewReads(client), [client]);
    const documents = useMemo(() => viewerDocuments(reads), [reads]);
    const viewer = useViewer();
    const call = useReviewCall({ review, reads, client, viewer });
    const [captions, setCaptions] = useState(false);

    // The remembered layout (automatic on the server, so the first render
    // matches) until the user picks one.
    const remembered = useSyncExternalStore(
        subscribeToStoredLayout,
        readStoredLayout,
        () => "auto" as const,
    );
    const [picked, setPicked] = useState<RoomLayout>();
    const chosen = picked ?? remembered;
    const live = call.state.phase === "live";
    const layout = resolveLayout(chosen, {
        live,
        codeActive: call.state.codeActive,
        hasOpenCode: viewer.state.documents.length > 0,
    });

    const side = layout === "side";
    const sideCaptions = side && captions;

    return (
        <section aria-label="Review room" className="space-y-4">
            <ReviewOverview
                review={review}
                canDelete={
                    call.state.phase === "ready" ||
                    call.state.phase === "failed"
                }
            >
                <CallControls
                    state={call.state}
                    startable={review.state === "ready"}
                    resultsHref={`/reviews/${review.id}/results`}
                    captions={captions}
                    layout={chosen}
                    onStart={call.start}
                    onToggleMute={call.toggleMute}
                    onToggleCaptions={setCaptions}
                    onLayout={(layout) => {
                        setPicked(layout);
                        storeLayout(layout);
                    }}
                    onEnd={call.end}
                />
            </ReviewOverview>
            {call.state.message && (
                <Alert variant="destructive">
                    <AlertDescription>{call.state.message}</AlertDescription>
                </Alert>
            )}
            <div
                className={cn(
                    "grid gap-4",
                    side &&
                        "lg:h-[70dvh] lg:min-h-96 lg:grid-cols-[minmax(16rem,20rem)_1fr]",
                    sideCaptions && "lg:grid-rows-[auto_minmax(0,1fr)]",
                )}
            >
                <div
                    className={cn(
                        "grid content-start gap-3",
                        layout === "call" && "sm:grid-cols-2",
                        layout === "code" && "grid-cols-2 lg:w-96",
                        side && "grid-cols-2 lg:grid-cols-1",
                        side &&
                            !captions &&
                            "lg:auto-rows-fr lg:content-stretch",
                    )}
                >
                    <VoiceOrb
                        name="Reviewer"
                        live={live}
                        speaking={call.state.reviewerSpeaking}
                        getLevel={call.reviewerLevel}
                        className={cn(layout === "code" && "p-3")}
                        orbClassName={cn(
                            layout === "code" && "size-12",
                            side &&
                                (captions
                                    ? "size-24 lg:size-28"
                                    : "size-24 lg:size-40"),
                            layout === "call" && "size-40 sm:size-56",
                        )}
                    />
                    <UserTile
                        githubLogin={githubLogin}
                        live={live}
                        muted={call.state.muted}
                        getLevel={call.userLevel}
                        compact={layout === "code"}
                    />
                </div>
                <div
                    className={cn(
                        "h-[70dvh] min-h-96",
                        layout === "call" && "hidden",
                        side && "lg:h-auto lg:min-h-0",
                        sideCaptions &&
                            "lg:col-start-2 lg:row-span-2 lg:row-start-1",
                    )}
                >
                    <ReviewViewer
                        mode={review.target.mode}
                        viewer={viewer}
                        documents={documents}
                    />
                </div>
                {captions && (
                    <ReviewTranscript
                        turns={call.state.transcript}
                        className={cn(
                            "max-h-72",
                            sideCaptions &&
                                "lg:col-start-1 lg:row-start-2 lg:max-h-none lg:min-h-0",
                        )}
                    />
                )}
            </div>
        </section>
    );
};

export { ReviewRoom };
