"use client";

import {
    ChevronRightIcon,
    CodeBracketSquareIcon,
    PlusIcon,
} from "@heroicons/react/24/outline";
import { useState } from "react";

import { ReviewBulkActions } from "@/components/reviews/review-bulk-actions";
import { Badge } from "@/components/ui/badge/badge";
import { LinkButton } from "@/components/ui/button/link-button";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty } from "@/components/ui/empty/empty";
import { EmptyContent } from "@/components/ui/empty/empty-content";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";
import { Item } from "@/components/ui/item/item";
import { ItemActions } from "@/components/ui/item/item-actions";
import { ItemContent } from "@/components/ui/item/item-content";
import { ItemDescription } from "@/components/ui/item/item-description";
import { ItemGroup } from "@/components/ui/item/item-group";
import { ItemTitle } from "@/components/ui/item/item-title";
import type { Review } from "@/lib/types/reviews";
import {
    describeTarget,
    formatReviewDate,
    reviewStateLabels,
} from "@/lib/utils/reviews/describe-review";
import { reviewHref } from "@/lib/utils/reviews/review-href";
import { toggleItem } from "@/lib/utils/toggle-item";

// The signed-in user's reviews, newest first as the API returns them, or an
// empty state that points at the first one. Each row shows what was reviewed,
// when, and its state, and links to the review: its room, or its results
// once it has ended. A checkbox beside each row selects it, so several can
// be deleted at once from the bar above. Reviews that leave the page (once
// deleted, say) drop out of the selection.
const ReviewList = ({ reviews }: { reviews: Review[] }) => {
    const [selection, setSelection] = useState<string[]>([]);
    const selected = selection.filter((id) =>
        reviews.some((review) => review.id === id),
    );

    return reviews.length === 0 ? (
        <Empty className="border">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <CodeBracketSquareIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>
                    <h2>No reviews yet</h2>
                </EmptyTitle>
                <EmptyDescription>
                    Pick a public GitHub repository, branch or pull request and
                    talk it through.
                </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
                <LinkButton href="/reviews/new">
                    <PlusIcon aria-hidden="true" />
                    New review
                </LinkButton>
            </EmptyContent>
        </Empty>
    ) : (
        <section aria-labelledby="reviews-heading" className="space-y-4">
            <h2 id="reviews-heading" className="sr-only">
                Your reviews
            </h2>
            <ReviewBulkActions
                reviewIds={reviews.map((review) => review.id)}
                selected={selected}
                onSelectedChange={setSelection}
            />
            <ItemGroup>
                {reviews.map((review) => (
                    <div
                        key={review.id}
                        role="listitem"
                        className="flex items-center gap-3"
                    >
                        <Checkbox
                            aria-label={`Select ${review.repo.full_name}, ${describeTarget(review)}`}
                            isSelected={selected.includes(review.id)}
                            onChange={() =>
                                setSelection(toggleItem(selected, review.id))
                            }
                            className="ms-4"
                        />
                        <Item
                            variant="outline"
                            href={reviewHref(review)}
                            className="min-w-0 flex-1"
                        >
                            <ItemContent>
                                <ItemTitle>
                                    <h3>{review.repo.full_name}</h3>
                                </ItemTitle>
                                <ItemDescription>
                                    {describeTarget(review)} ·{" "}
                                    <time dateTime={review.created_at}>
                                        {formatReviewDate(review.created_at)}
                                    </time>
                                </ItemDescription>
                            </ItemContent>
                            <ItemActions>
                                <Badge variant="secondary">
                                    {reviewStateLabels[review.state]}
                                </Badge>
                                <ChevronRightIcon
                                    className="size-4 text-muted-foreground"
                                    aria-hidden="true"
                                />
                            </ItemActions>
                        </Item>
                    </div>
                ))}
            </ItemGroup>
        </section>
    );
};

export { ReviewList };
