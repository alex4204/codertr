import { randomUUID } from "node:crypto";

import type { Metadata } from "next";

import { NewReviewForm } from "@/components/reviews/new-review-form";
import { verifySession } from "@/services/auth/session";

const metadata: Metadata = { title: "New review" };

const NewReviewPage = async () => {
    await verifySession();

    // One key per page load, so a double submit reuses the same review.
    return <NewReviewForm idempotencyKey={randomUUID()} />;
};

export default NewReviewPage;

export { metadata };
