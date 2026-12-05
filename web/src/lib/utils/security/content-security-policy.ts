// The Content-Security-Policy for every page. Pages show untrusted repository
// code, pull request titles and transcripts, so if escaping ever failed this
// limits what injected script could run, load or contact.
//
// - Scripts need this request's nonce. Next.js reads it from the policy and
//   adds it to its own scripts; 'strict-dynamic' lets those load the rest of
//   the app, and wavtools' audio worklets. React's development build needs
//   eval.
// - Inline styles stay allowed: components set `style` attributes, which a
//   nonce can't cover.
// - GitHub avatars come from github.com, which redirects to
//   avatars.githubusercontent.com; the policy checks each hop.
// - Voice previews come through this app's own route; Howler plays a tiny
//   data: sound to unlock audio on mobile.
// - The call's WebSocket goes to ElevenLabs (`realtime.websocket_url`).
const contentSecurityPolicy = (nonce: string, development: boolean) =>
    [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https://github.com https://avatars.githubusercontent.com",
        "media-src 'self' data:",
        "connect-src 'self' wss://api.elevenlabs.io",
        "font-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ].join("; ");

// A fresh, unguessable nonce for one request.
const newNonce = () => btoa(crypto.randomUUID());

// The request header that carries the nonce to the root layout, which passes
// it to the inline scripts it renders itself.
const nonceHeader = "x-nonce";

export { contentSecurityPolicy, newNonce, nonceHeader };
