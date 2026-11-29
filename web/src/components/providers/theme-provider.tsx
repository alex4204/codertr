"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

const ThemeProvider = ({ children }: { children: React.ReactNode }) => (
    <NextThemesProvider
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
