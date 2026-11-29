import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { getSession } from "@/services/auth/auth";

// One session check per render, however many layouts and pages ask. FastAPI
// checks the cookie against the database; the proxy only checked that a
// cookie exists.
const readSession = cache(getSession);

// The signed-in user, or null. Used where signed-out visitors are welcome
// (navigation, landing page, login page). An outage also reads as signed out,
// so those pages still render instead of failing or redirecting in a loop.
const getUser = async () => {
    const session = await readSession();
    return session.success ? session.data.user : null;
};

// For pages that need an account: a missing, expired or revoked session goes
// to sign in. Other failures (the API being down) fall through, so the page
// shows its own error rather than bouncing to /login, which would loop.
const verifySession = async () => {
    const session = await readSession();
    if (!session.success && session.error.code === "unauthenticated")
        redirect("/login");
};

export { getUser, verifySession };
