import "server-only";

// This app's own origin. The GitHub callback sends it to FastAPI as the Origin
// (GitHub's redirect carries none), and the review Route Handler only accepts
// writes from it. It must be one of FastAPI's CORS_ORIGINS.
const appOrigin = process.env.APP_ORIGIN || "http://localhost:3000";

export { appOrigin };
