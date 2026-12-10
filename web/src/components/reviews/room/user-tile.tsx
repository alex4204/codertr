"use client";

import { MicrophoneIcon } from "@heroicons/react/24/outline";
import {
    motion,
    useAnimationFrame,
    useMotionValue,
    useSpring,
} from "framer-motion";

import { GithubAvatar } from "@/components/auth/github-avatar";
import { CallTile } from "@/components/reviews/call-tile";
import { Badge } from "@/components/ui/badge/badge";

// The user's tile in the call, the same size and look as the reviewer's
// beside it: their GitHub avatar (or initials, "You" when the session
// couldn't be read), a ring that brightens with their microphone level while
// they speak, and their name with a muted badge in the corner. The ring only
// fades, so it doesn't move. The room sizes the avatar.
const UserTile = ({
    githubLogin,
    live,
    muted,
    getLevel,
    avatarClassName,
}: {
    githubLogin?: string;
    live: boolean;
    muted: boolean;
    getLevel: () => number;
    avatarClassName?: string;
}) => {
    const target = useMotionValue(0);
    const level = useSpring(target, { stiffness: 500, damping: 30 });

    useAnimationFrame(() => {
        target.set(live && !muted ? Math.min(1, getLevel() * 5) : 0);
    });

    return (
        <CallTile
            label={
                <>
                    {githubLogin ?? "You"}
                    {muted && (
                        <Badge variant="secondary">
                            <MicrophoneIcon aria-hidden="true" />
                            Muted
                        </Badge>
                    )}
                </>
            }
        >
            <div className="relative">
                <motion.span
                    aria-hidden="true"
                    className="absolute -inset-1.5 rounded-full border-4 border-primary"
                    style={{ opacity: level }}
                />
                <GithubAvatar
                    login={githubLogin}
                    imageSize={160}
                    className={avatarClassName}
                    fallbackClassName="text-lg"
                />
            </div>
        </CallTile>
    );
};

export { UserTile };
