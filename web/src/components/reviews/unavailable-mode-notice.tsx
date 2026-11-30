import { NoSymbolIcon } from "@heroicons/react/24/outline";

import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";

// Why the chosen review type can't be used on the picked repository, shown
// above its disabled fields.
const UnavailableModeNotice = ({ message }: { message: string }) => (
    <Alert>
        <NoSymbolIcon aria-hidden="true" />
        <AlertDescription>{message}</AlertDescription>
    </Alert>
);

export { UnavailableModeNotice };
