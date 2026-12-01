import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import unusedImports from "eslint-plugin-unused-imports";

const projectRules = {
    rules: {
        "jsx-file-extension": {
            meta: {
                type: "suggestion",
                schema: [],
                messages: {
                    unnecessaryTsx:
                        "This file contains no JSX; use .ts instead of .tsx.",
                },
            },
            create: (context) => {
                let hasJsx = false;
                return {
                    JSXElement: () => {
                        hasJsx = true;
                    },
                    JSXFragment: () => {
                        hasJsx = true;
                    },
                    "Program:exit": (node) => {
                        if (context.filename.endsWith(".tsx") && !hasJsx) {
                            context.report({
                                node,
                                messageId: "unnecessaryTsx",
                            });
                        }
                    },
                };
            },
        },
    },
};

// Arrow functions, and exports declared once at the end of the file.
const codeStyleSyntax = [
    {
        selector: "FunctionDeclaration",
        message: "Use an arrow function assigned to a const.",
    },
    {
        // Class methods and constructors cannot be arrows, so they are allowed.
        selector:
            "FunctionExpression:not(MethodDefinition > FunctionExpression)",
        message: "Use an arrow function.",
    },
    {
        selector: "ExportNamedDeclaration[declaration!=null]",
        message: "Declare first, then export at the end of the file.",
    },
    {
        selector: "ExportDefaultDeclaration[declaration.type!='Identifier']",
        message: "Declare the main value first, then export its identifier.",
    },
];

// Outside src/components/ui/, interactive controls come from the component
// library, which owns their focus, hover, disabled and keyboard behaviour
// (see CODING-STANDARDS.md, UI and styling). A hidden form input is plain
// data, so it is allowed. A real one-off gets an eslint-disable-next-line
// comment saying why. Other HTML is fine; repeated styled markup should
// become a component, which review catches rather than lint.
const rawControl = (names, use) => ({
    selector: `JSXOpeningElement[name.name=/^(${names})$/]`,
    message: `Use ${use} from the component library instead of a raw control.`,
});

const componentLibrarySyntax = [
    rawControl("a", "TextLink, LinkButton or Item (with href)"),
    rawControl("button", "Button, ListButton, Toggle or a menu item"),
    {
        selector:
            "JSXOpeningElement[name.name='input']:not(:has(JSXAttribute[name.name='type'][value.value='hidden']))",
        message:
            "Use Input, Checkbox, RadioGroup or a field component instead of a raw input.",
    },
    rawControl("select", "Select"),
    rawControl("textarea", "Textarea"),
];

const eslintConfig = defineConfig([
    ...nextVitals,
    ...nextTs,
    prettier,
    {
        rules: {
            // Arrow functions only.
            "func-style": ["error", "expression"],
            "prefer-arrow-callback": "error",
            "no-restricted-syntax": ["error", ...codeStyleSyntax],
            // Exports live at the bottom of the file, in one place.
            "import/exports-last": "error",
            "import/group-exports": "error",
            // Default exports only where Next.js needs them (see override below).
            "import/no-default-export": "error",
        },
    },
    {
        files: ["src/**/*.{ts,tsx}"],
        plugins: { "unused-imports": unusedImports, project: projectRules },
        rules: {
            "unused-imports/no-unused-imports": "error",
            "react/no-multi-comp": ["error", { ignoreStateless: false }],
            "project/jsx-file-extension": "error",
            // Return expressions directly; use a block body only when there is logic.
            "arrow-body-style": ["error", "as-needed"],
            // Package imports first, then @/ imports, one blank line between groups,
            // alphabetical within each group.
            "import/order": [
                "error",
                {
                    groups: [
                        "builtin",
                        "external",
                        "internal",
                        ["parent", "sibling", "index"],
                    ],
                    pathGroups: [{ pattern: "@/**", group: "internal" }],
                    "newlines-between": "always",
                    alphabetize: { order: "asc", caseInsensitive: true },
                },
            ],
        },
    },
    {
        files: ["src/**/*.tsx"],
        ignores: ["src/components/ui/**"],
        rules: {
            "no-restricted-syntax": [
                "error",
                ...codeStyleSyntax,
                ...componentLibrarySyntax,
            ],
        },
    },
    {
        files: [
            "src/app/**/{page,layout,not-found,error,global-error,loading,template,default}.tsx",
            "src/proxy.ts",
            "*.config.{ts,mjs,mts}",
        ],
        rules: {
            "import/no-default-export": "off",
        },
    },
    globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
