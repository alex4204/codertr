import { repositoryListingSchema } from "@/lib/types/github";
import {
    notFoundResponse,
    toRouteResponse,
} from "@/services/api/route-response";
import { listBranches, listPullRequests } from "@/services/github/github";

// A chosen repository's branches or open pull requests, for the new-review
// form's dropdowns, which depend on the user's choice, with an optional
// `?query=` search. Reads only; FastAPI checks the user can read the
// repository and validates the names and the query.
const GET = async (
    request: Request,
    { params }: RouteContext<"/api/github/repos/[owner]/[repo]/[list]">,
) => {
    const { owner, repo, list } = await params;
    const listing = repositoryListingSchema.safeParse(list);
    if (!listing.success) return notFoundResponse();
    const query = new URL(request.url).searchParams.get("query") ?? "";
    return toRouteResponse(
        await (listing.data === "branches"
            ? listBranches(owner, repo, query)
            : listPullRequests(owner, repo, query)),
    );
};

export { GET };
