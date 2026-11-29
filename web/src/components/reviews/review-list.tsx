import { CodeBracketSquareIcon, PlusIcon } from "@heroicons/react/24/outline";

import { ReviewListItem } from "@/components/reviews/review-list-item";
import { LinkButton } from "@/components/ui/button/link-button";
import { Empty } from "@/components/ui/empty/empty";
import { EmptyContent } from "@/components/ui/empty/empty-content";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";
import { ItemGroup } from "@/components/ui/item/item-group";
import type { Review } from "@/lib/types/reviews";

// The signed-in user's reviews, newest first as the API returns them, or an
// empty state that points at the first one.
const ReviewList = ({ reviews }: { reviews: Review[] }) =>
    reviews.length === 0 ? (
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
            <ItemGroup>
                {reviews.map((review) => (
                    <ReviewListItem key={review.id} review={review} />
                ))}
            </ItemGroup>
        </section>
    );

export { ReviewList };
