import "server-only";

import type { GithubCallback, GithubStart, Session } from "@/lib/types/auth";
import { apiFetch } from "@/services/api/api";

// Starts a GitHub sign-in. FastAPI sets the temporary attempt cookie, which
// apiFetch relays, and returns the GitHub page to send the visitor to. An
// existing session cookie is forwarded so FastAPI can rotate it afterwards.
const startGithubSignIn = () =>
    apiFetch<GithubStart>("/auth/github/start", {
        method: "POST",
        relayCookies: true,
    });

// Finishes it with what GitHub returned. FastAPI checks the attempt cookie,
// state and PKCE, clears the attempt cookie and sets the session cookie. The
// callback is a navigation from GitHub, so the browser sent no Origin: the
// app's own origin is supplied instead. Never retry: the state is single use.
const completeGithubSignIn = (origin: string, body: GithubCallback) =>
    apiFetch<Session>("/auth/github/callback", {
        method: "POST",
        json: body,
        headers: { Origin: origin },
        cache: "no-store",
        relayCookies: true,
    });

// The visitor's session, checked against the database. 401 `unauthenticated`
// when there is none, or it expired or was revoked.
const getSession = () =>
    apiFetch<Session>("/auth/session", { cache: "no-store" });

// Ends this browser's session; FastAPI clears the cookie. Safe to repeat.
const signOut = () =>
    apiFetch<{ logged_out: boolean }>("/auth/logout", {
        method: "POST",
        relayCookies: true,
    });

export { completeGithubSignIn, getSession, signOut, startGithubSignIn };
