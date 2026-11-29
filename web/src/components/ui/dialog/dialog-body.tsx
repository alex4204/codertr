import { cn } from "cn";
import type { ComponentProps } from "react";

const DialogBody = ({ className, ...props }: ComponentProps<"div">) => (
    <div
        data-slot="dialog-body"
        className={cn(
            "min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-contain",
            className,
        )}
        {...props}
    />
);

export { DialogBody };
