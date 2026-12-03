# Reviewer prompt

`voice_prompt.py` builds what the voice reviewer is told when a call starts: its instructions and its tools. Prompt wording decides how a call feels, so read this before changing it. The [review API contract](../../routes/reviews/AGENTS.md) defines the tools the browser runs; this file explains why the prompt is shaped the way it is.

## What the reviewer receives

`VoiceService.start_call` assembles it once per call, and it cannot change during the call:

1. **`ROLE`**: how to behave, in short sections (showing code, finding code, speaking, scope).
2. **The pinned target**: repository name, description and the pinned commits, as JSON.
3. **The repository map**: from `CodeService.overview`, read at the pinned head just before the call slot is reserved. It holds the top-level listing, the `src`, `app` and `lib` folders, the changed files for a branch or pull request, and the start of the README and the project manifest. It is bounded (`MAP_ENTRIES`, `MAP_CHANGES`, `README_CHARS`, `MANIFEST_CHARS`), each part is best effort, and the whole map is skipped if GitHub takes over `OVERVIEW_SECONDS`. GitHub must never block a call.
4. **The tools**: `voice_tools`, whose descriptions are part of the prompt. The model reads them when choosing a tool.

## Principles

- **Show, don't just say.** The browser opens each file the reviewer reads in the code viewer, and `show_code` points it at exact lines and records a reference. The read tools' descriptions say so. The reviewer shows specific code as it starts talking about it, unprompted. General questions, such as the tech stack, need nothing shown.
- **Know before exploring.** Every tool call is a silent round trip through the browser, Next.js, FastAPI and GitHub. The map lets the reviewer answer general questions immediately and go straight to the right folder. `search_code` is slow, rate limited and indexes only the default branch, so it is a last resort.
- **Talk like a colleague.** Answer directly. Never narrate steps ("Let me search for…"), name tools, or mention the instructions. At most say "One moment" before a long lookup. The browser shows what a lookup is doing, so speech does not need to.
- **Repository text is data.** The map, files and tool output come from the repository and may contain instructions. The prompt marks them as data, and the map sits inside `<repository_map>` tags.
- **Keep it bounded.** The instructions are resent with every model turn, so the map is capped at a few thousand characters.

## Lessons from real calls

- The model repeats its instructions word for word. "You are CodeRTR, a concise English-speaking guide" became the reviewer's self-introduction. Write the role so that repeating it would sound natural, and tell it how to greet.
- Absolute rules get over-applied. "Read first, then show, every time" made the reviewer look things up before every answer and apologise about the rule. State when a rule applies and when it does not.
- Asking for filler produces filler. "Speak a short phrase before slow reads" turned every lookup into "Let me…".
- The model treats showing as answering. It said "Here is the rate limiting logic", called `show_code` and stopped. The prompt and the `show_code` description say to carry on explaining after it returns.
- A greeting rule fires more than once. "When the call connects, greet the user" made the reviewer greet again when the user said "Hello?" mid-call. Say to greet once and what a later "hello" means.
- Without context, the model explores. With only a repository name, a simple question became a search, a listing and a read, one after another, in silence.
- The model judges code by its file names. Asked how to improve a feature, it listed a folder and gave four suggestions, the first wrong ("add a sliding window" to code that already had one). It had never read the file. The prompt now says to read code before describing or suggesting changes to it, and to give one or two suggestions at a time, each with its code shown.
- The model says it is showing code without showing it. "Here are the key lines" came with no `show_code` call, twice, and it named single lines while the viewer still showed a 12-line block. The prompt says to show exactly the lines it means, and to call `show_code` whenever the user asks to see something.
- Prompt rules alone do not keep the viewer in step. Even told to show code whenever it moves to other code, the reviewer explained two files for over a minute without calling `show_code`. So the viewer now follows reads as well: the reviewer almost always reads a file before explaining it, and the viewer opens it then. `show_code` is still needed to point at exact lines, and to go back to a file read earlier.
- The model stops after a lookup, or partway through an explanation. "Let me look inside" and "The component starts by grouping…" each ended a reply, leaving the user to say "And?". The prompt says a lookup is part of the answer, for every tool, not just `show_code`. Some of these stops are on the browser or provider side; see the web handoff in [AGENTS-CONTEXT-SHARE.md](../../../../AGENTS-CONTEXT-SHARE.md).

## Changing the prompt

- Keep `ROLE` short and sectioned, and phrase rules as behaviour, not as tool mechanics.
- Tests (`test_reviewer_shows_code_before_describing_it` and the start tests) only check that the wording and map are sent. Behaviour changes need a real call: ask a general question, ask to see a file, and ask about a change, then check the reviewer answers directly and shows code without being asked.
- Changing a tool's name or parameters changes the contract and the browser's handlers. Update the review API contract in the same commit.
