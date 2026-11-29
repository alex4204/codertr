import { cn } from "cn";

const Empty = ({ className, ...props }: React.ComponentProps<"div">) => (
    <div
        data-slot="empty"
        className={cn(
            "flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-lg border-dashed p-12 text-center text-balance",
            className,
        )}
        {...props}
    />
);

export { Empty };
