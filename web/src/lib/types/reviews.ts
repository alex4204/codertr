import { z } from "zod";

import type { reviewClient } from "@/lib/utils/reviews/review-client";
import type { reviewReads } from "@/lib/utils/reviews/review-reads";

// Schemas

// The API's shapes (api/app/routes/reviews/AGENTS.md). Responses
// from FastAPI are trusted as typed; the schemas exist to derive the types and
// to validate what the browser sends.

const reviewModeSchema = z.enum(["repo", "branch", "pull_request"]);

// completed, interrupted and failed are final. A review is kept until its
// owner deletes it.
const reviewStateSchema = z.enum([
    "ready",
    "connecting",
    "active",
    "completed",
    "interrupted",
    "failed",
]);

// A review whose call is over: its results won't change any more.
const finalReviewStateSchema = reviewStateSchema.extract([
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
    started_at: z.iso.datetime({ offset: true }).nullable(),
    ended_at: z.iso.datetime({ offset: true }).nullable(),
});

// One page of the user's reviews, newest first. `total` counts every page,
// and `max_reviews` is how many a user may keep.
const reviewListSchema = z.object({
    reviews: z.array(reviewSchema),
    total: z.number().int(),
    max_reviews: z.number().int(),
});

const transcriptTurnSchema = z.object({
    // `tool` turns are the room's short labels for the reviewer's tool calls
    // ("Read src/app.ts"), in order with what was said.
    role: z.enum(["agent", "user", "tool"]),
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
});

// What the review's read endpoints return. Paths are relative to the
// repository root, with forward slashes.

const treeEntrySchema = z.object({
    path: z.string(),
    type: z.enum(["file", "dir"]),
    size: z.number().nullable(),
});

// Direct children of one folder. `truncated` means the folder has more
// entries than were listed.
const treeListingSchema = z.object({
    entries: z.array(treeEntrySchema),
    truncated: z.boolean(),
});

// A file at the review's pinned revision. `language` is the file extension
// (or null), and `truncated` means the content was cut at the API's cap.
const reviewFileSchema = z.object({
    path: z.string(),
    size: z.number(),
    language: z.string().nullable(),
    content: z.string(),
    truncated: z.boolean(),
    html_url: z.string(),
});

const searchMatchSchema = z.object({
    path: z.string(),
    fragments: z.array(z.string()),
    html_url: z.string(),
});

const changedFileSchema = z.object({
    path: z.string(),
    previous_path: z.string().nullable(),
    status: z.string(),
    additions: z.number(),
    deletions: z.number(),
});

const changesSchema = z.object({
    changes: z.array(changedFileSchema),
    truncated: z.boolean(),
});

// One changed file's unified patch: null when there is none (binary files,
// upstream limits), with `patch_status` saying which.
const fileDiffSchema = z.object({
    change: changedFileSchema,
    patch: z.string().nullable(),
    patch_status: z.enum(["available", "truncated", "unavailable"]),
});

// A range of lines the viewer showed, sent after a successful highlight so
// the results can link to it. Lines are one-based and inclusive.
const highlightSchema = z.object({
    path: z.string(),
    side: sideSchema,
    start_line: z.number().int().min(1),
    end_line: z.number().int().min(1),
});

// `start`: the provider credential (never logged or stored), its Unix-second
// expiry, and how long the call may last. `session` is the minted session's
// settings, checked against realtimeSessionSchema (lib/types/realtime.ts)
// before use; it is optional until the API returns it.
const reviewStartSchema = z.object({
    review: reviewSchema,
    realtime: z.object({
        client_secret: z.string(),
        expires_at: z.number(),
        model: z.string(),
        websocket_url: z.string(),
        session: z.unknown().optional(),
    }),
    max_duration_seconds: z.number(),
});

// What the browser submits when the call ends. The API writes the summary
// afterwards, from the transcript.
const reviewEndSchema = z.object({
    outcome: z.enum(["completed", "interrupted"]),
    transcript: z.array(transcriptTurnSchema),
});

// The review endpoints the browser may reach through the review Route
// Handler: reads by GET and the call's writes by POST.
const reviewReadEndpointSchema = z.enum([
    "tree",
    "file",
    "search",
    "changes",
    "diff",
    "results",
]);
const reviewWriteEndpointSchema = z.enum([
    "start",
    "connected",
    "end",
    "references",
]);

// The review pages' route parameters.
const reviewParamsSchema = z.object({ id: z.uuid() });

// How the reviews list shows a page: a table whose rows can be selected for
// bulk actions, or the earlier cards, kept as a fallback.
const reviewListViewSchema = z.enum(["table", "cards"]);

// The reviews selected on one list page for deleting together: at most a
// page's worth (30), each once.
const deleteReviewsFormSchema = z.object({
    review_ids: z
        .array(z.uuid())
        .min(1)
        .max(30)
        .refine((ids) => new Set(ids).size === ids.length),
});

// The reviews list's page sizes; the API allows up to 30 a page.
const reviewPageSizeSchema = z.literal([10, 20, 30]);

// The reviews list's search parameters. Anything unreadable falls back to the
// first page of 10.
const reviewListParamsSchema = z.object({
    page: z.coerce.number().int().min(1).catch(1),
    per_page: z.coerce.number().pipe(reviewPageSizeSchema).catch(10),
});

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

// The new-review form: one variant per mode, matching the API's request body.
// The API owns every rule about URLs, branches and pull requests; this only
// checks that the fields exist.
const createReviewFormSchema = z.discriminatedUnion("mode", [
    z.object({
        mode: z.literal("repo"),
        repo_url: repoUrlField,
    }),
    z.object({
        mode: z.literal("branch"),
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
type ReviewList = z.infer<typeof reviewListSchema>;
type ReviewListView = z.infer<typeof reviewListViewSchema>;
type ReviewPageSize = z.infer<typeof reviewPageSizeSchema>;
type TranscriptTurn = z.infer<typeof transcriptTurnSchema>;
type Summary = z.infer<typeof summarySchema>;
type FileReference = z.infer<typeof fileReferenceSchema>;
type ReviewResults = z.infer<typeof reviewResultsSchema>;
type TreeEntry = z.infer<typeof treeEntrySchema>;
type TreeListing = z.infer<typeof treeListingSchema>;
type ReviewFile = z.infer<typeof reviewFileSchema>;
type SearchMatch = z.infer<typeof searchMatchSchema>;
type ChangedFile = z.infer<typeof changedFileSchema>;
type Changes = z.infer<typeof changesSchema>;
type FileDiff = z.infer<typeof fileDiffSchema>;
type Highlight = z.infer<typeof highlightSchema>;
type ReviewStart = z.infer<typeof reviewStartSchema>;
type ReviewEnd = z.infer<typeof reviewEndSchema>;
type CreateReviewInput = z.output<typeof createReviewFormSchema>;

// The browser's calls to one review's endpoints, and its cached code reads.
type ReviewClient = ReturnType<typeof reviewClient>;
type ReviewReads = ReturnType<typeof reviewReads>;

export {
    reviewModeSchema,
    reviewStateSchema,
    finalReviewStateSchema,
    sideSchema,
    revisionSchema,
    repoSchema,
    reviewTargetSchema,
    reviewSchema,
    reviewListSchema,
    transcriptTurnSchema,
    summarySchema,
    fileReferenceSchema,
    reviewResultsSchema,
    treeEntrySchema,
    treeListingSchema,
    reviewFileSchema,
    searchMatchSchema,
    changedFileSchema,
    changesSchema,
    fileDiffSchema,
    highlightSchema,
    reviewStartSchema,
    reviewEndSchema,
    reviewParamsSchema,
    deleteReviewsFormSchema,
    reviewListViewSchema,
    reviewPageSizeSchema,
    reviewListParamsSchema,
    reviewReadEndpointSchema,
    reviewWriteEndpointSchema,
    createReviewFormSchema,
    type ReviewMode,
    type ReviewState,
    type Side,
    type Repo,
    type ReviewTarget,
    type Review,
    type ReviewList,
    type ReviewListView,
    type ReviewPageSize,
    type TranscriptTurn,
    type Summary,
    type FileReference,
    type ReviewResults,
    type TreeEntry,
    type TreeListing,
    type ReviewFile,
    type SearchMatch,
    type ChangedFile,
    type Changes,
    type FileDiff,
    type Highlight,
    type ReviewStart,
    type ReviewEnd,
    type CreateReviewInput,
    type ReviewClient,
    type ReviewReads,
};
