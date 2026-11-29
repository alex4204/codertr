import type { z } from "zod";

const formatValidationErrors = (error: z.ZodError): string =>
    error.issues
        .map((issue) => {
            const field = issue.path.map(String).join(".");
            return field ? `${field}: ${issue.message}` : issue.message;
        })
        .join(" ");

export { formatValidationErrors };
