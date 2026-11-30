// Resolves after `milliseconds`.
const wait = (milliseconds: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export { wait };
