import { afterEach, expect, test, vi } from "vitest";

import { saveVoiceAction } from "@/app/(site)/actions";
import { GET } from "@/app/api/settings/voice/route";

const brian = {
    id: "nPczCjzI2devNBz1zQrb",
    name: "Brian",
    description: "American, male.",
    preview_url: "https://storage.googleapis.com/brian.mp3",
};

const envelope = (data: unknown, status = 200) =>
    Response.json({ success: true, data, error: null }, { status });

const failed = (code: string, message: string, status: number) =>
    Response.json(
        { success: false, data: null, error: { code, message } },
        { status },
    );

// Answers by path, so the order of parallel calls doesn't matter.
const respondByPath = (answers: Record<string, () => Response>) => {
    const fetch = vi.fn((url: URL) => Promise.resolve(answers[url.pathname]()));
    vi.stubGlobal("fetch", fetch);
    return fetch;
};

const voiceForm = (voice: string) => {
    const data = new FormData();
    data.set("voice", voice);
    return data;
};

afterEach(() => {
    vi.unstubAllGlobals();
});

test("loads the voices offered with the user's saved one", async () => {
    respondByPath({
        "/voices": () => envelope({ voices: [brian], default_voice: brian.id }),
        "/me/settings": () => envelope({ voice: brian.id }),
    });
    const response = await GET();
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
        success: true,
        data: { voices: [brian], voice: brian.id },
        error: null,
    });
});

test("passes on a failure to read the settings", async () => {
    respondByPath({
        "/voices": () => envelope({ voices: [brian], default_voice: brian.id }),
        "/me/settings": () => failed("unauthenticated", "Sign in again.", 401),
    });
    const response = await GET();
    expect(response.status).toBe(401);
});

test("saves the chosen voice by its ID", async () => {
    const fetch = respondByPath({
        "/me/settings": () => envelope({ voice: brian.id }),
    });
    await expect(saveVoiceAction(null, voiceForm(brian.id))).resolves.toEqual({
        voice: brian.id,
    });
    const [url, init] = fetch.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.pathname).toBe("/me/settings");
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ voice: brian.id });
});

test("asks the window to reload when the voice is no longer offered", async () => {
    respondByPath({
        "/me/settings": () =>
            failed("invalid_voice", "That voice isn't offered.", 422),
    });
    await expect(saveVoiceAction(null, voiceForm("gone"))).resolves.toEqual({
        message: "That voice isn't offered.",
        isOutdated: true,
    });
});

test("never calls the API without a voice", async () => {
    const fetch = respondByPath({});
    const state = await saveVoiceAction(null, voiceForm(" "));
    expect(state?.message).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
});
