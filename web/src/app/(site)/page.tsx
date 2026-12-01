import {
    CodeBracketSquareIcon,
    EyeIcon,
    MicrophoneIcon,
} from "@heroicons/react/24/outline";
import { redirect } from "next/navigation";

import { ReviewPreview } from "@/components/reviews/review-preview";
import { LinkButton } from "@/components/ui/button/link-button";
import { getUser } from "@/services/auth/session";

const highlights = [
    {
        icon: CodeBracketSquareIcon,
        text: "Any public GitHub repo, branch or pull request",
    },
    {
        icon: MicrophoneIcon,
        text: "Ask questions and review changes out loud",
    },
    {
        icon: EyeIcon,
        text: "It opens and highlights the code it’s talking about",
    },
];

// Landing page for visitors who aren't signed in; members go straight to
// their reviews.
const HomePage = async () => {
    if (await getUser()) redirect("/reviews");

    // The hero fills the space between the navigation and the footer (about
    // 18rem with the layout's padding) and centres itself in it, so it doesn't
    // sit at the top of a tall screen. Stacked and centred on small screens.
    return (
        <div className="grid content-center items-center gap-12 lg:min-h-[calc(100dvh-18rem)] lg:grid-cols-2">
            <div className="flex flex-col items-center gap-8 text-center lg:items-start lg:text-left">
                <div className="space-y-4">
                    {/* eslint-disable-next-line no-restricted-syntax -- the landing hero headline is deliberately larger than PageHeader */}
                    <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                        Talk through the code.
                    </h1>
                    <p className="max-w-prose text-lg text-pretty text-muted-foreground">
                        Point CodeRTR at a GitHub project and review it by
                        voice. Ask how it works or what a change might break,
                        and it reads the code, then shows you the lines it
                        means.
                    </p>
                </div>
                <ul className="space-y-3 text-muted-foreground">
                    {highlights.map(({ icon: Icon, text }) => (
                        <li key={text} className="flex items-center gap-3">
                            <Icon
                                className="size-5 shrink-0"
                                aria-hidden="true"
                            />
                            {text}
                        </li>
                    ))}
                </ul>
                <LinkButton href="/reviews" size="lg">
                    Start reviewing
                </LinkButton>
            </div>
            <div className="mx-auto w-full max-w-2xl">
                <ReviewPreview />
            </div>
        </div>
    );
};

export default HomePage;
