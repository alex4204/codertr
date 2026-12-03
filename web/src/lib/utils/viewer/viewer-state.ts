import type { Dispatch } from "react";

import type { Side } from "@/lib/types/reviews";
import type {
    LineRange,
    ViewerAction,
    ViewerDocument,
    ViewerLines,
    ViewerState,
} from "@/lib/types/viewer";
import { documentKey } from "@/lib/utils/viewer/line-range";

const initialViewerState: ViewerState = {
    documents: [],
    activeKey: null,
    highlight: null,
    reveal: null,
    selection: null,
};

// Opening a document makes it active, adding a tab if it isn't open, and
// replaces the highlight when it brings one. It scrolls to the highlight, or
// to the lines it reveals, or else stays where it was. Closing the active tab
// moves to its neighbour and drops the lines that were in it.
const reduceViewer = (
    state: ViewerState,
    action: ViewerAction,
): ViewerState => {
    switch (action.type) {
        case "open": {
            const key = documentKey(action.document);
            const isOpen = state.documents.some(
                (item) => documentKey(item) === key,
            );
            return {
                ...state,
                documents: isOpen
                    ? state.documents
                    : [...state.documents, action.document],
                activeKey: key,
                highlight: action.highlight ?? state.highlight,
                reveal: action.highlight ?? action.reveal ?? null,
            };
        }
        case "activate":
            return { ...state, activeKey: action.key };
        case "select":
            return { ...state, selection: action.selection };
        case "close": {
            const keys = state.documents.map(documentKey);
            const index = keys.indexOf(action.key);
            const documents = state.documents.filter((_, at) => at !== index);
            const neighbour = documents.at(
                Math.min(index, documents.length - 1),
            );
            const keep = (lines: ViewerLines | null) =>
                lines?.documentKey === action.key ? null : lines;
            return {
                documents,
                activeKey:
                    state.activeKey !== action.key
                        ? state.activeKey
                        : neighbour
                          ? documentKey(neighbour)
                          : null,
                highlight: keep(state.highlight),
                reveal: keep(state.reveal),
                selection: keep(state.selection),
            };
        }
    }
};

// Lines of `document`: a file's are on its own side; a diff's are on `side`.
const linesOf = (
    document: ViewerDocument,
    range: LineRange,
    side: Side,
): ViewerLines => ({
    documentKey: documentKey(document),
    path: document.path,
    side: document.kind === "file" ? document.side : side,
    range,
});

// What the room and the reviewer's tools do to the viewer. `open` highlights
// `range`; `reveal` only scrolls to it (head side by default for a diff).
const viewerActions = (dispatch: Dispatch<ViewerAction>) => ({
    open: (document: ViewerDocument, range?: LineRange, side: Side = "head") =>
        dispatch({
            type: "open",
            document,
            highlight: range && linesOf(document, range, side),
        }),
    reveal: (
        document: ViewerDocument,
        range?: LineRange,
        side: Side = "head",
    ) =>
        dispatch({
            type: "open",
            document,
            reveal: range && linesOf(document, range, side),
        }),
    activate: (key: string) => dispatch({ type: "activate", key }),
    close: (key: string) => dispatch({ type: "close", key }),
    select: (selection: ViewerLines | null) =>
        dispatch({ type: "select", selection }),
});

export { initialViewerState, reduceViewer, viewerActions };
