import { useEffect, useState } from "react";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { ApiResponse } from "@/lib/types/api";
import {
    selectSearchDelayMs,
    selectSearchMessages,
} from "@/lib/utils/select-search";

// Server search for a searchable dropdown whose first page was cut short
// (`isEnabled`). While the user types, the dropdown filters what it has;
// after a pause it asks `search` and shows the server's ranked matches
// instead, unfiltered. A reply for an older query is ignored. Closing the
// dropdown clears the search. `field` spreads onto SearchableSelectField.
// `search` must be stable between renders.
const useSelectSearch = <T extends { truncated: boolean }>(
    search: (query: string) => Promise<ApiResponse<T>>,
    isEnabled: boolean,
) => {
    const [query, setQuery] = useState("");
    const trimmed = query.trim();
    const settled = useDebouncedValue(trimmed, selectSearchDelayMs);
    const [answer, setAnswer] = useState<{
        query: string;
        result: ApiResponse<T>;
    } | null>(null);

    useEffect(() => {
        if (!isEnabled || !settled) return;
        const superseded = new AbortController();
        void search(settled).then((result) => {
            if (!superseded.signal.aborted)
                setAnswer({ query: settled, result });
        });
        return () => superseded.abort();
    }, [isEnabled, settled, search]);

    const isSearching = isEnabled && trimmed !== "";
    const result =
        isSearching && answer?.query === trimmed ? answer.result : null;

    return {
        found: result?.success ? result.data : null,
        field: {
            inputValue: query,
            onInputChange: setQuery,
            onOpenChange: (isOpen: boolean) => {
                if (!isOpen) setQuery("");
            },
            isFiltered: !result?.success,
            status: !isSearching
                ? null
                : !result
                  ? selectSearchMessages.searching
                  : !result.success
                    ? result.error.message
                    : result.data.truncated
                      ? selectSearchMessages.more
                      : null,
        },
    };
};

export { useSelectSearch };
