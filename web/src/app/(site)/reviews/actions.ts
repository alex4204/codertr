"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
    createReviewFormSchema,
    reviewParamsSchema,
    type CreateReviewInput,
} from "@/lib/types/reviews";
import { formatValidationErrors } from "@/lib/utils/validation-errors";
import { wait } from "@/lib/utils/wait";
import { createReview, deleteReview } from "@/services/reviews/reviews";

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

// One creation attempt with `idempotencyKey`. If an earlier submit with the
// same key is still creating the review (`review_creating`), wait as asked and
// try once more with the same key.
const createOnce = async (idempotencyKey: string, input: CreateReviewInput) => {
    const result = await createReview(idempotencyKey, input);
    if (result.success || result.error.code !== "review_creating")
        return result;
    await wait(
        Math.min(result.error.retryAfter ?? 1, maxCreatingWaitSeconds) * 1000,
    );
    return createReview(idempotencyKey, input);
};

// Creation with the form's key. If that key was already used for a different
// target (`idempotency_conflict`: the form changed after a submit), this is a
// new review, so it gets a new key, which the form keeps for later submits.
const createWithKey = async (formKey: string, input: CreateReviewInput) => {
    const result = await createOnce(formKey, input);
    if (result.success || result.error.code !== "idempotency_conflict")
        return { result, idempotencyKey: formKey };
    const idempotencyKey = randomUUID();
    return { result: await createOnce(idempotencyKey, input), idempotencyKey };
};

// Validate the form, create the review and go to its room. The form's
// idempotency key is fixed for the page load, so a double submit reuses the
// same review instead of creating two.
const createReviewAction = async (
    _previous: CreateReviewState,
    formData: FormData,
): Promise<CreateReviewState> => {
    const form = createReviewFormSchema.safeParse(Object.fromEntries(formData));
    if (!form.success) return { message: formatValidationErrors(form.error) };

    const { idempotency_key: formKey, ...input } = form.data;
    const { result, idempotencyKey } = await createWithKey(formKey, input);
    if (!result.success)
        return {
            message: result.error.message,
            retryAfter: result.error.retryAfter,
            ...(idempotencyKey !== formKey && { idempotencyKey }),
        };

    redirect(`/reviews/${result.data.review.id}`);
};

// Why a review couldn't be deleted, or null before trying.
type DeleteReviewState = { message: string } | null;

// Delete the review and go back to the refreshed list. One already gone
// counts as deleted. FastAPI refuses during a call (`review_in_progress`),
// and its message says so.
const deleteReviewAction = async (
    _previous: DeleteReviewState,
    formData: FormData,
): Promise<DeleteReviewState> => {
    const params = reviewParamsSchema.safeParse({
        id: formData.get("review_id"),
    });
    if (!params.success) return { message: "That review doesn't exist." };

    const result = await deleteReview(params.data.id);
    if (!result.success && result.error.code !== "review_not_found")
        return { message: result.error.message };

    revalidatePath("/reviews");
    redirect("/reviews");
};

export {
    createReviewAction,
    deleteReviewAction,
    type CreateReviewState,
    type DeleteReviewState,
};
