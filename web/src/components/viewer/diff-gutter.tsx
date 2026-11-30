// A diff row's line number column, blank where the row has no line on that
// side.
const DiffGutter = ({ line }: { line?: number }) => (
    <span className="inline-block w-10 pe-3 text-end text-muted-foreground select-none">
        {line}
    </span>
);

export { DiffGutter };
