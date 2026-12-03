"use client";

import { CodeBracketSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import type { Selection } from "react-aria-components";

import { ReviewBulkActions } from "@/components/reviews/review-bulk-actions";
import { ReviewCardList } from "@/components/reviews/review-card-list";
import { ReviewTable } from "@/components/reviews/review-table";
import { LinkButton } from "@/components/ui/button/link-button";
import { Empty } from "@/components/ui/empty/empty";
import { EmptyContent } from "@/components/ui/empty/empty-content";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";
import type { Review } from "@/lib/types/reviews";
import { reviewListView } from "@/lib/utils/reviews/review-list-view";

// The reviews page's client body: one page of the signed-in user's reviews,
// newest first as the API returns them, or an empty state that points at the
// first one. Above them, how many reviews are used, the Actions menu for the
// selected ones and New review (disabled when every review is used). The
// reviews show as a selectable table, or as the earlier cards (no selection
// or Actions) when lib/utils/reviews/review-list-view.ts says so.
const ReviewListPage = ({
    reviews,
    total,
    maxReviews,
}: {
    reviews: Review[];
    total: number;
    maxReviews: number;
}) => {
    const [selection, setSelection] = useState<Selection>(new Set());
    const reviewIds = reviews.map((review) => review.id);
    // Only reviews still on the page count (a deleted one drops out).
    const selected =
        selection === "all"
            ? reviewIds
            : reviewIds.filter((id) => selection.has(id));
    const isFull = total >= maxReviews;

    if (reviews.length === 0)
        return (
            <Empty className="border">
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <CodeBracketSquareIcon aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle>
                        <h2>No reviews yet</h2>
                    </EmptyTitle>
                    <EmptyDescription>
                        Pick a public GitHub repository, branch or pull request
                        and talk it through.
                    </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                    <LinkButton href="/reviews/new">
                        <PlusIcon aria-hidden="true" />
                        New review
                    </LinkButton>
                </EmptyContent>
            </Empty>
        );

    return (
        <section aria-labelledby="reviews-heading" className="space-y-4">
            <h2 id="reviews-heading" className="sr-only">
                Your reviews
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-muted-foreground">
                    {total} of {maxReviews} reviews used.
                    {isFull && " Delete a review to start a new one."}
                </p>
                <div className="flex items-center gap-2">
                    {reviewListView === "table" && (
                        <ReviewBulkActions
                            reviewIds={reviewIds}
                            selected={selected}
                            onSelectedChange={(ids) =>
                                setSelection(new Set(ids))
                            }
                        />
                    )}
                    <LinkButton href="/reviews/new" isDisabled={isFull}>
                        <PlusIcon aria-hidden="true" />
                        New review
                    </LinkButton>
                </div>
            </div>
            {reviewListView === "table" ? (
                <ReviewTable
                    reviews={reviews}
                    selectedKeys={selection}
                    onSelectionChange={setSelection}
                />
            ) : (
                <ReviewCardList reviews={reviews} />
            )}
        </section>
    );
};

export { ReviewListPage };
