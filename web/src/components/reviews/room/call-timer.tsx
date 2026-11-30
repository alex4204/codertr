"use client";

import { ClockIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import { useEffect, useState } from "react";

import { callWarningSeconds } from "@/lib/utils/realtime/review-call";
import { formatClock } from "@/lib/utils/reviews/format-clock";

// Time left in the call, from its end time. It turns to a warning in the last
// minute and says so once to screen readers.
const CallTimer = ({ endsAt }: { endsAt: number }) => {
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);
    const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
    const warning = left <= callWarningSeconds;

    return (
        <span
            className={cn(
                "flex items-center gap-1.5 text-sm tabular-nums",
                warning ? "text-destructive" : "text-muted-foreground",
            )}
        >
            <ClockIcon aria-hidden="true" className="size-4" />
            <span className="sr-only">Time left:</span>
            {formatClock(left)}
            <span aria-live="polite" className="sr-only">
                {warning ? "One minute left in the review." : ""}
            </span>
        </span>
    );
};

export { CallTimer };
