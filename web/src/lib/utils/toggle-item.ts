// `list` with `item` removed if it is there, added if it isn't.
const toggleItem = <T>(list: T[], item: T) =>
    list.includes(item)
        ? list.filter((existing) => existing !== item)
        : [...list, item];

export { toggleItem };
