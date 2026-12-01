"use server";

import { saveVoiceFormSchema } from "@/lib/types/settings";
import { formatValidationErrors } from "@/lib/utils/validation-errors";
import { saveSettings } from "@/services/settings/settings";

// Site-wide actions, for things reachable from any page (the avatar menu's
// Settings window). Exported actions must be statically `async`.

// The saved voice, or a message. `isOutdated` means the API no longer offers
// the chosen voice (`invalid_voice`), so the window reloads the list.
type SaveVoiceState =
    | { voice: string; message?: undefined; isOutdated?: undefined }
    | { voice?: undefined; message: string; isOutdated?: boolean }
    | null;

const saveVoiceAction = async (
    _previous: SaveVoiceState,
    formData: FormData,
): Promise<SaveVoiceState> => {
    const form = saveVoiceFormSchema.safeParse(Object.fromEntries(formData));
    if (!form.success) return { message: formatValidationErrors(form.error) };

    const result = await saveSettings(form.data.voice);
    return result.success
        ? { voice: result.data.voice }
        : {
              message: result.error.message,
              isOutdated: result.error.code === "invalid_voice",
          };
};

export { saveVoiceAction, type SaveVoiceState };
