import { cn } from "cn";
import * as React from "react";

const NativeSelectOptGroup = ({
    className,
    ...props
}: React.ComponentProps<"optgroup">) => (
    <optgroup
        data-slot="native-select-optgroup"
        className={cn("bg-[Canvas] text-[CanvasText]", className)}
        {...props}
    />
);

export { NativeSelectOptGroup };
