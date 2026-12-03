import { cn } from "cn";

// A circular spinner: a faint ring with a quarter arc turning around it, in
// the current text colour.
const Spinner = ({ className, ...props }: React.ComponentProps<"svg">) => (
    <svg
        data-slot="spinner"
        role="status"
        aria-label="Loading"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        className={cn("size-4 animate-spin", className)}
        {...props}
    >
        <circle cx="12" cy="12" r="9" className="opacity-25" />
        <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
);

export { Spinner };
