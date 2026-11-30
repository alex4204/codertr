import type { ReviewFile } from "@/lib/types/reviews";
import type { ViewerLines } from "@/lib/types/viewer";
import { describeRange } from "@/lib/utils/viewer/line-range";

// The app's notes to the reviewer, sent as system messages: they give the
// reviewer context without being part of the transcript.

// Selected code included with a selection, at most this much.
const maxSelectionLines = 80;
const maxSelectionCharacters = 4000;

// What the user selected, with the code when the file is at hand, so the
// reviewer can talk about it without reading it first. It doesn't ask for a
// reply: the user says what they want.
const selectionNote = (selection: ViewerLines, file?: ReviewFile) => {
    const { path, side, range } = selection;
    const where = `${describeRange(range)} of ${path}${side === "before" ? " as it was before the changes" : ""}`;
    const end = Math.min(range.end, range.start + maxSelectionLines - 1);
    const code = file?.content
        .split("\n")
        .slice(range.start - 1, end)
        .map((line, index) => `${range.start + index}: ${line}`)
        .join("\n")
        .slice(0, maxSelectionCharacters);
    return [
        `The user selected ${where} in the viewer. Don't respond to this note; use it as context for what they say next.`,
        ...(code ? [code] : []),
        ...(end < range.end
            ? [`(The selection continues to line ${range.end}.)`]
            : []),
    ].join("\n");
};

// Asks the reviewer to finish: submit the summary, without speaking.
const summaryRequest =
    "The user ended the review. Call submit_review_summary now with a summary grounded in this conversation. Don't say anything.";

export { selectionNote, summaryRequest };
