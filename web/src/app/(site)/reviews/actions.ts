"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
    createReviewFormSchema,
    reviewParamsSchema,
} from "@/lib/types/reviews";
import { formatValidationErrors } from "@/lib/utils/validation-errors";
import { createReview, deleteReview } from "@/services/reviews/reviews";

// Every review action lives here, at the feature root. They stay thin: the API
// owns the rules (which URLs and branches are valid, who owns what, limits).
// Exported actions must be statically `async` for Next to treat them as
// server actions.

// A message to show, how long to wait when GitHub is rate limited
// (`retryAfter`, seconds), and whether every review the user may keep is
// used, so the form can point at the list to delete one.
type CreateReviewState = {
    message: string;
    retryAfter?: number;
    isFull?: boolean;
} | null;

// Validate the form, create the review and go to its room.
const createReviewAction = async (
    _previous: CreateReviewState,
    formData: FormData,
): Promise<CreateReviewState> => {
    const form = createReviewFormSchema.safeParse(Object.fromEntries(formData));
    if (!form.success) return { message: formatValidationErrors(form.error) };

    const result = await createReview(form.data);
    if (!result.success)
        return {
            message: result.error.message,
            retryAfter: result.error.retryAfter,
            ...(result.error.code === "review_limit_reached" && {
                isFull: true,
            }),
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
