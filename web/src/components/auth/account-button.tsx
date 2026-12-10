"use client";

import { useState } from "react";

import { signOutAction } from "@/app/(auth)/actions";
import { GithubAvatar } from "@/components/auth/github-avatar";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { Button } from "@/components/ui/button/button";
import { LinkButton } from "@/components/ui/button/link-button";
import { DropdownMenu } from "@/components/ui/dropdown-menu/dropdown-menu";
import { DropdownMenuGroup } from "@/components/ui/dropdown-menu/dropdown-menu-group";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu/dropdown-menu-item";
import { DropdownMenuLabel } from "@/components/ui/dropdown-menu/dropdown-menu-label";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu/dropdown-menu-separator";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu/dropdown-menu-trigger";

// Sign-in link, or the signed-in user's GitHub avatar (initials until it
// loads) opening a menu: who is signed in, which isn't selectable, then Log
// out, with Settings between them. The session is read on the server (the
// site layout passes the username), so the right control is there on first
// paint instead of popping in once the client has checked.
const AccountButton = ({ githubLogin }: { githubLogin?: string }) => {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    return githubLogin ? (
        <>
            <DropdownMenuTrigger>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Account"
                    className="rounded-full"
                >
                    <GithubAvatar
                        login={githubLogin}
                        imageSize={64}
                        className="size-8"
                        fallbackClassName="text-xs"
                    />
                </Button>
                <DropdownMenu
                    placement="bottom end"
                    className="w-auto min-w-48"
                >
                    <DropdownMenuGroup>
                        <DropdownMenuLabel className="text-sm font-normal">
                            Signed in as{" "}
                            <span className="font-medium text-foreground">
                                {githubLogin}
                            </span>
                        </DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onAction={() => setIsSettingsOpen(true)}>
                        Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        variant="destructive"
                        onAction={() => signOutAction()}
                    >
                        Log out
                    </DropdownMenuItem>
                </DropdownMenu>
            </DropdownMenuTrigger>
            {isSettingsOpen && (
                <SettingsDialog onClose={() => setIsSettingsOpen(false)} />
            )}
        </>
    ) : (
        <LinkButton href="/login" variant="outline">
            Sign in
        </LinkButton>
    );
};

export { AccountButton };
