import type { DiffRow } from "@/lib/types/viewer";

// A hunk header: `@@ -12,7 +12,9 @@ optional section name`. Captures the
// first line number of the old side (after `-`) and of the new side (after
// `+`); the counts after the commas are optional in the format and unused
// here, because rows are numbered as they are read.
const hunkHeader = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

type Cursor = { rows: DiffRow[]; oldLine: number; newLine: number };

const readLine = ({ rows, oldLine, newLine }: Cursor, line: string): Cursor => {
    const hunk = hunkHeader.exec(line);
    if (hunk)
        return {
            rows: [...rows, { kind: "hunk", text: line }],
            oldLine: Number(hunk[1]),
            newLine: Number(hunk[2]),
        };
    const [marker, text] = [line.charAt(0), line.slice(1)];
    if (marker === "+")
        return {
            rows: [...rows, { kind: "added", text, newLine }],
            oldLine,
            newLine: newLine + 1,
        };
    if (marker === "-")
        return {
            rows: [...rows, { kind: "removed", text, oldLine }],
            oldLine: oldLine + 1,
            newLine,
        };
    // "\ No newline at end of file" describes the line before; skip it.
    if (marker === "\\") return { rows, oldLine, newLine };
    return {
        rows: [...rows, { kind: "context", text, oldLine, newLine }],
        oldLine: oldLine + 1,
        newLine: newLine + 1,
    };
};

// GitHub's patches start at the first `@@` header, with no file header lines.
// Lines before any hunk are ignored, and a trailing newline adds no row.
const parseDiff = (patch: string): DiffRow[] => {
    const lines = patch.replace(/\n$/, "").split("\n");
    const start = lines.findIndex((line) => hunkHeader.test(line));
    return start === -1
        ? []
        : lines
              .slice(start)
              .reduce<Cursor>(readLine, { rows: [], oldLine: 0, newLine: 0 })
              .rows;
};

export { parseDiff };
