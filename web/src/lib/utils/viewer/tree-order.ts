import type { TreeEntry } from "@/lib/types/reviews";

// Folders first, then files, each alphabetically, as GitHub lists them.
const compareTreeEntries = (a: TreeEntry, b: TreeEntry) =>
    a.type === b.type
        ? a.path.localeCompare(b.path)
        : a.type === "dir"
          ? -1
          : 1;

// The folders that hold `path`, outermost first: "src/lib/a.ts" is in "src"
// and "src/lib".
const parentFolders = (path: string) =>
    path
        .split("/")
        .slice(0, -1)
        .map((_, index, parts) => parts.slice(0, index + 1).join("/"));

// `folders` with `path`'s parents opened too, keeping those already open.
const withParentsOpen = (folders: string[], path: string) => [
    ...folders,
    ...parentFolders(path).filter((folder) => !folders.includes(folder)),
];

export { compareTreeEntries, parentFolders, withParentsOpen };
