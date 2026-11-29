import { cn } from "cn";

const EmptyTitle = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="empty-title"
        className={cn(
            "font-heading text-lg font-medium tracking-tight",
            className,
        )}
        {...props}
    />
);

export { EmptyTitle };
