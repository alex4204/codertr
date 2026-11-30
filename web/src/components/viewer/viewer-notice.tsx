import { InformationCircleIcon } from "@heroicons/react/24/outline";

// A one-line note about partial coverage: a folder listed only in part, a
// file or diff cut short, or a diff GitHub didn't provide.
const ViewerNotice = ({ children }: { children: React.ReactNode }) => (
    <p className="flex items-center gap-2 border-b bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
        <InformationCircleIcon className="size-4 shrink-0" aria-hidden="true" />
        {children}
    </p>
);

export { ViewerNotice };
