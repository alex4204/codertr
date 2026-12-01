"use client";

import { useState } from "react";

import { signOutAction } from "@/app/(auth)/actions";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { Avatar } from "@/components/ui/avatar/avatar";
import { AvatarFallback } from "@/components/ui/avatar/avatar-fallback";
import { AvatarImage } from "@/components/ui/avatar/avatar-image";
import { Button } from "@/components/ui/button/button";
import { LinkButton } from "@/components/ui/button/link-button";
import { DropdownMenu } from "@/components/ui/dropdown-menu/dropdown-menu";
import { DropdownMenuGroup } from "@/components/ui/dropdown-menu/dropdown-menu-group";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu/dropdown-menu-item";
import { DropdownMenuLabel } from "@/components/ui/dropdown-menu/dropdown-menu-label";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu/dropdown-menu-separator";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu/dropdown-menu-trigger";
import {
    githubAvatarUrl,
    loginInitials,
} from "@/lib/utils/github/github-avatar";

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
                    <Avatar className="size-8">
                        <AvatarImage
                            src={githubAvatarUrl(githubLogin, 64)}
                            alt=""
                        />
                        <AvatarFallback className="text-xs">
                            {loginInitials(githubLogin)}
                        </AvatarFallback>
                    </Avatar>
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
