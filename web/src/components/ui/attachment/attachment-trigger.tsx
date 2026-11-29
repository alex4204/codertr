import { cn } from "cn";
import * as React from "react";

const AttachmentTrigger = ({
    className,
    render,
    type,
    children,
    ...props
}: React.ComponentProps<"button"> & {
    render?: (props: React.HTMLAttributes<HTMLElement>) => React.ReactNode;
}) => {
    if (render) {
        const renderProps = {
            ...props,
            "data-slot": "attachment-trigger",
            className: cn("absolute inset-0 z-10 outline-none", className),
            children,
        };
        return render(renderProps);
    }
    return (
        <button
            {...props}
            type={type ?? "button"}
            data-slot="attachment-trigger"
            className={cn("absolute inset-0 z-10 outline-none", className)}
        >
            {children}
        </button>
    );
};

export { AttachmentTrigger };
