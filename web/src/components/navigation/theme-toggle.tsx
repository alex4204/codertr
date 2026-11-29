"use client";

import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button/button";

const ThemeToggle = () => {
    const { resolvedTheme, setTheme } = useTheme();
    return (
        <Button
            variant="outline"
            size="icon"
            aria-label="Toggle light and dark mode"
            onPress={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
        >
            <SunIcon aria-hidden="true" className="hidden dark:block" />
            <MoonIcon aria-hidden="true" className="dark:hidden" />
        </Button>
    );
};

export { ThemeToggle };
