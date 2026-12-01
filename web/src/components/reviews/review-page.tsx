import type { ComponentProps, ReactNode } from "react";

import { ReviewHeader } from "@/components/reviews/review-header";

// The shell shared by a review's pages (the room and the results): the same
// header, then the page's own body at the same distance below it.
const ReviewPage = ({
    children,
    ...header
}: ComponentProps<typeof ReviewHeader> & { children: ReactNode }) => (
    <div className="space-y-8">
        <ReviewHeader {...header} />
        {children}
    </div>
);

export { ReviewPage };
