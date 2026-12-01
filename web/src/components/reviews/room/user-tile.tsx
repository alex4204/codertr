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

// The user's tile in the call, beside the reviewer's orb: their GitHub
// avatar and username (or "You" when the session couldn't be read), a ring
// that brightens with their microphone level while they speak, and a muted
// badge. The ring only fades, so it doesn't move.
const UserTile = ({
    githubLogin,
    live,
    muted,
    getLevel,
    compact = false,
}: {
    githubLogin?: string;
    live: boolean;
    muted: boolean;
    getLevel: () => number;
    compact?: boolean;
}) => {
    const target = useMotionValue(0);
    const level = useSpring(target, { stiffness: 500, damping: 30 });

    useAnimationFrame(() => {
        target.set(live && !muted ? Math.min(1, getLevel() * 5) : 0);
    });

    return (
        <Card
            className={cn(
                "relative flex flex-col items-center justify-center gap-3",
                compact ? "p-3" : "p-6",
            )}
        >
            <div className="relative">
                <motion.span
                    aria-hidden="true"
                    className="absolute -inset-1.5 rounded-full border-4 border-primary"
                    style={{ opacity: level }}
                />
                <Avatar className={compact ? "size-12" : "size-24 sm:size-32"}>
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
            <span className="flex items-center gap-2 text-sm font-medium">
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
