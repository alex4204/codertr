// FastAPI names its cookies after its cookie settings: `__Host-` (which
// requires Secure) in production, plain names on local plain HTTP. Next.js
// never reads the values; it only forwards, relays or deletes them.
const sessionCookieNames = ["__Host-session_id", "session_id"];

// The temporary cookie for one GitHub sign-in attempt (five minutes), set by
// the start call and needed by the callback.
const oauthCookieNames = ["__Host-github_oauth", "github_oauth"];

// Everything FastAPI is sent from the visitor's cookie jar, and nothing else.
const forwardedCookieNames = [...sessionCookieNames, ...oauthCookieNames];

export { forwardedCookieNames, oauthCookieNames, sessionCookieNames };
