# User settings contract (`/voices`, `/me/settings`)

FastAPI stores each user's own settings, starting with the voice the reviewer speaks with. Next.js calls these through its server-side API client for the Settings window. Change this file only when the contract changes, and in the same commit as the code.

All endpoints require the signed-in session, return the shared envelope and send `Cache-Control: no-store`. `PATCH` is a browser mutation, so it needs the exact `Origin`, `X-Requested-With: codertr-web` and a JSON body.

## Endpoints

| Method and path      | Request   | Success `data`                     | Notes                                                                          |
| -------------------- | --------- | ---------------------------------- | ------------------------------------------------------------------------------ |
| `GET /voices`        |           | `{voices: Voice[], default_voice}` | The same fixed list for every user, in display order. Not user data.           |
| `GET /me/settings`   |           | `{voice}`                          | The signed-in user's settings. `voice` is `default_voice` until they pick one. |
| `PATCH /me/settings` | `{voice}` | `{voice}`                          | Saves the user's voice and returns the saved settings.                         |

```text
Voice {
  id: string            // ElevenLabs voice ID; send this as `voice`
  name: string          // "Brian"
  description: string   // "American, male. Deep, resonant and comforting."
  preview_url: string | null  // a short public MP3 sample; show no play button when null
}
```

## Voices

- The list is fixed in the API: Brian (American, male, the default), Alice (British, female) and Charlie (Australian, male). They are ElevenLabs built-in voices. More voices need Voice Library voices added to the ElevenLabs account, which the free plan limits to 3.
- `start` issues the Realtime credential with the user's voice, so `realtime.session.audio.output.voice` already carries it; the browser keeps resending the session unchanged. A change applies from the next call, never one already running.
- A user who never picked a voice, or picked one that is no longer offered, gets `default_voice`. Show the user's `voice` as selected; do not keep a separate default in the web.

## Errors

| Code            | Status | When                                                       | Web app                                         |
| --------------- | ------ | ---------------------------------------------------------- | ----------------------------------------------- |
| `invalid_voice` | 422    | `PATCH /me/settings` with a voice that is not in the list. | Reload the voices and keep the saved selection. |

`unauthenticated` (401) and the browser-origin checks behave as on every other protected route.
