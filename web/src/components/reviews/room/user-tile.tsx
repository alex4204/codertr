"use client";

import { MicrophoneIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import {
    motion,
    useAnimationFrame,
    useMotionValue,
    useSpring,
} from "framer-motion";

import { Avatar } from "@/components/ui/avatar/avatar";
import { AvatarFallback } from "@/components/ui/avatar/avatar-fallback";
import { AvatarImage } from "@/components/ui/avatar/avatar-image";
import { Badge } from "@/components/ui/badge/badge";
import { Card } from "@/components/ui/card/card";
import {
    githubAvatarUrl,
    loginInitials,
} from "@/lib/utils/github/github-avatar";

// The user's tile in the call, the same size and look as the reviewer's
// beside it: their GitHub avatar (or initials, "You" when the session
// couldn't be read), a ring that brightens with their microphone level while
// they speak, and their name with a muted badge in the corner. The ring only
// fades, so it doesn't move. The room sizes the tile and the avatar.
const UserTile = ({
    githubLogin,
    live,
    muted,
    getLevel,
    className,
    avatarClassName,
}: {
    githubLogin?: string;
    live: boolean;
    muted: boolean;
    getLevel: () => number;
    className?: string;
    avatarClassName?: string;
}) => {
    const target = useMotionValue(0);
    const level = useSpring(target, { stiffness: 500, damping: 30 });

    useAnimationFrame(() => {
        target.set(live && !muted ? Math.min(1, getLevel() * 5) : 0);
    });

    return (
        <Card
            className={cn(
                "relative aspect-video items-center justify-center overflow-hidden bg-muted py-0",
                className,
            )}
        >
            <div className="relative">
                <motion.span
                    aria-hidden="true"
                    className="absolute -inset-1.5 rounded-full border-4 border-primary"
                    style={{ opacity: level }}
                />
                <Avatar className={avatarClassName}>
                    {githubLogin && (
                        <AvatarImage
                            src={githubAvatarUrl(githubLogin, 160)}
                            alt=""
                        />
                    )}
                    <AvatarFallback className="text-lg">
                        {loginInitials(githubLogin ?? "You")}
                    </AvatarFallback>
                </Avatar>
            </div>
            <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-md bg-background/80 px-2 py-1 text-xs font-medium">
                {githubLogin ?? "You"}
                {muted && (
                    <Badge variant="secondary">
                        <MicrophoneIcon aria-hidden="true" />
                        Muted
                    </Badge>
                )}
            </span>
        </Card>
    );
};

export { UserTile };
