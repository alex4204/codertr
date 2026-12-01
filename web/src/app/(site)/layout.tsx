import { NavigationBar } from "@/components/navigation/navigation-bar";
import { getUser } from "@/services/auth/session";

// Reads the user once so the navigation renders the right account controls on
// the server, with no flash while the client checks. Layouts are not re-run on
// client navigation, so this is for display only: pages that need an account
// call verifySession themselves.
const SiteLayout = async ({ children }: LayoutProps<"/">) => {
    const user = await getUser();

    return (
        <div className="flex min-h-dvh flex-col">
            {/* eslint-disable-next-line no-restricted-syntax -- a skip link must be a native in-page anchor so the browser moves focus */}
            <a
                href="#main-content"
                className="sr-only rounded-md bg-background px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50"
            >
                Skip to content
            </a>
            <NavigationBar githubLogin={user?.github_login} />
            <main
                id="main-content"
                tabIndex={-1}
                className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-16 lg:px-8"
            >
                {children}
            </main>
            <footer className="border-t">
                <div className="mx-auto w-full max-w-7xl px-4 py-6 text-sm text-muted-foreground sm:px-6 lg:px-8">
                    Review code out loud.
                </div>
            </footer>
        </div>
    );
};

export default SiteLayout;
