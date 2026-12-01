import { ArchiveBoxIcon } from "@heroicons/react/24/outline";

import { LinkButton } from "@/components/ui/button/link-button";
import { Empty } from "@/components/ui/empty/empty";
import { EmptyContent } from "@/components/ui/empty/empty-content";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";

// Shown on the new-review page in place of the form when every review a
// user may keep is used.
const ReviewLimitNotice = ({ maxReviews }: { maxReviews: number }) => (
    <Empty className="border">
        <EmptyHeader>
            <EmptyMedia variant="icon">
                <ArchiveBoxIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
                <h2>
                    {maxReviews} of {maxReviews} reviews used
                </h2>
            </EmptyTitle>
            <EmptyDescription>
                Delete a review to start a new one.
            </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
            <LinkButton variant="outline" href="/reviews">
                Go to your reviews
            </LinkButton>
        </EmptyContent>
    </Empty>
);

export { ReviewLimitNotice };
