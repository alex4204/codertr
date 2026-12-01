import { use } from "react";

import type { GithubChoices } from "@/lib/types/github";

// What a pasted link points at, as FastAPI checked it, or null with no link.
// Suspends while it is checked; each link is checked once per form.
const useResolvedLink = (url: string, choices: GithubChoices) =>
    url ? use(choices.resolve(url)) : null;

export { useResolvedLink };
