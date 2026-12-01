import type { ApiResponse } from "@/lib/types/api";
import type { VoiceSettings } from "@/lib/types/settings";
import { browserFetch } from "@/lib/utils/browser-fetch";

// The Settings window's sections, in the order its side list shows them.
const settingsSections = [
    {
        id: "voice",
        label: "Voice",
        title: "Reviewer voice",
        description: "The voice the reviewer speaks with during a call.",
    },
] as const;

type SettingsSection = (typeof settingsSections)[number]["id"];

// The voices offered and the user's saved one, read when the window opens
// (and again when the API says the list changed).
const loadVoiceSettings = (): Promise<ApiResponse<VoiceSettings>> =>
    browserFetch<VoiceSettings>("/api/settings/voice");

export { settingsSections, loadVoiceSettings, type SettingsSection };
