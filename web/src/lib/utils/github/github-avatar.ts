// A GitHub user's profile picture at `size` pixels, and the initials shown
// while it loads or if it can't.
const githubAvatarUrl = (login: string, size: number) =>
    `https://github.com/${encodeURIComponent(login)}.png?size=${size}`;

const loginInitials = (login: string) => login.slice(0, 2).toUpperCase();

export { githubAvatarUrl, loginInitials };
