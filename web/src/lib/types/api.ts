import { z } from "zod";

// Schemas

// status and retryAfter are not in the JSON: apiFetch adds them from the
// response (its HTTP status, and a Retry-After header in seconds, for example
// on a 429), so a Route Handler can pass the status on to the browser.
const apiErrorSchema = z.object({
    code: z.string(),
    message: z.string(),
    status: z.number().optional(),
    retryAfter: z.number().optional(),
});

// Inferred types

type ApiError = z.infer<typeof apiErrorSchema>;

// The envelope is generic over its data, which a single Zod schema cannot
// express, so it is typed directly from the inferred error contract.
type ApiResponse<T> =
    | { success: true; data: T; error: null }
    | { success: false; data: null; error: ApiError };

// A wait of `seconds` the API asked for (Retry-After), begun at `startedAt`, a
// Date.now() timestamp from this browser so server clock differences don't
// matter. hooks/use-countdown.ts counts it down.
type Countdown = { startedAt: number; seconds: number };

export { apiErrorSchema, type ApiError, type ApiResponse, type Countdown };
