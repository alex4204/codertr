import { useCallback, useMemo, useReducer } from "react";

import type { Side } from "@/lib/types/reviews";
import type {
    LineRange,
    ViewerDocument,
    ViewerLines,
    ViewerState,
} from "@/lib/types/viewer";
import { documentKey } from "@/lib/utils/viewer/line-range";

type Action =
    | { type: "open"; document: ViewerDocument; highlight?: ViewerLines }
    | { type: "activate"; key: string }
    | { type: "close"; key: string }
    | { type: "select"; selection: ViewerLines | null };

const initialState: ViewerState = {
    documents: [],
    activeKey: null,
    highlight: null,
    selection: null,
};

// Opening a document makes it active, adding a tab if it isn't open. A
// highlight replaces the previous one; opening without one keeps it. Closing
// the active tab moves to its neighbour, and drops the highlight and selection
// that belonged to it.
const reduce = (state: ViewerState, action: Action): ViewerState => {
    if (action.type === "open") {
        const key = documentKey(action.document);
        const open = state.documents.some((item) => documentKey(item) === key);
        return {
            ...state,
            documents: open
                ? state.documents
                : [...state.documents, action.document],
            activeKey: key,
            highlight: action.highlight ?? state.highlight,
        };
    }
    if (action.type === "activate") return { ...state, activeKey: action.key };
    if (action.type === "select")
        return { ...state, selection: action.selection };

    const index = state.documents.findIndex(
        (item) => documentKey(item) === action.key,
    );
    const documents = state.documents.filter((_, at) => at !== index);
    const neighbour = documents[Math.min(index, documents.length - 1)];
    const forget = (lines: ViewerLines | null) =>
        lines?.documentKey === action.key ? null : lines;
    return {
        documents,
        activeKey:
            state.activeKey === action.key
                ? neighbour
                    ? documentKey(neighbour)
                    : null
                : state.activeKey,
        highlight: forget(state.highlight),
        selection: forget(state.selection),
    };
};

// The code viewer's state: open tabs, the active one, the reviewer's
// highlight and the user's selection. The room owns it, so the viewer and the
// reviewer's tools change the same state.
const useViewer = () => {
    const [state, dispatch] = useReducer(reduce, initialState);

    // Opens a document, and highlights `range` in it when given. A file's
    // lines are on its own side; a diff's are on `side` (head by default).
    const open = useCallback(
        (document: ViewerDocument, range?: LineRange, side: Side = "head") =>
            dispatch({
                type: "open",
                document,
                highlight: range && {
                    documentKey: documentKey(document),
                    path: document.path,
                    side: document.kind === "file" ? document.side : side,
                    range,
                },
            }),
        [],
    );
    const activate = useCallback(
        (key: string) => dispatch({ type: "activate", key }),
        [],
    );
    const close = useCallback(
        (key: string) => dispatch({ type: "close", key }),
        [],
    );
    const select = useCallback(
        (selection: ViewerLines | null) =>
            dispatch({ type: "select", selection }),
        [],
    );

    return useMemo(
        () => ({ state, open, activate, close, select }),
        [state, open, activate, close, select],
    );
};

type Viewer = ReturnType<typeof useViewer>;

export { useViewer, type Viewer };
