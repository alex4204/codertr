import { cn } from "cn";
import * as React from "react";

const BubbleContent = ({
    className,
    render,
    children,
    ...props
}: React.ComponentProps<"div"> & {
    render?: (props: React.HTMLAttributes<HTMLElement>) => React.ReactNode;
}) => {
    if (render) {
        const renderProps = {
            ...props,
            "data-slot": "bubble-content",
            className: cn(
                "w-fit max-w-full min-w-0 overflow-hidden rounded-xl border border-transparent px-3 py-2 text-sm leading-relaxed wrap-break-word group-data-[align=end]/bubble:self-end [button]:text-left [button,a]:transition-colors [button,a]:outline-none [button,a]:focus-visible:border-ring [button,a]:focus-visible:ring-3 [button,a]:focus-visible:ring-ring/50",
                className,
            ),
            children,
        };
        return render(renderProps);
    }
    return (
        <div
            {...props}
            data-slot="bubble-content"
            className={cn(
                "w-fit max-w-full min-w-0 overflow-hidden rounded-xl border border-transparent px-3 py-2 text-sm leading-relaxed wrap-break-word group-data-[align=end]/bubble:self-end [button]:text-left [button,a]:transition-colors [button,a]:outline-none [button,a]:focus-visible:border-ring [button,a]:focus-visible:ring-3 [button,a]:focus-visible:ring-ring/50",
                className,
            )}
        >
            {children}
        </div>
    );
};

export { BubbleContent };
