import { normaliseRange } from "@/lib/utils/viewer/line-range";

// The range of `attribute` values (line numbers or row indexes) on the first
// and last lines the user's text selection touches inside `container`, or
// null when nothing in it is selected. Lets the user pick lines by selecting
// code the ordinary way.
const selectedRange = (container: HTMLElement, attribute: string) => {
    const selection = window.getSelection();
    const valueAt = (node: Node | null) => {
        const element = node instanceof Element ? node : node?.parentElement;
        const line = element?.closest(`[${attribute}]`);
        return line && container.contains(line)
            ? Number(line.getAttribute(attribute))
            : null;
    };
    const first = selection?.isCollapsed
        ? null
        : valueAt(selection?.anchorNode ?? null);
    const last = valueAt(selection?.focusNode ?? null);
    return first === null || last === null ? null : normaliseRange(first, last);
};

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

// Scrolls the first element matching `selector` to the middle of the code's
// own scroll area, smoothly unless the user asked for reduced motion. Only
// that area moves: scrollIntoView would also scroll the page to it.
const revealLine = (container: HTMLElement | null, selector: string) => {
    const line = container?.querySelector<HTMLElement>(selector);
    const area = line && scrollParent(line);
    if (!line || !area) return;
    const top =
        line.getBoundingClientRect().top -
        area.getBoundingClientRect().top +
        area.scrollTop;
    area.scrollTo({
        top: top - (area.clientHeight - line.offsetHeight) / 2,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
    });
};

export { revealLine, selectedRange };
