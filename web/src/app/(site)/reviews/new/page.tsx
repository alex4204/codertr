import { randomUUID } from "node:crypto";

import type { Metadata } from "next";

import { NewReviewForm } from "@/components/reviews/new-review-form";
import { verifySession } from "@/services/auth/session";
import { listRepositories } from "@/services/github/github";

const metadata: Metadata = { title: "New review" };

// The new-review form, with the user's repositories for its dropdowns. If
// they can't be listed, the form explains why and keeps the URL fields.
const NewReviewPage = async () => {
    await verifySession();
    const repositories = await listRepositories();

    // One key per page load, so a double submit reuses the same review.
    return (
        <NewReviewForm
            idempotencyKey={randomUUID()}
            repositories={repositories}
        />
    );
};

export default NewReviewPage;

export { metadata };
