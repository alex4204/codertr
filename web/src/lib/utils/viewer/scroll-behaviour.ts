// Smooth scrolling to the reviewer's highlight, unless the user asked for
// reduced motion.
const scrollBehaviour = (): ScrollBehavior =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth";

export { scrollBehaviour };
