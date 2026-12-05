import { expect, test } from "vitest";

import { retryableStartErrorSchema } from "@/lib/types/realtime";
import { startErrorMessage } from "@/lib/utils/realtime/start-errors";

test("a used-up daily budget can be started again later, by hand", () => {
    expect(
        retryableStartErrorSchema.safeParse("daily_budget_reached").success,
    ).toBe(true);
    expect(
        startErrorMessage({
            code: "daily_budget_reached",
            message:
                "Voice reviews are used up for today. Try again after midnight UTC.",
            retryAfter: 3600,
        }),
    ).toBe(
        "Voice reviews are used up for today. Try again after midnight UTC.",
    );
});

test("other start failures show the API's message", () => {
    expect(
        startErrorMessage({ code: "capacity_exceeded", message: "Busy" }),
    ).toBe("Busy");
});
