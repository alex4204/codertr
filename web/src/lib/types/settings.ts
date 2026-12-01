import { z } from "zod";

// Schemas

// The API's shapes (api/app/routes/user_settings/AGENTS.md). Responses from
// FastAPI are trusted as typed; the form schema validates what the browser
// sends.

// A voice the reviewer can speak with. `id` is the ElevenLabs voice ID, the
// value saved; `preview_url` is a short public sample, or null for none.
const voiceSchema = z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    preview_url: z.string().nullable(),
});

// The voices offered, in display order, and the user's saved one, as the
// Settings window loads them together.
const voiceSettingsSchema = z.object({
    voices: z.array(voiceSchema),
    voice: z.string(),
});

// The voice form: the chosen voice's ID. The API checks it is offered.
const saveVoiceFormSchema = z.object({
    voice: z.string().trim().min(1, "Choose a voice.").max(100),
});

// Inferred types

type Voice = z.infer<typeof voiceSchema>;
type VoiceSettings = z.infer<typeof voiceSettingsSchema>;

export {
    voiceSchema,
    voiceSettingsSchema,
    saveVoiceFormSchema,
    type Voice,
    type VoiceSettings,
};
