import { LockClosedIcon } from "@heroicons/react/24/outline";

import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";

// What happens to a private repository's code, shown before it is reviewed.
// Only a branch or pull request review stores its changes, so only those
// mention it.
const PrivateCodeNotice = ({ storesChanges }: { storesChanges: boolean }) => (
    <Alert>
        <LockClosedIcon aria-hidden="true" />
        <AlertDescription>
            This repository is private.{" "}
            {storesChanges
                ? "Its changes are stored with the review, and the code the reviewer reads is sent to ElevenLabs, the voice service, during the call."
                : "The code the reviewer reads is sent to ElevenLabs, the voice service, during the call."}
        </AlertDescription>
    </Alert>
);

export { PrivateCodeNotice };
