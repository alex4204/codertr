import type { ReactNode } from "react";

// The name in the bottom corner of a call tile, shared by the reviewer's and
// the user's tiles.
const TileLabel = ({ children }: { children: ReactNode }) => (
    <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-md bg-background/80 px-2 py-1 text-xs font-medium">
        {children}
    </span>
);

export { TileLabel };
