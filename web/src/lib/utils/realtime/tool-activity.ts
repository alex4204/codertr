import { z } from "zod";

import { reviewToolNameSchema } from "@/lib/types/realtime";

// What the captions say about one of the reviewer's lookups, from the tool's
// name and its arguments (a JSON string from the model): what it is doing
// while the tool runs, and what it did once `done`. Unknown tools say
// nothing.

const argsSchema = z
    .object({
        path: z.string().optional(),
        query: z.string().optional(),
        start_line: z.number().optional(),
        end_line: z.number().optional(),
    })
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
    const { path, query, start_line: start, end_line: end } = parseArgs(json);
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
        case "show_code": {
            const lines =
                start === undefined
                    ? ""
                    : end === undefined || end === start
                      ? `, line ${start}`
                      : `, lines ${start}–${end}`;
            const what = path ? `${path}${lines}` : "some code";
            return say(`Showing ${what}`, `Showed ${what}`);
        }
        case "end_review":
            return say("Ending the review", "Ended the review");
        case "submit_review_summary":
            return say("Writing the summary", "Wrote the summary");
    }
};

export { toolActivity };
