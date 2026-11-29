"use client";

import { ErrorAlert } from "@/components/ui/error-alert";

// Last-resort boundary for the whole app (it sits inside the root layout, so
// it also catches failures in the (site) layout and the auth pages, such as
// the database being down). Visitors see a plain message instead of the
// exception; the error itself is still logged on the server.
const AppError = ({ retry }: { retry: () => void }) => (
    <main
        id="main-content"
        className="mx-auto flex min-h-dvh w-full max-w-xl items-center justify-center px-4"
    >
        <ErrorAlert
            title="The site isn’t available right now"
            message="Something went wrong on our side. Please try again in a moment."
            onRetry={retry}
        />
    </main>
);

export default AppError;
