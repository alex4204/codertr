import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { buttonGroupVariants } from "@/components/ui/button-group/button-group-shared";

const ButtonGroup = ({
    className,
    orientation,
    ...props
}: React.ComponentProps<"div"> & VariantProps<typeof buttonGroupVariants>) => (
    <div
        role="group"
        data-slot="button-group"
        data-orientation={orientation}
        className={cn(buttonGroupVariants({ orientation }), className)}
        {...props}
    />
);

export { ButtonGroup };
