import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GithubSignIn } from "@/components/auth/github-sign-in";
import { describeSignInError } from "@/lib/utils/auth/sign-in-errors";
import { getUser } from "@/services/auth/session";

const metadata: Metadata = { title: "Sign in" };

// Signed-in visitors have nothing to do here. `error` is the code the GitHub
// callback sends back with; it is only ever mapped to a fixed message.
const LoginPage = async ({ searchParams }: PageProps<"/login">) => {
    if (await getUser()) redirect("/reviews");
    const { error } = await searchParams;

    return (
        <GithubSignIn
            error={describeSignInError(
                typeof error === "string" ? error : undefined,
            )}
        />
    );
};

export default LoginPage;

export { metadata };
