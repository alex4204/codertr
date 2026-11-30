import type { TargetSource } from "@/lib/types/github";

// Where the new-review form takes its target from, as its choice shows them.
const targetSources = {
    mine: {
        label: "My repositories",
        description:
            "Pick from the repositories CodeRTR can read, private ones included.",
    },
    public: {
        label: "Any public repository",
        description: "Paste a link to a public repository or pull request.",
    },
} satisfies Record<TargetSource, { label: string; description: string }>;

export { targetSources };
