import { ChevronRightIcon } from "@heroicons/react/24/outline";

import { Badge } from "@/components/ui/badge/badge";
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

// The earlier reviews list, kept as a fallback for the table (see
// lib/utils/reviews/review-list-view.ts): one card per review, showing what
// was reviewed, when, and its state, linking to the review. No selection.
const ReviewCardList = ({ reviews }: { reviews: Review[] }) => (
    <ItemGroup>
        {reviews.map((review) => (
            <div key={review.id} role="listitem">
                <Item variant="outline" href={reviewHref(review)}>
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
);

export { ReviewCardList };
