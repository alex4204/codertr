// What a review page offers when the review can't be loaded, by error code:
// GitHub access that needs renewing offers sign-in. Anything else goes back
// to the list.
const reviewFailureActions: Record<string, { href: string; label: string }> = {
    github_reauthorization_required: {
        href: "/login",
        label: "Sign in with GitHub again",
    },
};

export { reviewFailureActions };
