import type { NextRequest } from "next/server";

import {
    reviewParamsSchema,
    reviewReadEndpointSchema,
    reviewWriteEndpointSchema,
} from "@/lib/types/reviews";
import { apiFetch } from "@/services/api/api";
import { appOrigin } from "@/services/api/app-origin";
import {
    notFoundResponse,
    toRouteResponse,
    untrustedResponse,
} from "@/services/api/route-response";

// The browser's way to a review's FastAPI endpoints during the room: the code
// viewer's reads by GET and the call's writes by POST, each only to the
// endpoints its schema lists. apiFetch forwards the session cookie and the
// visitor's IP, and FastAPI checks ownership and every rule. Route Handlers,
// unlike server actions, run in parallel, which matters when the reviewer
// calls several tools at once.

const GET = async (
    request: NextRequest,
    { params }: RouteContext<"/api/reviews/[id]/[...path]">,
) => {
    const { id, path } = await params;
    const review = reviewParamsSchema.safeParse({ id });
    const endpoint = reviewReadEndpointSchema.safeParse(path.join("/"));
    if (!review.success || !endpoint.success) return notFoundResponse();
    return toRouteResponse(
        await apiFetch(`/reviews/${review.data.id}/${endpoint.data}`, {
            query: request.nextUrl.searchParams,
            cache: "no-store",
        }),
    );
};

// Writes must come from this app's own pages: Next.js checks the Origin of
// server actions but not of Route Handlers. FastAPI checks it again, with the
// marker header apiFetch adds. The body goes through as it came; FastAPI
// validates it and limits its size.
const POST = async (
    request: NextRequest,
    { params }: RouteContext<"/api/reviews/[id]/[...path]">,
) => {
    if (
        request.headers.get("origin") !== appOrigin ||
        request.headers.get("sec-fetch-site") === "cross-site"
    )
        return untrustedResponse();
    const { id, path } = await params;
    const review = reviewParamsSchema.safeParse({ id });
    const endpoint = reviewWriteEndpointSchema.safeParse(path.join("/"));
    if (!review.success || !endpoint.success) return notFoundResponse();
    const body = await request.text();
    return toRouteResponse(
        await apiFetch(`/reviews/${review.data.id}/${endpoint.data}`, {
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
