import type { TreeEntry } from "@/lib/types/reviews";

// Folders first, then files, each alphabetically, as GitHub lists them.
const compareTreeEntries = (a: TreeEntry, b: TreeEntry) =>
    a.type === b.type
        ? a.path.localeCompare(b.path)
        : a.type === "dir"
          ? -1
          : 1;

export { compareTreeEntries };
