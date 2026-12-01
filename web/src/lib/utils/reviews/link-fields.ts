import type { ReviewMode } from "@/lib/types/reviews";

// How long the pasted-link field waits after the last keystroke before
// asking the API to check the link.
const linkCheckDelayMs = 400;

// The pasted-link field for each review type. A pull request review takes
// either a pull request link or a repository link to choose one from.
const linkFields: Record<ReviewMode, { label: string; placeholder: string }> = {
    repo: {
        label: "Repository URL",
        placeholder: "https://github.com/owner/repo",
    },
    branch: {
        label: "Repository URL",
        placeholder: "https://github.com/owner/repo",
    },
    pull_request: {
        label: "Pull request or repository URL",
        placeholder: "https://github.com/owner/repo/pull/123",
    },
};

export { linkCheckDelayMs, linkFields };
