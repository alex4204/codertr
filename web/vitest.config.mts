import path from "node:path";

import { defineConfig } from "vitest/config";

const vitestConfig = defineConfig({
    resolve: {
        alias: {
            "@": path.resolve(import.meta.dirname, "src"),
        },
    },
    test: {
        include: ["tests/**/*.test.ts"],
        environment: "node",
        setupFiles: ["tests/setup.ts"],
    },
});

export default vitestConfig;
