import { useEffect, useState } from "react";

import type { Countdown } from "@/lib/types/api";

// Whole seconds left, ticking once a second and stopping at zero. Until the
// first tick after a new countdown, `now` is from before it started, so time
// is measured from whichever is later.
const useCountdown = (countdown: Countdown | undefined) => {
    const [now, setNow] = useState(Date.now);
    const until = countdown && countdown.startedAt + countdown.seconds * 1000;

    useEffect(() => {
        if (until === undefined) return;
        const timer = setInterval(() => {
            const current = Date.now();
            setNow(current);
            if (current >= until) clearInterval(timer);
        }, 1000);
        return () => clearInterval(timer);
    }, [until]);

    return countdown && until !== undefined
        ? Math.max(
              0,
              Math.ceil((until - Math.max(now, countdown.startedAt)) / 1000),
          )
        : 0;
};

export { useCountdown };
