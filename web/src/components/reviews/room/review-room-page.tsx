"use client";

import { useMemo } from "react";

import { ReviewHeader } from "@/components/reviews/review-header";
import { ReviewMenu } from "@/components/reviews/review-menu";
import { ReviewTranscript } from "@/components/reviews/review-transcript";
import { CallControls } from "@/components/reviews/room/call-controls";
import { UserTile } from "@/components/reviews/room/user-tile";
import { VoiceOrb } from "@/components/reviews/voice-orb";
import { ReviewViewer } from "@/components/viewer/review-viewer";
import { useReviewCall } from "@/hooks/use-review-call";
import { useViewer } from "@/hooks/use-viewer";
import type { Review } from "@/lib/types/reviews";
import { reviewClient } from "@/lib/utils/reviews/review-client";
import { reviewModes } from "@/lib/utils/reviews/review-modes";
import { reviewReads } from "@/lib/utils/reviews/review-reads";
import { viewerDocuments } from "@/lib/utils/viewer/viewer-documents";

// The review room, laid out like a video call: the review's header with the
// call controls and its menu beside the title (the menu hides during a call,
// and the state badge follows the call), then the reviewer's and the user's
// tiles (the same size), the code viewer and the live captions, which always
// show so the layout doesn't shift. It owns the viewer state, the review's
// reads and the call, so the viewer and the reviewer's tools share them.
// On large screens the tiles' column sits beside the viewer and takes its
// height, with the captions filling it under the tiles; smaller screens
// stack them.
const ReviewRoomPage = ({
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
                {/* Columns are minmax(0, …) so a long line of code scrolls
                    inside the viewer instead of widening it. */}
                <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:h-[78dvh] lg:min-h-112 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)]">
                    <div className="grid grid-cols-2 content-start gap-3 lg:grid-cols-1">
                        <VoiceOrb
                            name="Reviewer"
                            live={live}
                            speaking={call.state.reviewerSpeaking}
                            getLevel={call.reviewerLevel}
                            orbClassName="size-24 lg:size-28"
                        />
                        <UserTile
                            githubLogin={githubLogin}
                            live={live}
                            muted={call.state.muted}
                            getLevel={call.userLevel}
                            avatarClassName="size-20 lg:size-24"
                        />
                    </div>
                    <div className="h-[78dvh] min-h-112 min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-auto lg:min-h-0">
                        <ReviewViewer
                            mode={review.target.mode}
                            viewer={viewer}
                            documents={documents}
                        />
                    </div>
                    <ReviewTranscript
                        title="Captions"
                        size="sm"
                        turns={call.state.captions}
                        className="h-56 lg:col-start-1 lg:row-start-2 lg:h-auto lg:min-h-0"
                    />
                </div>
            </section>
        </>
    );
};

export { ReviewRoomPage };
