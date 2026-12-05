"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// `nonce` lets next-themes' inline script run under the page's policy.
const ThemeProvider = ({
    children,
    nonce,
}: {
    children: React.ReactNode;
    nonce?: string;
}) => (
    <NextThemesProvider
        nonce={nonce}
        attribute="class"
        defaultTheme="system"
        enableSystem
        storageKey="codertr-theme"
        disableTransitionOnChange
    >
        {children}
    </NextThemesProvider>
);

export { ThemeProvider };
