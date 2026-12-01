// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { useSelectSearch } from "@/hooks/use-select-search";
import type { ApiResponse } from "@/lib/types/api";
import {
    selectSearchDelayMs,
    selectSearchMessages,
} from "@/lib/utils/select-search";

type Found = { names: string[]; truncated: boolean };

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const found = (names: string[], truncated = false): ApiResponse<Found> => ({
    success: true,
    data: { names, truncated },
    error: null,
});

// A search whose replies the test sends, per query.
const controlledSearch = () => {
    const replies = new Map<string, (result: ApiResponse<Found>) => void>();
    const search = vi.fn(
        (query: string) =>
            new Promise<ApiResponse<Found>>((resolve) =>
                replies.set(query, resolve),
            ),
    );
    return { search, reply: (query: string) => replies.get(query)! };
};

const type = async (
    result: { current: ReturnType<typeof useSelectSearch<Found>> },
    query: string,
) => {
    act(() => result.current.field.onInputChange(query));
    await act(async () => {
        await vi.advanceTimersByTimeAsync(selectSearchDelayMs);
    });
};

test("filters locally until the server's matches arrive, then shows them", async () => {
    vi.useFakeTimers();
    const { search, reply } = controlledSearch();
    const { result } = renderHook(() => useSelectSearch(search, true));

    await type(result, " login ");
    expect(search).toHaveBeenCalledWith("login");
    expect(result.current.field.isFiltered).toBe(true);
    expect(result.current.field.status).toBe(selectSearchMessages.searching);

    await act(async () => reply("login")(found(["feature/login"], true)));
    expect(result.current.found?.names).toEqual(["feature/login"]);
    expect(result.current.field.isFiltered).toBe(false);
    expect(result.current.field.status).toBe(selectSearchMessages.more);
});

test("ignores a reply for an older query", async () => {
    vi.useFakeTimers();
    const { search, reply } = controlledSearch();
    const { result } = renderHook(() => useSelectSearch(search, true));

    await type(result, "log");
    await type(result, "login");
    await act(async () => reply("log")(found(["old"])));
    expect(result.current.found).toBeNull();

    await act(async () => reply("login")(found(["feature/login"])));
    expect(result.current.found?.names).toEqual(["feature/login"]);
});

test("never searches a complete list, and closing clears the search", async () => {
    vi.useFakeTimers();
    const { search } = controlledSearch();
    const { result } = renderHook(() => useSelectSearch(search, false));

    await type(result, "login");
    expect(search).not.toHaveBeenCalled();
    expect(result.current.field.status).toBeNull();

    act(() => result.current.field.onOpenChange(false));
    expect(result.current.field.inputValue).toBe("");
});
