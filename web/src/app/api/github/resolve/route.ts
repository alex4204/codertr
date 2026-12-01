import { toRouteResponse } from "@/services/api/route-response";
import { resolveLink } from "@/services/github/github";

// A link pasted into the new-review form, checked as it is typed: its
// repository, and the pull request for a pull request link. FastAPI parses
// and checks it, with the same rules as creating a review.
const GET = async (request: Request) =>
    toRouteResponse(
        await resolveLink(new URL(request.url).searchParams.get("url") ?? ""),
    );

export { GET };
