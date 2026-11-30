import { useMemo, useReducer } from "react";

import type { Viewer } from "@/lib/types/viewer";
import {
    initialViewerState,
    reduceViewer,
    viewerActions,
} from "@/lib/utils/viewer/viewer-state";

// The code viewer's state (open tabs, the active one, the reviewer's
// highlight and the user's selection) and its actions. The room owns it, so
// the viewer and the reviewer's tools change the same state.
const useViewer = (): Viewer => {
    const [state, dispatch] = useReducer(reduceViewer, initialViewerState);
    const actions = useMemo(() => viewerActions(dispatch), []);
    return { state, ...actions };
};

export { useViewer };
