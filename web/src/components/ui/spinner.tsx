import { ArrowPathIcon as Loader2Icon } from "@heroicons/react/24/outline";
import { cn } from "cn";

const Spinner = ({ className, ...props }: React.ComponentProps<"svg">) => (
    <Loader2Icon
        data-slot="spinner"
        role="status"
        aria-label="Loading"
        className={cn("size-4 animate-spin", className)}
        {...props}
    />
);

export { Spinner };
