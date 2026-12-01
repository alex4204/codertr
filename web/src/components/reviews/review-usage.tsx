import { PlusIcon } from "@heroicons/react/24/outline";

import { LinkButton } from "@/components/ui/button/link-button";

// How many of the reviews a user may keep are used, and the way to start
// another. When every slot is used, starting is disabled until one is deleted.
const ReviewUsage = ({
    total,
    maxReviews,
}: {
    total: number;
    maxReviews: number;
}) => {
    const isFull = total >= maxReviews;

    return (
        <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-muted-foreground">
                {total} of {maxReviews} reviews used.
                {isFull && " Delete a review to start a new one."}
            </p>
            <LinkButton href="/reviews/new" isDisabled={isFull}>
                <PlusIcon aria-hidden="true" />
                New review
            </LinkButton>
        </div>
    );
};

export { ReviewUsage };
