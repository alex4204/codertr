import { cn } from "cn";

const EmptyContent = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="empty-content"
        className={cn(
            "flex w-full max-w-sm min-w-0 flex-col items-center gap-4 text-sm text-balance",
            className,
        )}
        {...props}
    />
);

export { EmptyContent };
