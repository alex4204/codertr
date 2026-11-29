"use client";

import { useSyncExternalStore } from "react";

const mobileQuery = "(max-width: 767px)";

// These callbacks belong only to this hook. The snapshot is a stable boolean,
// and the subscription follows the media query instead of setting state in an effect.
const subscribe = (listener: () => void) => {
    const media = window.matchMedia(mobileQuery);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
};
const getSnapshot = () => window.matchMedia(mobileQuery).matches;
const getServerSnapshot = () => false;

const useIsMobile = () =>
    useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

export { useIsMobile };
