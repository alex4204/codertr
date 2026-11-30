// The first and last line elements the user's text selection touches inside
// `container`, read from `attribute` on each line, or null when nothing is
// selected or the selection starts or ends outside the container. Lets the
// user pick lines by selecting code the ordinary way.
const selectedLines = (container: HTMLElement, attribute: string) => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return null;
    const lineOf = (node: Node | null) => {
        const element = node instanceof Element ? node : node?.parentElement;
        const line = element?.closest(`[${attribute}]`);
        return line && container.contains(line)
            ? line.getAttribute(attribute)
            : null;
    };
    const first = lineOf(selection.anchorNode);
    const last = lineOf(selection.focusNode);
    return first !== null && last !== null
        ? [Number(first), Number(last)]
        : null;
};

export { selectedLines };
