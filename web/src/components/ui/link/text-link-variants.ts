import { cva } from "class-variance-authority";

// Links inside text, unlike LinkButton, which looks like a button. underline:
// always underlined, for links in sentences. subtle: underlined on hover, for
// a title or a row that is itself the link. muted: a quiet navigation link.
// plain: no link styling, for a logo or a block that is the link.
const textLinkVariants = cva(
    "cursor-pointer rounded-sm underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring",
    {
        variants: {
            variant: {
                underline: "underline hover:text-primary",
                subtle: "hover:underline",
                muted: "text-muted-foreground hover:text-foreground",
                plain: "",
            },
        },
        defaultVariants: { variant: "underline" },
    },
);

export { textLinkVariants };
