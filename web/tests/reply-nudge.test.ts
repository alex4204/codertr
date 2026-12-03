import { expect, test } from "vitest";

import { replyNudge } from "@/lib/utils/realtime/review-call";

const quiet = {
    ending: false,
    lookups: new Map(),
    lastReplyAt: 100,
    responding: false,
    reviewerAudio: false,
    userSpeaking: false,
};

test("asks for a reply that was never requested or was ignored", () => {
    expect(replyNudge(quiet, 200)).toBe("request");
});

test("releases a reply the provider never reported done", () => {
    expect(replyNudge({ ...quiet, responding: true }, 200)).toBe("release");
});

test("leaves the reviewer alone when it has no reason to nudge", () => {
    expect(replyNudge({ ...quiet, lastReplyAt: 300 }, 200)).toBe("none");
    expect(replyNudge({ ...quiet, userSpeaking: true }, 200)).toBe("none");
    expect(replyNudge({ ...quiet, ending: true }, 200)).toBe("none");
    expect(
        replyNudge(
            {
                ...quiet,
                lookups: new Map([["c", { name: "x", startedAt: 0 }]]),
            },
            200,
        ),
    ).toBe("none");
    expect(
        replyNudge({ ...quiet, responding: true, reviewerAudio: true }, 200),
    ).toBe("none");
});
