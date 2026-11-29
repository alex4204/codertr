// Formats whole seconds as m:ss for the review call timer.
const formatClock = (totalSeconds: number): string =>
    `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;

export { formatClock };
