import type { ApiError } from "@/lib/types/api";

// What to tell the user when `start` fails: the API's message, except that a
// used-up daily voice budget also says when it resets (midnight UTC), since
// the review stays ready to start then.
const startErrorMessage = (error: ApiError) =>
    error.code === "daily_budget_reached"
        ? "Voice reviews are used up for today. Try again after midnight UTC."
        : error.message;

export { startErrorMessage };
