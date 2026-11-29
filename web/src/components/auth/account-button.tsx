"use client";

import { signOutAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button/button";
import { LinkButton } from "@/components/ui/button/link-button";

// Sign-in link, or the signed-in GitHub username with a sign-out button. The
// session is read on the server (the site layout passes the username), so the right button
// is there on first paint instead of popping in once the client has checked.
const AccountButton = ({ githubLogin }: { githubLogin?: string }) =>
    githubLogin ? (
        <div className="flex items-center gap-2">
            <span className="hidden max-w-40 truncate text-sm text-muted-foreground lg:inline">
                {githubLogin}
            </span>
            <Button variant="outline" onPress={() => signOutAction()}>
                Sign out
            </Button>
        </div>
    ) : (
        <LinkButton href="/login" variant="outline">
            Sign in
        </LinkButton>
    );

export { AccountButton };
