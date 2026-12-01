import { useEffect, useState } from "react";

// `value` once it has stopped changing for `delayMs`, so a request can wait
// for the user to pause typing.
const useDebouncedValue = <T>(value: T, delayMs: number) => {
    const [settled, setSettled] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setSettled(value), delayMs);
        return () => clearTimeout(timer);
    }, [value, delayMs]);

    return settled;
};

export { useDebouncedValue };
