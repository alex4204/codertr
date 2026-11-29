import { PlusIcon } from "@heroicons/react/24/outline";

import { LinkButton } from "@/components/ui/button/link-button";

// The list's heading and its way to start a review stay put while the list
// loads or fails. The (list) group keeps this chrome off the review pages
// nested under /reviews.
const ReviewsLayout = ({ children }: LayoutProps<"/reviews">) => (
    <div className="mx-auto max-w-3xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
                <h1 className="text-4xl font-semibold tracking-tight text-balance">
                    Reviews.
                </h1>
                <p className="text-muted-foreground">
                    Your code reviews, newest first.
                </p>
            </div>
            <LinkButton href="/reviews/new">
                <PlusIcon aria-hidden="true" />
                New review
            </LinkButton>
        </header>
        {children}
    </div>
);

export default ReviewsLayout;
