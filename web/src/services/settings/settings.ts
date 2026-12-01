import "server-only";

import type { Voice } from "@/lib/types/settings";
import { apiFetch } from "@/services/api/api";

// The signed-in user's settings (api/app/routes/user_settings/AGENTS.md).
// Nothing is cached: a saved change must show the next time Settings opens.

// The voices the reviewer can speak with, in display order.
const listVoices = () =>
    apiFetch<{ voices: Voice[]; default_voice: string }>("/voices", {
        cache: "no-store",
    });

// The user's settings; `voice` is the default until they pick one.
const getSettings = () =>
    apiFetch<{ voice: string }>("/me/settings", { cache: "no-store" });

// Saves the user's voice and returns the saved settings. A voice that isn't
// offered is refused with `invalid_voice`.
const saveSettings = (voice: string) =>
    apiFetch<{ voice: string }>("/me/settings", {
        method: "PATCH",
        json: { voice },
        cache: "no-store",
    });

export { listVoices, getSettings, saveSettings };
