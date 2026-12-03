// `count` with `noun`, plural unless it is one: "1 review", "3 reviews".
const plural = (count: number, noun: string) =>
    `${count} ${noun}${count === 1 ? "" : "s"}`;

export { plural };
