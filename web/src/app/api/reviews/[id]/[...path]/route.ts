import type { NextRequest } from "next/server";

import type { ApiResponse } from "@/lib/types/api";
import { reviewParamsSchema } from "@/lib/types/reviews";
import { apiFetch } from "@/services/api/api";
import { appOrigin } from "@/services/api/app-origin";

// The browser's way to a review's FastAPI endpoints during the room: the code
// viewer's reads and the call's writes. Only these paths are forwarded, each
// with the method FastAPI expects; everything else is not found. apiFetch
// forwards the session cookie and the visitor's IP, and FastAPI checks
// ownership and every rule, so this only checks the shape of the request.
// Route Handlers, unlike server actions, run in parallel, which matters when
// the reviewer calls several tools at once.
const reads = new Set(["tree", "file", "search", "changes", "diff", "results"]);
const writes = new Set(["start", "connected", "end", "references"]);

type Context = RouteContext<"/api/reviews/[id]/[...path]">;

const notFound = () =>
    Response.json(
        {
            success: false,
            data: null,
            error: { code: "not_found", message: "Not found." },
        },
        { status: 404 },
    );

// The envelope as FastAPI sent it, with its status. The added `status` stays
// out of the body; `retryAfter` goes back as the header it came from.
const forward = ({ success, data, error }: ApiResponse<unknown>) => {
    if (success)
        return Response.json(
            { success, data, error },
            { headers: { "Cache-Control": "no-store" } },
        );
    const { status = 502, retryAfter, ...rest } = error;
    return Response.json(
        { success, data, error: rest },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
                ...(retryAfter && { "Retry-After": String(retryAfter) }),
            },
        },
    );
};

// The review id and the one endpoint name, or null when either is wrong.
const target = async ({ params }: Context, allowed: Set<string>) => {
    const { id, path } = await params;
    const review = reviewParamsSchema.safeParse({ id });
    const [endpoint] = path;
    return review.success && path.length === 1 && allowed.has(endpoint)
        ? `/reviews/${review.data.id}/${endpoint}`
        : null;
};

// Reads pass their query string through (path, side, q).
const GET = async (request: NextRequest, context: Context) => {
    const path = await target(context, reads);
    if (!path) return notFound();
    return forward(
        await apiFetch(path, {
            query: request.nextUrl.searchParams,
            cache: "no-store",
        }),
    );
};

// Writes must come from this app's own pages: Next.js checks the Origin of
// server actions but not of Route Handlers. A browser always sends Origin on
// a POST. FastAPI checks it again, with the marker header apiFetch adds. The
// body goes through as it came; FastAPI validates it and limits its size.
const POST = async (request: NextRequest, context: Context) => {
    if (
        request.headers.get("origin") !== appOrigin ||
        request.headers.get("sec-fetch-site") === "cross-site"
    )
        return Response.json(
            {
                success: false,
                data: null,
                error: {
                    code: "untrusted_request",
                    message: "Request origin is not allowed.",
                },
            },
            { status: 403 },
        );

    const path = await target(context, writes);
    if (!path) return notFound();
    const body = await request.text();
    return forward(
        await apiFetch(path, {
            method: "POST",
            cache: "no-store",
            ...(body && {
                body,
                headers: { "Content-Type": "application/json" },
            }),
        }),
    );
};

export { GET, POST };
