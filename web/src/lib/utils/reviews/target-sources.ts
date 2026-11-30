import type { TargetSource } from "@/lib/types/github";

// Where the new-review form takes its target from, as its choice shows them.
const targetSources = {
    mine: { label: "My repositories" },
    public: { label: "Any public repository" },
} satisfies Record<TargetSource, { label: string }>;

export { targetSources };
