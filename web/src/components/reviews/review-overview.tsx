import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";

import { DeleteReviewButton } from "@/components/reviews/delete-review-button";
import { Badge } from "@/components/ui/badge/badge";
import { Card } from "@/components/ui/card/card";
import { CardAction } from "@/components/ui/card/card-action";
import { CardDescription } from "@/components/ui/card/card-description";
import { CardFooter } from "@/components/ui/card/card-footer";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import type { Review } from "@/lib/types/reviews";
import {
    describeTarget,
    formatReviewDate,
    reviewStateLabels,
} from "@/lib/utils/reviews/describe-review";
import { reviewModes } from "@/lib/utils/reviews/review-modes";

// What a review is of: the repository, the pinned target and its state, with
// a delete action unless `canDelete` is false (during a call), and the
// room's call controls as `children`, so they sit at the top of the page.
const ReviewOverview = ({
    review,
    canDelete = true,
    children,
}: {
    review: Review;
    canDelete?: boolean;
    children?: ReactNode;
}) => (
    <Card>
        <CardHeader>
            <CardDescription>
                {reviewModes[review.target.mode].label}
            </CardDescription>
            {canDelete && (
                <CardAction>
                    <DeleteReviewButton reviewId={review.id} />
                </CardAction>
            )}
            <CardTitle>
                <h2>
                    <a
                        href={review.repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {review.repo.full_name}
                        <ArrowTopRightOnSquareIcon
                            className="size-4"
                            aria-hidden="true"
                        />
                        <span className="sr-only">(opens GitHub)</span>
                    </a>
                </h2>
            </CardTitle>
            {review.repo.description && (
                <CardDescription>{review.repo.description}</CardDescription>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-2 text-sm text-muted-foreground">
                <Badge variant="secondary">
                    {reviewStateLabels[review.state]}
                </Badge>
                <span>{describeTarget(review)}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={review.created_at}>
                    {formatReviewDate(review.created_at)}
                </time>
            </div>
        </CardHeader>
        {children && <CardFooter className="border-t">{children}</CardFooter>}
    </Card>
);

export { ReviewOverview };
