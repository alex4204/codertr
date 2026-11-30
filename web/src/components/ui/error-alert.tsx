import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";

import { Button } from "@/components/ui/button/button";
import { LinkButton } from "@/components/ui/button/link-button";
import { Empty } from "@/components/ui/empty/empty";
import { EmptyContent } from "@/components/ui/empty/empty-content";
import { EmptyDescription } from "@/components/ui/empty/empty-description";
import { EmptyHeader } from "@/components/ui/empty/empty-header";
import { EmptyMedia } from "@/components/ui/empty/empty-media";
import { EmptyTitle } from "@/components/ui/empty/empty-title";

// Page-level handled error, shown in the same centred card as the empty
// states. The title is an <h2> because it renders directly under the route's
// <h1>. Pass retryHref to navigate (labelled retryLabel, "Try again" by
// default), or onRetry from a client error boundary to re-render the segment.
const ErrorAlert = ({
    title,
    message,
    retryHref,
    retryLabel = "Try again",
    onRetry,
}: {
    title: string;
    message: string;
    retryHref?: string;
    retryLabel?: string;
    onRetry?: () => void;
}) => (
    // Theme tokens only: a faint destructive tint sets the card apart from the
    // page in both light and dark mode (card and background match in light).
    <Empty
        role="alert"
        className="border border-destructive/20 bg-destructive/5"
    >
        <EmptyHeader>
            <EmptyMedia
                variant="icon"
                className="bg-destructive/10 text-destructive"
            >
                <ExclamationTriangleIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
                <h2>{title}</h2>
            </EmptyTitle>
            <EmptyDescription>{message}</EmptyDescription>
        </EmptyHeader>
        {(retryHref || onRetry) && (
            <EmptyContent>
                {retryHref && (
                    <LinkButton variant="outline" href={retryHref}>
                        {retryLabel}
                    </LinkButton>
                )}
                {onRetry && (
                    <Button variant="outline" onPress={onRetry}>
                        Try again
                    </Button>
                )}
            </EmptyContent>
        )}
    </Empty>
);

export { ErrorAlert };
