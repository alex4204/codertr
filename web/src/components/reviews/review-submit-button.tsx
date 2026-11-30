import { CodeBracketSquareIcon } from "@heroicons/react/24/outline";

import { Button } from "@/components/ui/button/button";
import { Spinner } from "@/components/ui/spinner";

// The new-review form's submit button, with its pending spinner and the
// rate-limit countdown.
const ReviewSubmitButton = ({
    isDisabled,
    isPending,
    waitFor,
}: {
    isDisabled: boolean;
    isPending: boolean;
    waitFor: number;
}) => (
    <Button type="submit" isDisabled={isDisabled || isPending || waitFor > 0}>
        {isPending ? (
            <Spinner aria-hidden="true" />
        ) : (
            <CodeBracketSquareIcon aria-hidden="true" />
        )}
        {waitFor > 0 ? `Try again in ${waitFor}s` : "Continue to review"}
    </Button>
);

export { ReviewSubmitButton };
