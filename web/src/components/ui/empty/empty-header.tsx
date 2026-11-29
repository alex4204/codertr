import { cn } from "cn";

const EmptyHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="empty-header"
        className={cn("flex max-w-sm flex-col items-center gap-2", className)}
        {...props}
    />
);

export { EmptyHeader };
