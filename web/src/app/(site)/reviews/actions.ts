"use server";

import { redirect } from "next/navigation";

import { createReviewFormSchema } from "@/lib/types/reviews";
import { formatValidationErrors } from "@/lib/utils/validation-errors";
import { createReview } from "@/services/reviews/reviews";

// Every review action lives here, at the feature root. They stay thin: the API
// owns the rules (which URLs and branches are valid, who owns what, limits).
// Exported actions must be statically `async` for Next to treat them as
// server actions.

type CreateReviewState = { message: string } | null;

// Validate the form, create the review and go to its room. The form's
// idempotency key is fixed for the page load, so a double submit reuses the
// same review instead of creating two.
const createReviewAction = async (
    _previous: CreateReviewState,
    formData: FormData,
): Promise<CreateReviewState> => {
    const form = createReviewFormSchema.safeParse(Object.fromEntries(formData));
    if (!form.success) return { message: formatValidationErrors(form.error) };

    const { idempotency_key: idempotencyKey, ...input } = form.data;
    const result = await createReview(idempotencyKey, input);
    if (!result.success) return { message: result.error.message };

    redirect(`/reviews/${result.data.review.id}`);
};

export { createReviewAction, type CreateReviewState };
