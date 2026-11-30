import { useEffect, useEffectEvent, useState } from "react";

// Runs `load` whenever `key` changes and returns its result, or undefined
// while it runs (and when `key` is null). A result that arrives after the key
// moved on is dropped. For the room's on-demand reads, which Server
// Components can't do: `load` resolves to an envelope and never throws.
const useLoaded = <T>(key: string | null, load: () => Promise<T>) => {
    const [loaded, setLoaded] = useState<{ key: string; value: T } | null>(
        null,
    );
    const run = useEffectEvent(load);

    useEffect(() => {
        if (key === null) return;
        const current = { live: true };
        run().then((value) => {
            if (current.live) setLoaded({ key, value });
        });
        return () => {
            current.live = false;
        };
    }, [key]);

    return loaded?.key === key ? loaded.value : undefined;
};

export { useLoaded };
