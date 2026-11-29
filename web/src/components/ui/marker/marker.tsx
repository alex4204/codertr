import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import * as React from "react";

import { markerVariants } from "@/components/ui/marker/marker-shared";

const Marker = ({
    className,
    variant = "default",
    render,
    children,
    ...props
}: React.ComponentProps<"div"> &
    VariantProps<typeof markerVariants> & {
        render?: (props: React.HTMLAttributes<HTMLElement>) => React.ReactNode;
    }) => {
    if (render) {
        const renderProps = {
            ...props,
            "data-slot": "marker",
            "data-variant": variant,
            className: cn(markerVariants({ variant, className })),
            children,
        };
        return render(renderProps);
    }
    return (
        <div
            {...props}
            data-slot="marker"
            data-variant={variant}
            className={cn(markerVariants({ variant, className }))}
        >
            {children}
        </div>
    );
};

export { Marker };
