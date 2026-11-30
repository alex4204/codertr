"use server";

import { randomUUID } from "node:crypto";

import { redirect } from "next/navigation";

import { createReviewFormSchema } from "@/lib/types/reviews";
import { formatValidationErrors } from "@/lib/utils/validation-errors";
import { createReview } from "@/services/reviews/reviews";

// Every review action lives here, at the feature root. They stay thin: the API
// owns the rules (which URLs and branches are valid, who owns what, limits).
// Exported actions must be statically `async` for Next to treat them as
// server actions.

// A message to show, how long to wait when the API is busy or rate limited
// (`retryAfter`, seconds), and the idempotency key the form should send next
// when it had to change.
type CreateReviewState = {
    message: string;
    retryAfter?: number;
    idempotencyKey?: string;
} | null;

// The longest an overlapping creation is waited for before asking the user to
// submit again. FastAPI asks for one second.
const maxCreatingWaitSeconds = 5;

const wait = (seconds: number) =>
    new Promise((resolve) => setTimeout(resolve, seconds * 1000));

// Validate the form, create the review and go to its room. The form's
// idempotency key is fixed for the page load, so a double submit reuses the
// same review instead of creating two. Two API answers are handled here
// rather than shown:
// - `idempotency_conflict`: the key was already used for a different target
//   (the form changed after a submit), so this is a new review and gets a new
//   key, which the form keeps for later submits.
// - `review_creating`: an earlier submit with the same key is still creating
//   the review, so wait as asked and retry once with the same key.
const createReviewAction = async (
    _previous: CreateReviewState,
    formData: FormData,
): Promise<CreateReviewState> => {
    const form = createReviewFormSchema.safeParse(Object.fromEntries(formData));
    if (!form.success) return { message: formatValidationErrors(form.error) };

    const { idempotency_key: formKey, ...input } = form.data;
    let idempotencyKey = formKey;
    let result = await createReview(idempotencyKey, input);

    if (!result.success && result.error.code === "idempotency_conflict") {
        idempotencyKey = randomUUID();
        result = await createReview(idempotencyKey, input);
    }
    if (!result.success && result.error.code === "review_creating") {
        await wait(
            Math.min(result.error.retryAfter ?? 1, maxCreatingWaitSeconds),
        );
        result = await createReview(idempotencyKey, input);
    }

    if (!result.success)
        return {
            message: result.error.message,
            retryAfter: result.error.retryAfter,
            ...(idempotencyKey !== formKey && { idempotencyKey }),
        };

    redirect(`/reviews/${result.data.review.id}`);
};

export { createReviewAction, type CreateReviewState };
