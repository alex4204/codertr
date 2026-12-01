import { z } from "zod";

import { reviewToolNameSchema } from "@/lib/types/realtime";

// What the room says while one of the reviewer's lookups runs, from the
// tool's name and its arguments (a JSON string from the model). Tools the
// user sees the result of, or that aren't lookups, say nothing.

const argsSchema = z
    .object({ path: z.string().optional(), query: z.string().optional() })
    .catch({});

const parseArgs = (json: string) => {
    try {
        return argsSchema.parse(JSON.parse(json));
    } catch {
        return {};
    }
};

const toolActivity = (name: string, json: string): string | undefined => {
    const tool = reviewToolNameSchema.safeParse(name);
    if (!tool.success) return undefined;
    const { path, query } = parseArgs(json);
    switch (tool.data) {
        case "list_files":
            return `Looking through ${path ? (path.endsWith("/") ? path : `${path}/`) : "the repository"}…`;
        case "read_file":
            return path ? `Reading ${path}…` : "Reading a file…";
        case "search_code":
            return query ? `Searching for “${query}”…` : "Searching the code…";
        case "list_changes":
            return "Checking the changes…";
        case "read_diff":
            return path
                ? `Reading the changes to ${path}…`
                : "Reading the changes…";
        default:
            return undefined;
    }
};

export { toolActivity };
