import { beforeEach, vi } from "vitest";

import { requestContext } from "./request-context";

// Services start with `import "server-only"`, which throws outside Next.js's
// server build. Tests run them in plain Node, where that guard has no job.
vi.mock("server-only", () => ({}));

// apiFetch reads the visitor's cookies and headers through next/headers, which
// only works inside a real Next.js request. Every test gets a fresh, empty
// request instead.
vi.mock("next/headers", () => ({
    cookies: async () => requestContext.cookies,
    headers: async () => requestContext.headers,
}));

beforeEach(() => {
    requestContext.reset();
});
