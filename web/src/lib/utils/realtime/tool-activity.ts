import { z } from "zod";

import { reviewToolNameSchema } from "@/lib/types/realtime";

// What the captions say about one of the reviewer's lookups, from the tool's
// name and its arguments (a JSON string from the model): what it is doing
// while the lookup runs, and what it did once `done`. Tools the user sees the
// result of, or that aren't lookups, say nothing.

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

const toolActivity = (
    name: string,
    json: string,
    done = false,
): string | undefined => {
    const tool = reviewToolNameSchema.safeParse(name);
    if (!tool.success) return undefined;
    const { path, query } = parseArgs(json);
    const say = (running: string, finished: string) =>
        done ? finished : `${running}…`;
    switch (tool.data) {
        case "list_files": {
            const place = path
                ? path.endsWith("/")
                    ? path
                    : `${path}/`
                : "the repository";
            return say(`Looking through ${place}`, `Looked through ${place}`);
        }
        case "read_file":
            return path
                ? say(`Reading ${path}`, `Read ${path}`)
                : say("Reading a file", "Read a file");
        case "search_code":
            return query
                ? say(`Searching for “${query}”`, `Searched for “${query}”`)
                : say("Searching the code", "Searched the code");
        case "list_changes":
            return say("Checking the changes", "Checked the changes");
        case "read_diff":
            return path
                ? say(
                      `Reading the changes to ${path}`,
                      `Read the changes to ${path}`,
                  )
                : say("Reading the changes", "Read the changes");
        default:
            return undefined;
    }
};

export { toolActivity };
