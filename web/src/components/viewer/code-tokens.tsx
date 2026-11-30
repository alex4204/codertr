import type { CSSProperties } from "react";

import type { CodeToken } from "@/lib/types/viewer";

// One line of highlighted code. Each token carries its light and dark theme
// colours as CSS variables, and the theme picks one, so a theme switch needs
// no re-highlighting. The colours are GitHub's syntax themes from Shiki, the
// one place colours don't come from the site's tokens. A token without a
// colour keeps the surrounding text colour.
const CodeTokens = ({ tokens }: { tokens: CodeToken[] }) =>
    tokens.map(({ content, light, dark }, index) =>
        light || dark ? (
            <span
                key={index}
                className="text-(--code-light) dark:text-(--code-dark)"
                style={
                    {
                        "--code-light": light,
                        "--code-dark": dark ?? light,
                    } as CSSProperties
                }
            >
                {content}
            </span>
        ) : (
            <span key={index}>{content}</span>
        ),
    );

export { CodeTokens };
