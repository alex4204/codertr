import { ArchiveBoxIcon } from "@heroicons/react/24/outline";
import type { Metadata } from "next";

import { NewReviewForm } from "@/components/reviews/new-review-form";
import { LinkButton } from "@/components/ui/button/link-button";
import { Empty } from "@/components/ui/empty/empty";
import { EmptyContent } from "@/components/ui/empty/empty-content";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";
import { verifySession } from "@/services/auth/session";
import { listRepositories } from "@/services/github/github";
import { listReviews } from "@/services/reviews/reviews";

const metadata: Metadata = { title: "New review" };

// The new-review form, with the user's repositories for its dropdowns. If
// they can't be listed, the form explains why and keeps the URL fields. When
// every review the user may keep is used, a notice replaces the form. If the
// count can't be read, the form shows and the API still enforces the limit.
const NewReviewPage = async () => {
    await verifySession();
    const [repositories, reviews] = await Promise.all([
        listRepositories(),
        listReviews(1),
    ]);

    return reviews.success && reviews.data.total >= reviews.data.max_reviews ? (
        <Empty className="border">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <ArchiveBoxIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>
                    <h2>
                        {reviews.data.max_reviews} of {reviews.data.max_reviews}{" "}
                        reviews used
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
    ) : (
        <NewReviewForm repositories={repositories} />
    );
};

export default NewReviewPage;

export { metadata };
