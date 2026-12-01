import { CodeBracketSquareIcon } from "@heroicons/react/24/outline";

import { TextLink } from "@/components/ui/link/text-link";

// The CodeRTR name and logo, linking home. Shared by the navigation bar and
// the sign-in pages, which have no navigation.
const BrandLink = () => (
    <TextLink
        href="/"
        variant="plain"
        className="flex items-center gap-2 text-lg font-semibold tracking-tight"
    >
        <CodeBracketSquareIcon className="size-5" aria-hidden="true" />
        CodeRTR
    </TextLink>
);

export { BrandLink };
