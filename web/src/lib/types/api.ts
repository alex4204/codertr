import { z } from "zod";

// Schemas

// retryAfter is not in the JSON: apiFetch adds it from a Retry-After header
// (seconds to wait), for example on a 429.
const apiErrorSchema = z.object({
    code: z.string(),
    message: z.string(),
    retryAfter: z.number().optional(),
});

// Inferred types

type ApiError = z.infer<typeof apiErrorSchema>;

// The envelope is generic over its data, which a single Zod schema cannot
// express, so it is typed directly from the inferred error contract.
type ApiResponse<T> =
    | { success: true; data: T; error: null }
    | { success: false; data: null; error: ApiError };

export { apiErrorSchema, type ApiError, type ApiResponse };
