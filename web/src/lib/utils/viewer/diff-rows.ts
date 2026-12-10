import type { Side } from "@/lib/types/reviews";
import type { DiffRow, ViewerLines } from "@/lib/types/viewer";
import { inRange, normaliseRange } from "@/lib/utils/viewer/line-range";

// A diff row's line number on `side`, or undefined when the row isn't on it
// (an added row has no before line, a removed row no head line).
const rowLine = (row: DiffRow, side: Side) =>
    side === "head"
        ? row.kind === "added" || row.kind === "context"
            ? row.newLine
            : undefined
        : row.kind === "removed" || row.kind === "context"
          ? row.oldLine
          : undefined;

// Which side and lines some selected rows cover: head lines when any row is
// on the head side, otherwise before lines.
const diffSelection = (rows: DiffRow[]) => {
    const side: Side = rows.some((row) => rowLine(row, "head") !== undefined)
        ? "head"
        : "before";
    const lines = rows.flatMap((row) =>
        row.kind === "hunk" || (side === "head" && row.kind === "removed")
            ? []
            : [rowLine(row, side) ?? 0],
    );
    const range =
        lines.length > 0
            ? normaliseRange(Math.min(...lines), Math.max(...lines))
            : null;
    return range && { side, range };
};

// Whether a row is within `lines` (a highlight or selection) on its side.
const rowMarked = (row: DiffRow, lines?: ViewerLines) =>
    lines !== undefined && inRange(rowLine(row, lines.side), lines.range);

// The code-block line variant for a row: the reviewer's highlight, then the
// user's selection, then what kind of row it is.
const rowVariant = (
    row: DiffRow,
    highlight?: ViewerLines,
    selection?: ViewerLines,
) =>
    rowMarked(row, highlight)
        ? "highlighted"
        : rowMarked(row, selection)
          ? "selected"
          : row.kind === "context"
            ? "default"
            : row.kind;

export { diffSelection, rowLine, rowVariant };
