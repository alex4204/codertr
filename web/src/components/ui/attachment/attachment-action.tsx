import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";

const AttachmentAction = ({
    className,
    variant,
    size = "icon-xs",
    ...props
}: React.ComponentProps<typeof Button>) => (
    <Button
        data-slot="attachment-action"
        variant={variant ?? "ghost"}
        size={size}
        className={cn(className)}
        {...props}
    />
);

export { AttachmentAction };
