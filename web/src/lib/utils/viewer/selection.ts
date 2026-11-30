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

// Scrolls the first element matching `selector` to the middle of the view,
// smoothly unless the user asked for reduced motion.
const revealLine = (container: HTMLElement | null, selector: string) =>
    container?.querySelector(selector)?.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
    });

export { revealLine, selectedRange };
