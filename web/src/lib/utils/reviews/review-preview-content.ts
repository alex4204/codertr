// The landing page's review-room preview: a sample file, the lines the
// reviewer points at, a short conversation and a fake speaking level.

const previewCode = [
    "export const getSession = async (request: Request) => {",
    "    const id = readSessionCookie(request);",
    "    if (!id) return null;",
    "",
    "    const session = await sessions.find(id);",
    "    if (!session || session.expiresAt < Date.now()) return null;",
    "",
    "    return session.user;",
    "};",
];

// The lines the reviewer is pointing at, one-based like the real viewer.
const previewHighlight = { start: 5, end: 6 };

const previewTurns = [
    { role: "user", message: "Where does the session get checked?" },
    {
        role: "agent",
        message: "In getSession. Lines 5 and 6 reject expired sessions.",
    },
] as const;

// A gentle fake "speaking" level so the orb breathes like it does in a call.
const previewLevel = () => 0.12 + 0.08 * Math.sin(Date.now() / 700);

export { previewCode, previewHighlight, previewTurns, previewLevel };
