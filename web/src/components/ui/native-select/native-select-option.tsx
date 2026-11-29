import { cn } from "cn";
import * as React from "react";

const NativeSelectOption = ({
    className,
    ...props
}: React.ComponentProps<"option">) => (
    <option
        data-slot="native-select-option"
        className={cn("bg-[Canvas] text-[CanvasText]", className)}
        {...props}
    />
);

export { NativeSelectOption };
