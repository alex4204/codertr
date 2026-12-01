import { cn } from "cn";
import type { ReactNode } from "react";

// A page's heading: an optional `label` above the h1 `title`, a
// `description`, and `actions` in a fixed column at the top right (below the
// title on narrow screens). `children` add rows underneath, such as a review's
// state and date. `align="center"` centres it for narrow form pages, and
// `size="sm"` gives a smaller title for long names such as a repository.
const PageHeader = ({
    title,
    label,
    description,
    actions,
    align = "start",
    size = "default",
    className,
    children,
}: {
    title: ReactNode;
    label?: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    align?: "start" | "center";
    size?: "default" | "sm";
    className?: string;
    children?: ReactNode;
}) => (
    <header
        data-slot="page-header"
        className={cn(
            "space-y-4",
            align === "center" && "text-center",
            className,
        )}
    >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="min-w-0 space-y-2">
                {label && (
                    <p className="text-sm text-muted-foreground">{label}</p>
                )}
                <h1
                    className={cn(
                        "font-semibold tracking-tight text-balance",
                        size === "sm" ? "text-3xl" : "text-4xl",
                    )}
                >
                    {title}
                </h1>
                {description && (
                    <p className="text-pretty text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    {actions}
                </div>
            )}
        </div>
        {children}
    </header>
);

export { PageHeader };
