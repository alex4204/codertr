// The nearest ancestor of `element` that scrolls vertically, below the page
// itself; null when there's none.
const scrollParent = (element: HTMLElement) => {
    for (
        let node = element.parentElement;
        node && node !== document.body;
        node = node.parentElement
    ) {
        const { overflowY } = getComputedStyle(node);
        if (
            ["auto", "scroll"].includes(overflowY) &&
            node.scrollHeight > node.clientHeight
        )
            return node;
    }
    return null;
};

// Scrolls `element` into view within its own scroll area only, smoothly
// unless the user asked for reduced motion: to the middle (`center`), or
// just enough to show it, and only when it's out of view (`nearest`).
// scrollIntoView would also scroll the page.
const scrollIntoArea = (element: HTMLElement, block: "center" | "nearest") => {
    const area = scrollParent(element);
    if (!area) return;
    const offset =
        element.getBoundingClientRect().top - area.getBoundingClientRect().top;
    const fits =
        offset >= 0 && offset + element.offsetHeight <= area.clientHeight;
    if (block === "nearest" && fits) return;
    const top =
        block === "center"
            ? area.scrollTop +
              offset -
              (area.clientHeight - element.offsetHeight) / 2
            : offset < 0
              ? area.scrollTop + offset
              : area.scrollTop +
                offset +
                element.offsetHeight -
                area.clientHeight;
    area.scrollTo({
        top,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
    });
};

// A ref for the current row of a list, such as the open file in the file
// tree: scrolls it into view (only if it's out of view) when it becomes the
// current row. Stable, so React calls it only when the row changes.
const revealListItem = (element: HTMLElement | null) => {
    if (element) scrollIntoArea(element, "nearest");
};

export { revealListItem, scrollIntoArea };
