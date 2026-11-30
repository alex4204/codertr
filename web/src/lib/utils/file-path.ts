// A repository path's file name and the folder it is in ("" at the root).
// Paths use forward slashes, as the review API returns them.
const fileName = (path: string) => path.split("/").at(-1) ?? path;

const folderPath = (path: string) => path.split("/").slice(0, -1).join("/");

export { fileName, folderPath };
