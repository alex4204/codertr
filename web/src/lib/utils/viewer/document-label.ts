import type { ViewerDocument } from "@/lib/types/viewer";

// A tab's name: the file name, marked when it is a diff or the before side.
const documentLabel = (document: ViewerDocument) => {
    const name = document.path.split("/").at(-1) ?? document.path;
    return document.kind === "diff"
        ? `${name} (changes)`
        : document.side === "before"
          ? `${name} (before)`
          : name;
};

export { documentLabel };
