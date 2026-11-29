// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { useMicrophoneCheck } from "@/hooks/use-microphone-check";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

test.each(["unmount", "stop"])(
    "releases late microphone permission after %s",
    async (cancel) => {
        const stop = vi.fn();
        class TestStream {
            getTracks = () => [{ stop }];
        }
        vi.stubGlobal("MediaStream", TestStream);
        const permission = Promise.withResolvers<MediaStream>();
        vi.stubGlobal("navigator", {
            mediaDevices: { getUserMedia: vi.fn(() => permission.promise) },
        });
        const { result, unmount } = renderHook(useMicrophoneCheck);
        const pending = { start: Promise.resolve() };
        act(() => {
            pending.start = result.current.start();
        });
        if (cancel === "unmount") unmount();
        else act(() => result.current.stop());
        await act(async () => {
            permission.resolve(new TestStream() as unknown as MediaStream);
            await pending.start;
        });
        expect(stop).toHaveBeenCalledOnce();
    },
);

test("releases the microphone when audio analysis cannot be initialized", async () => {
    const stop = vi.fn();
    class TestStream {
        getTracks = () => [{ stop }];
    }
    class UnavailableAudioContext {
        constructor() {
            throw new Error("Audio unavailable");
        }
    }
    vi.stubGlobal("MediaStream", TestStream);
    vi.stubGlobal("AudioContext", UnavailableAudioContext);
    vi.stubGlobal("navigator", {
        mediaDevices: {
            getUserMedia: vi.fn().mockResolvedValue(new TestStream()),
        },
    });
    const { result } = renderHook(useMicrophoneCheck);
    await act(async () => {
        await result.current.start();
    });
    expect(stop).toHaveBeenCalledOnce();
    expect(result.current.status).toBe("error");
});
