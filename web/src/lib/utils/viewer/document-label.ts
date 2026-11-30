import type { ViewerDocument } from "@/lib/types/viewer";
import { fileName } from "@/lib/utils/file-path";

// A tab's name: the file name, marked when it is a diff or the before side.
const documentLabel = (document: ViewerDocument) => {
    const name = fileName(document.path);
    return document.kind === "diff"
        ? `${name} (changes)`
        : document.side === "before"
          ? `${name} (before)`
          : name;
};

export { documentLabel };
