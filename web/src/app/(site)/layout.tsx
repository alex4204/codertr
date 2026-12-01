import { NavigationBar } from "@/components/navigation/navigation-bar";
import { Separator } from "@/components/ui/separator";
import { SkipLink } from "@/components/ui/skip-link";
import { getUser } from "@/services/auth/session";

// Reads the user once so the navigation renders the right account controls on
// the server, with no flash while the client checks. Layouts are not re-run on
// client navigation, so this is for display only: pages that need an account
// call verifySession themselves.
const SiteLayout = async ({ children }: LayoutProps<"/">) => {
    const user = await getUser();

    return (
        <div className="flex min-h-dvh flex-col">
            <SkipLink />
            <NavigationBar githubLogin={user?.github_login} />
            <main
                id="main-content"
                tabIndex={-1}
                className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-16 lg:px-8"
            >
                {children}
            </main>
            <Separator />
            <footer>
                <div className="mx-auto w-full max-w-7xl px-4 py-6 text-sm text-muted-foreground sm:px-6 lg:px-8">
                    Review code out loud.
                </div>
            </footer>
        </div>
    );
};

export default SiteLayout;
