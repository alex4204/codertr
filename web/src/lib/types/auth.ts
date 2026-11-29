import { z } from "zod";

// FastAPI's responses, trusted as typed rather than revalidated.
const sessionSchema = z.object({
    user: z.object({ id: z.uuid(), github_login: z.string() }),
    expires_at: z.string(),
});

const githubStartSchema = z.object({ authorization_url: z.url() });

// What GitHub sends back to the callback: a code on approval, or an error
// (`access_denied` when the visitor cancels). FastAPI checks the state.
const githubCallbackSchema = z.union([
    z.object({ state: z.string().min(1), code: z.string().min(1) }),
    z.object({ state: z.string().min(1), error: z.literal("access_denied") }),
]);

// Inferred types

type Session = z.infer<typeof sessionSchema>;
type GithubStart = z.infer<typeof githubStartSchema>;
type GithubCallback = z.infer<typeof githubCallbackSchema>;

export {
    githubCallbackSchema,
    githubStartSchema,
    sessionSchema,
    type GithubCallback,
    type GithubStart,
    type Session,
};
