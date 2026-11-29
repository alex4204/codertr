"use client";

import { cn } from "cn";
import * as ResizablePrimitive from "react-resizable-panels";

const ResizablePanelGroup = ({
    className,
    ...props
}: ResizablePrimitive.GroupProps) => (
    <ResizablePrimitive.Group
        data-slot="resizable-panel-group"
        className={cn(
            "flex h-full w-full aria-[orientation=vertical]:flex-col",
            className,
        )}
        {...props}
    />
);

export { ResizablePanelGroup };
