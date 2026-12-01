import {
    ArrowLeftIcon,
    ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge/badge";
import type { Review, ReviewState } from "@/lib/types/reviews";
import {
    describeTarget,
    formatReviewDate,
    reviewStateLabels,
} from "@/lib/utils/reviews/describe-review";

// A review page's heading, shared by the room and the results: back to the
// list, `label` (the kind of page), what was reviewed (linking to GitHub),
// and the review's state, target and date. `actions` (the call controls and
// the review's menu) sit in a fixed column at the title's top right, so they
// land in the same place on every review page; on narrow screens they go
// below the title. `state` is passed separately because both pages keep it
// current.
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
    <header className="space-y-4 border-b pb-6">
        <Link
            href="/reviews"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
            <ArrowLeftIcon aria-hidden="true" className="size-4" />
            Reviews
        </Link>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="min-w-0 space-y-2">
                <p className="text-sm text-muted-foreground">{label}</p>
                <h1 className="text-3xl font-semibold tracking-tight text-balance">
                    <a
                        href={review.repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {review.repo.full_name}
                        <ArrowTopRightOnSquareIcon
                            aria-hidden="true"
                            className="size-5 text-muted-foreground"
                        />
                        <span className="sr-only">(opens GitHub)</span>
                    </a>
                </h1>
                {review.repo.description && (
                    <p className="text-muted-foreground">
                        {review.repo.description}
                    </p>
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {actions}
                </div>
            )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{reviewStateLabels[state]}</Badge>
            <span>{describeTarget(review)}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={review.created_at}>
                {formatReviewDate(review.created_at)}
            </time>
        </div>
    </header>
);

export { ReviewHeader };
