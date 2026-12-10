import { Avatar } from "@/components/ui/avatar/avatar";
import { AvatarFallback } from "@/components/ui/avatar/avatar-fallback";
import { AvatarImage } from "@/components/ui/avatar/avatar-image";
import {
    githubAvatarUrl,
    loginInitials,
} from "@/lib/utils/github/github-avatar";

// A GitHub user's profile picture, fetched at `imageSize` pixels, with their
// initials while it loads or if it can't. Without a login (the session
// couldn't be read) it shows "YO", for "You". Decorative: the control or
// label beside it names the user.
const GithubAvatar = ({
    login,
    imageSize,
    className,
    fallbackClassName,
}: {
    login?: string;
    imageSize: number;
    className?: string;
    fallbackClassName?: string;
}) => (
    <Avatar className={className}>
        {login && (
            <AvatarImage src={githubAvatarUrl(login, imageSize)} alt="" />
        )}
        <AvatarFallback className={fallbackClassName}>
            {loginInitials(login ?? "You")}
        </AvatarFallback>
    </Avatar>
);

export { GithubAvatar };
