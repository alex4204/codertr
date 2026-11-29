import { cn } from "cn";

const EmptyDescription = ({
    className,
    ...props
}: React.ComponentProps<"p">) => (
    <div
        data-slot="empty-description"
        className={cn(
            "text-sm/relaxed text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary",
            className,
        )}
        {...props}
    />
);

export { EmptyDescription };
