"use client";

import { cn } from "cn";
import { useMemo } from "react";

import { ReviewHeader } from "@/components/reviews/review-header";
import { ReviewMenu } from "@/components/reviews/review-menu";
import { ReviewTranscript } from "@/components/reviews/review-transcript";
import { CallControls } from "@/components/reviews/room/call-controls";
import { UserTile } from "@/components/reviews/room/user-tile";
import { VoiceOrb } from "@/components/reviews/voice-orb";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { ReviewViewer } from "@/components/viewer/review-viewer";
import { useReviewCall } from "@/hooks/use-review-call";
import { useViewer } from "@/hooks/use-viewer";
import type { Review } from "@/lib/types/reviews";
import { reviewClient } from "@/lib/utils/reviews/review-client";
import { reviewModes } from "@/lib/utils/reviews/review-modes";
import { reviewReads } from "@/lib/utils/reviews/review-reads";
import { resolveLayout, roomLayout } from "@/lib/utils/reviews/room-layouts";
import { viewerDocuments } from "@/lib/utils/viewer/viewer-documents";

// The review room, laid out like a video call: the review's header with the
// call controls and its menu beside the title (the menu hides during a call,
// and the state badge follows the call), then the reviewer's and the user's
// tiles (the same size), the code viewer and the live captions, which always
// show so the layout doesn't shift. It owns the viewer state, the review's
// reads and the call, so the viewer and the reviewer's tools share them.
// Rooms are side by side for now (roomLayout): the tiles' column takes the
// viewer's height, with the captions filling it under the tiles. Code focus
// and call focus (tiles small above the code, or no code) remain supported.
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

    const live = call.state.phase === "live";
    const layout = resolveLayout(roomLayout, {
        live,
        codeActive: call.state.codeActive,
        hasOpenCode: viewer.state.documents.length > 0,
    });

    const side = layout === "side";

    return (
        <>
            <ReviewHeader
                review={review}
                state={
                    call.state.phase === "live"
                        ? "active"
                        : call.state.phase === "connecting"
                          ? "connecting"
                          : review.state
                }
                label={reviewModes[review.target.mode].label}
                actions={
                    <>
                        <CallControls
                            state={call.state}
                            startable={review.state === "ready"}
                            resultsHref={`/reviews/${review.id}/results`}
                            onStart={call.start}
                            onToggleMute={call.toggleMute}
                            onEnd={call.end}
                        />
                        {(call.state.phase === "ready" ||
                            call.state.phase === "failed") && (
                            <ReviewMenu reviewId={review.id} />
                        )}
                    </>
                }
            />
            <section aria-label="Review room" className="space-y-6">
                {call.state.message && (
                    <Alert variant="destructive">
                        <AlertDescription>
                            {call.state.message}
                        </AlertDescription>
                    </Alert>
                )}
                <div
                    className={cn(
                        "grid gap-4",
                        side &&
                            "lg:h-[78dvh] lg:min-h-112 lg:grid-cols-[minmax(16rem,20rem)_1fr]",
                        side && "lg:grid-rows-[auto_minmax(0,1fr)]",
                    )}
                >
                    <div
                        className={cn(
                            "grid content-start gap-3",
                            layout === "call" && "sm:grid-cols-2",
                            layout === "code" && "grid-cols-2 lg:w-96",
                            side && "grid-cols-2 lg:grid-cols-1",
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
                                side && "size-24 lg:size-28",
                                layout === "call" && "size-40 sm:size-56",
                            )}
                        />
                        <UserTile
                            githubLogin={githubLogin}
                            live={live}
                            muted={call.state.muted}
                            getLevel={call.userLevel}
                            className={cn(layout === "code" && "p-3")}
                            avatarClassName={cn(
                                layout === "code" && "size-10",
                                side && "size-20 lg:size-24",
                                layout === "call" && "size-32 sm:size-44",
                            )}
                        />
                    </div>
                    <div
                        className={cn(
                            "h-[78dvh] min-h-112",
                            layout === "call" && "hidden",
                            side && "lg:h-auto lg:min-h-0",
                            side &&
                                "lg:col-start-2 lg:row-span-2 lg:row-start-1",
                        )}
                    >
                        <ReviewViewer
                            mode={review.target.mode}
                            viewer={viewer}
                            documents={documents}
                        />
                    </div>
                    <ReviewTranscript
                        title="Captions"
                        size="sm"
                        turns={call.state.transcript}
                        className={cn(
                            "h-56",
                            side &&
                                "lg:col-start-1 lg:row-start-2 lg:h-auto lg:min-h-0",
                        )}
                    />
                </div>
            </section>
        </>
    );
};

export { ReviewRoom };
