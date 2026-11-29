import { CodeBracketSquareIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

// Auth pages stand alone, without the site navigation or footer: the logo and
// the form, centred on the screen. The landing page does the selling.
const AuthLayout = ({ children }: LayoutProps<"/">) => (
    <main
        id="main-content"
        className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-10"
    >
        <Link
            href="/"
            className="flex items-center gap-2 rounded-sm text-lg font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
            <CodeBracketSquareIcon className="size-5" aria-hidden="true" />
            CodeRTR
        </Link>
        <div className="w-full max-w-md">{children}</div>
    </main>
);

export default AuthLayout;
