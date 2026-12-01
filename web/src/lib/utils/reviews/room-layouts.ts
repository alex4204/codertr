import type { RoomLayout } from "@/lib/types/realtime";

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

export { roomLayout, resolveLayout, roomLayouts };
