import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge/badge";
import { TextLink } from "@/components/ui/link/text-link";
import { PageHeader } from "@/components/ui/page-header";
import { Separator } from "@/components/ui/separator";
import type { Review, ReviewState } from "@/lib/types/reviews";
import {
    describeTarget,
    formatReviewDate,
    reviewStateLabels,
} from "@/lib/utils/reviews/describe-review";

// A review page's heading, shared by the room and the results: back to the
// list, then the page header with `label` (the kind of page), what was
// reviewed as the title (linking to GitHub), its description and `actions`
// (the call controls and the review's menu, always at the top right), and
// the review's state, target and date. `state` is passed separately because
// both pages keep it current.
const ReviewHeader = ({
    review,
    state,
    label,
    actions,
}: {
    review: Review;
    state: ReviewState;
    label: string;
    actions?: ReactNode;
}) => (
    <div className="space-y-4">
        <TextLink
            href="/reviews"
            variant="muted"
            className="inline-flex items-center gap-1.5 text-sm"
        >
            <ArrowLeftIcon aria-hidden="true" className="size-4" />
            Reviews
        </TextLink>
        <PageHeader
            label={label}
            size="sm"
            title={
                <TextLink href={review.repo.html_url} variant="subtle" external>
                    {review.repo.full_name}
                </TextLink>
            }
            description={review.repo.description}
            actions={actions}
        >
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Badge variant="secondary">{reviewStateLabels[state]}</Badge>
                <span>{describeTarget(review)}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={review.created_at}>
                    {formatReviewDate(review.created_at)}
                </time>
            </div>
        </PageHeader>
        <Separator className="mt-6" />
    </div>
);

export { ReviewHeader };
