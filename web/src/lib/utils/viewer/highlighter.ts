import type { HighlighterCore } from "shiki/core";

import type { CodeToken } from "@/lib/types/viewer";
import { fileName } from "@/lib/utils/file-path";

// Shiki's lean core, created on first use, with the JavaScript regex engine
// (no WebAssembly download) and both themes. Languages load one at a time the
// first time a file needs them. Kept in an object so it is created once.
const shared: { highlighter?: Promise<HighlighterCore> } = {};

const highlighter = () =>
    (shared.highlighter ??= Promise.all([
        import("shiki/core"),
        import("shiki/engine/javascript"),
        import("shiki/themes"),
    ]).then(
        ([
            { createHighlighterCore },
            { createJavaScriptRegexEngine },
            themes,
        ]) =>
            createHighlighterCore({
                themes: [
                    themes.bundledThemes["github-light"],
                    themes.bundledThemes["github-dark"],
                ],
                langs: [],
                engine: createJavaScriptRegexEngine(),
            }),
    ));

// Files without an extension that Shiki can still highlight, by name.
const languageByFileName: Record<string, string> = {
    dockerfile: "docker",
    makefile: "make",
    gemfile: "ruby",
    rakefile: "ruby",
};

// A path's extension without the dot, or null when the name has none.
const extensionOf = (path: string) => {
    const name = fileName(path);
    return name.includes(".") ? (name.split(".").at(-1) ?? null) : null;
};

// The Shiki language for a file: the API's `language` is its extension
// (`ts`, `py`), which Shiki accepts as a language name for most files.
const languageFor = (path: string, extension: string | null) =>
    extension?.toLowerCase() ??
    languageByFileName[fileName(path).toLowerCase()];

// Highlights `code` line by line. Unknown languages, and any failure to load
// one, come back as plain lines, so a file always shows.
const highlightLines = async (
    code: string,
    language: string | undefined,
): Promise<CodeToken[][]> => {
    const plain = () => code.split("\n").map((content) => [{ content }]);
    const { bundledLanguages } = await import("shiki/langs");
    const load =
        language && Object.hasOwn(bundledLanguages, language)
            ? bundledLanguages[language as keyof typeof bundledLanguages]
            : undefined;
    if (!load) return plain();
    try {
        const shiki = await highlighter();
        await shiki.loadLanguage(load);
        return shiki
            .codeToTokens(code, {
                lang: language,
                themes: { light: "github-light", dark: "github-dark" },
            })
            .tokens.map((line) =>
                line.map(({ content, htmlStyle }) => ({
                    content,
                    light: htmlStyle?.color,
                    dark: htmlStyle?.["--shiki-dark"],
                })),
            );
    } catch {
        return plain();
    }
};

export { extensionOf, highlightLines, languageFor };
