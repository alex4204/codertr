// What a review page offers when the review can't be loaded, by error code:
// an expired review offers a new one, GitHub access that needs renewing
// offers sign-in. Anything else goes back to the list.
const reviewFailureActions: Record<string, { href: string; label: string }> = {
    review_expired: { href: "/reviews/new", label: "Start a new review" },
    github_reauthorization_required: {
        href: "/login",
        label: "Sign in with GitHub again",
    },
};

const reviewFailureTitle = (code: string) =>
    code === "review_expired"
        ? "This review has expired"
        : "This review couldn't be loaded";

export { reviewFailureActions, reviewFailureTitle };
