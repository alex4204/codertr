import { useSyncExternalStore } from "react";

// False on the server and while hydrating, then true. For content that reads
// through this app's Route Handlers from the browser, which the server can't
// render, so both sides first render the same fallback.
const useIsHydrated = () =>
    useSyncExternalStore(
        () => () => {},
        () => true,
        () => false,
    );

export { useIsHydrated };
