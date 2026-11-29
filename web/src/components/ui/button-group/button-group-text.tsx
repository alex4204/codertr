import { cn } from "cn";

const ButtonGroupText = ({
    className,
    render,
    ...props
}: React.ComponentProps<"div"> & {
    render?: (props: React.HTMLAttributes<HTMLElement>) => React.ReactNode;
}) => {
    if (render) {
        const renderProps = {
            "data-slot": "button-group-text",
            className: cn(
                "flex items-center gap-2 rounded-md border bg-muted px-2.5 text-sm font-medium shadow-xs [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
                className,
            ),
            ...props,
        };
        return render(renderProps);
    }
    return (
        <div
            data-slot="button-group-text"
            className={cn(
                "flex items-center gap-2 rounded-md border bg-muted px-2.5 text-sm font-medium shadow-xs [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
                className,
            )}
            {...props}
        />
    );
};

export { ButtonGroupText };
