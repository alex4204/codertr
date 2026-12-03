"use client";

import {
    ChevronRightIcon,
    CodeBracketSquareIcon,
    PlusIcon,
} from "@heroicons/react/24/outline";
import { cn } from "cn";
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
import { TextLink } from "@/components/ui/link/text-link";
import type { Review } from "@/lib/types/reviews";
import {
    describeTarget,
    formatReviewDate,
    reviewStateLabels,
} from "@/lib/utils/reviews/describe-review";
import { reviewHref } from "@/lib/utils/reviews/review-href";
import { toggleItem } from "@/lib/utils/toggle-item";

// The reviews page's client body: one page of the signed-in user's reviews,
// newest first as the API returns them, or an empty state that points at the
// first one. Above the list, one row: a checkbox that selects the whole page,
// how many reviews are used (or, with a selection, how many are selected),
// the Actions menu and New review (disabled when every review is used). Each
// row shows what was reviewed, when, and its state, with a checkbox to
// select it; the rest of the row links to the review (its room, or its
// results once ended). Reviews that leave the page drop out of the
// selection.
const ReviewListPage = ({
    reviews,
    total,
    maxReviews,
}: {
    reviews: Review[];
    total: number;
    maxReviews: number;
}) => {
    const [selection, setSelection] = useState<string[]>([]);
    const reviewIds = reviews.map((review) => review.id);
    const selected = selection.filter((id) => reviewIds.includes(id));
    const count = selected.length;
    const allSelected = count > 0 && count === reviewIds.length;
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
            <div className="flex flex-wrap items-center gap-3 ps-4.25">
                <Checkbox
                    aria-label="Select every review on this page"
                    isSelected={allSelected}
                    isIndeterminate={count > 0 && !allSelected}
                    onChange={() => setSelection(allSelected ? [] : reviewIds)}
                />
                <p role="status" className="me-auto text-muted-foreground">
                    {count > 0
                        ? `${count} selected`
                        : `${total} of ${maxReviews} reviews used.${isFull ? " Delete a review to start a new one." : ""}`}
                </p>
                <ReviewBulkActions
                    reviewIds={reviewIds}
                    selected={selected}
                    onSelectedChange={setSelection}
                />
                <LinkButton href="/reviews/new" isDisabled={isFull}>
                    <PlusIcon aria-hidden="true" />
                    New review
                </LinkButton>
            </div>
            <ItemGroup>
                {reviews.map((review) => {
                    const isSelected = selected.includes(review.id);
                    return (
                        <div key={review.id} role="listitem">
                            <Item
                                variant="outline"
                                className={cn(
                                    "relative has-[a:hover]:bg-muted",
                                    isSelected && "bg-muted/60",
                                )}
                            >
                                <Checkbox
                                    aria-label={`Select ${review.repo.full_name}, ${describeTarget(review)}`}
                                    isSelected={isSelected}
                                    onChange={() =>
                                        setSelection(
                                            toggleItem(selected, review.id),
                                        )
                                    }
                                    className="z-10"
                                />
                                <ItemContent>
                                    <ItemTitle>
                                        <h3>
                                            {/* Stretched over the row, so
                                                the whole row opens the
                                                review, except the checkbox
                                                above it. */}
                                            <TextLink
                                                variant="plain"
                                                href={reviewHref(review)}
                                                className="after:absolute after:inset-0 after:rounded-md focus-visible:ring-0 focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
                                            >
                                                {review.repo.full_name}
                                            </TextLink>
                                        </h3>
                                    </ItemTitle>
                                    <ItemDescription>
                                        {describeTarget(review)} ·{" "}
                                        <time dateTime={review.created_at}>
                                            {formatReviewDate(
                                                review.created_at,
                                            )}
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
                    );
                })}
            </ItemGroup>
        </section>
    );
};

export { ReviewListPage };
