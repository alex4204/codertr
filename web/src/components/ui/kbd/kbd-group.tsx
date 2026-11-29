"use client";

import { cn } from "cn";
import { Keyboard as KbdPrimitive } from "react-aria-components";

const KbdGroup = ({ className, ...props }: React.ComponentProps<"div">) => (
    <KbdPrimitive
        data-slot="kbd-group"
        className={cn("inline-flex items-center gap-1", className)}
        {...props}
    />
);

export { KbdGroup };
