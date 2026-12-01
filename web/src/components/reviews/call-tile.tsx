import { cn } from "cn";
import type { ReactNode } from "react";

import { Card } from "@/components/ui/card/card";

// A participant's tile in a call, shared by the reviewer's orb and the user's
// avatar: a 16:9 muted card with its picture centred and its `label` (the
// name, and anything beside it) in the bottom corner.
const CallTile = ({
    label,
    className,
    children,
}: {
    label: ReactNode;
    className?: string;
    children: ReactNode;
}) => (
    <Card
        className={cn(
            "relative aspect-video items-center justify-center overflow-hidden bg-muted py-0",
            className,
        )}
    >
        {children}
        <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-md bg-background/80 px-2 py-1 text-xs font-medium">
            {label}
        </span>
    </Card>
);

export { CallTile };
