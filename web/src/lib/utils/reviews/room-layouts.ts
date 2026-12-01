import { roomLayoutSchema, type RoomLayout } from "@/lib/types/realtime";

// The layout every room uses for now. The others below stay supported so
// a picker can let the user choose again later.
const roomLayout: RoomLayout = "side";

// The room's layouts, as a picker would offer them. "auto" follows what the
// reviewer is doing (see resolveLayout).
const roomLayouts = {
    auto: { label: "Automatic" },
    side: { label: "Side by side" },
    code: { label: "Code focus" },
    call: { label: "Call focus" },
} satisfies Record<RoomLayout, { label: string }>;

// The layout to show. A chosen layout always wins. Automatic shows side by
// side until the call is live; then code focus while the reviewer works with
// code, side by side while anything is open, and call focus otherwise.
const resolveLayout = (
    chosen: RoomLayout,
    {
        live,
        codeActive,
        hasOpenCode,
    }: { live: boolean; codeActive: boolean; hasOpenCode: boolean },
): Exclude<RoomLayout, "auto"> =>
    chosen !== "auto"
        ? chosen
        : !live
          ? "side"
          : codeActive
            ? "code"
            : hasOpenCode
              ? "side"
              : "call";

// The chosen layout is remembered in this browser. Storage can be missing or
// blocked; the room then starts on automatic and the choice isn't kept.
const storageKey = "codertr-room-layout";

const readStoredLayout = (): RoomLayout => {
    try {
        return roomLayoutSchema
            .catch("auto")
            .parse(window.localStorage.getItem(storageKey));
    } catch {
        return "auto";
    }
};

const storeLayout = (layout: RoomLayout) => {
    try {
        window.localStorage.setItem(storageKey, layout);
    } catch {}
};

// Another tab changing the stored layout, for useSyncExternalStore.
const subscribeToStoredLayout = (changed: () => void) => {
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
};

export {
    roomLayout,
    readStoredLayout,
    resolveLayout,
    roomLayouts,
    storeLayout,
    subscribeToStoredLayout,
};
