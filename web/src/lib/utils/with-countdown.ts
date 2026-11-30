import type { Countdown } from "@/lib/types/api";

// Wraps a form action whose failure may say how long to wait (`retryAfter`,
// from the API's Retry-After), adding a countdown that starts when the
// result arrives, for useCountdown.
const withCountdown =
    <Args extends unknown[], Result extends { retryAfter?: number } | null>(
        action: (...args: Args) => Promise<Result>,
    ) =>
    async (...args: Args): Promise<(Result & { wait?: Countdown }) | null> => {
        const result = await action(...args);
        return result?.retryAfter
            ? {
                  ...result,
                  wait: { startedAt: Date.now(), seconds: result.retryAfter },
              }
            : result;
    };

export { withCountdown };
