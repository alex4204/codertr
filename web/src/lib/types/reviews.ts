import { z } from "zod";

// Schemas

// The API's shapes (api/app/routes/reviews/AGENTS.md). Responses
// from FastAPI are trusted as typed; the schemas exist to derive the types and
// to validate what the browser sends.

const reviewModeSchema = z.enum(["repo", "branch", "pull_request"]);

// completed, interrupted and failed are final. An expired review isn't a
// state: reading one returns `review_expired` (410).
const reviewStateSchema = z.enum([
    "ready",
    "connecting",
    "active",
    "completed",
    "interrupted",
    "failed",
]);

const sideSchema = z.enum(["head", "before"]);

const revisionSchema = z.object({
    repo_full_name: z.string(),
    commit_sha: z.string(),
});

const repoSchema = z.object({
    owner: z.string(),
    name: z.string(),
    full_name: z.string(),
    description: z.string().nullable(),
    language: z.string().nullable(),
    default_branch: z.string(),
    commit_sha: z.string(),
    html_url: z.string(),
});

const reviewTargetSchema = z.object({
    mode: reviewModeSchema,
    head: revisionSchema,
    base: revisionSchema.nullable().optional(),
    merge_base: revisionSchema.nullable().optional(),
    pull_request_number: z.number().nullable().optional(),
});

const reviewSchema = z.object({
    id: z.uuid(),
    repo: repoSchema,
    target: reviewTargetSchema,
    state: reviewStateSchema,
    created_at: z.iso.datetime({ offset: true }),
    expires_at: z.iso.datetime({ offset: true }),
    started_at: z.iso.datetime({ offset: true }).nullable(),
    ended_at: z.iso.datetime({ offset: true }).nullable(),
});

const transcriptTurnSchema = z.object({
    role: z.enum(["agent", "user"]),
    message: z.string().min(1).max(4000),
    time_in_call_seconds: z.number().min(0),
});

const summarySchema = z.object({
    overview: z.string(),
    topics: z.array(z.string()),
    suggestions: z.array(z.string()),
    open_questions: z.array(z.string()),
});

const fileReferenceSchema = z.object({
    path: z.string(),
    side: sideSchema,
    start_line: z.number(),
    end_line: z.number(),
    commit_sha: z.string(),
    html_url: z.string(),
});

const reviewResultsSchema = z.object({
    review_id: z.uuid(),
    state: reviewStateSchema,
    transcript: z.array(transcriptTurnSchema),
    summary: summarySchema.nullable(),
    summary_status: z.enum(["pending", "available", "unavailable"]),
    files_discussed: z.array(fileReferenceSchema),
    final: z.boolean(),
    expires_at: z.iso.datetime({ offset: true }),
});

// The review pages' route parameters.
const reviewParamsSchema = z.object({ id: z.uuid() });

// Optional text fields arrive from the form as "" when left empty.
const optionalText = z
    .string()
    .trim()
    .transform((value) => value || undefined)
    .optional();

const repoUrlField = z
    .string()
    .trim()
    .min(1, "Enter a GitHub repository URL.")
    .max(2048, "That URL is too long.");

// The new-review form: one variant per mode, matching the API's request body,
// plus the idempotency key for this attempt. The API owns every rule about
// URLs, branches and pull requests; this only checks that the fields exist.
const createReviewFormSchema = z.discriminatedUnion("mode", [
    z.object({
        mode: z.literal("repo"),
        idempotency_key: z.uuid(),
        repo_url: repoUrlField,
    }),
    z.object({
        mode: z.literal("branch"),
        idempotency_key: z.uuid(),
        repo_url: repoUrlField,
        head_branch: z
            .string()
            .trim()
            .min(1, "Enter the branch to review.")
            .max(255, "That branch name is too long."),
        base_branch: optionalText,
    }),
    z.object({
        mode: z.literal("pull_request"),
        idempotency_key: z.uuid(),
        pull_request_url: z
            .string()
            .trim()
            .min(1, "Enter a GitHub pull request URL.")
            .max(2048, "That URL is too long."),
    }),
]);

// Inferred types

type ReviewMode = z.infer<typeof reviewModeSchema>;
type ReviewState = z.infer<typeof reviewStateSchema>;
type Side = z.infer<typeof sideSchema>;
type Repo = z.infer<typeof repoSchema>;
type ReviewTarget = z.infer<typeof reviewTargetSchema>;
type Review = z.infer<typeof reviewSchema>;
type TranscriptTurn = z.infer<typeof transcriptTurnSchema>;
type Summary = z.infer<typeof summarySchema>;
type FileReference = z.infer<typeof fileReferenceSchema>;
type ReviewResults = z.infer<typeof reviewResultsSchema>;
type CreateReviewInput = DistributiveOmit<
    z.output<typeof createReviewFormSchema>,
    "idempotency_key"
>;

// Omit that keeps each variant of a union separate.
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
    ? Omit<T, K>
    : never;

export {
    reviewModeSchema,
    reviewStateSchema,
    sideSchema,
    revisionSchema,
    repoSchema,
    reviewTargetSchema,
    reviewSchema,
    transcriptTurnSchema,
    summarySchema,
    fileReferenceSchema,
    reviewResultsSchema,
    reviewParamsSchema,
    createReviewFormSchema,
    type ReviewMode,
    type ReviewState,
    type Side,
    type Repo,
    type ReviewTarget,
    type Review,
    type TranscriptTurn,
    type Summary,
    type FileReference,
    type ReviewResults,
    type CreateReviewInput,
};
