// A link to the page's main content, hidden until focused, for keyboard
// users to skip the navigation. A native in-page anchor, so the browser
// moves focus to the target (give it tabIndex={-1}).
const SkipLink = ({ href = "#main-content" }: { href?: string }) => (
    <a
        href={href}
        data-slot="skip-link"
        className="sr-only rounded-md bg-background px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
    >
        Skip to content
    </a>
);

export { SkipLink };
