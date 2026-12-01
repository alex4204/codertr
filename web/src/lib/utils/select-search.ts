// How long a searchable dropdown waits after the last keystroke before
// asking the server, so a search isn't sent for every letter.
const selectSearchDelayMs = 300;

// What a searchable dropdown says under its list while it uses the server.
const selectSearchMessages = {
    searching: "Searching…",
    more: "Showing the 100 best matches. Try a more specific search.",
};

export { selectSearchDelayMs, selectSearchMessages };
