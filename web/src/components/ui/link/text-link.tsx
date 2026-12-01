"use client";

import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import {
    composeRenderProps,
    Link as LinkPrimitive,
    type LinkProps as LinkPrimitiveProps,
} from "react-aria-components";

import { textLinkVariants } from "@/components/ui/link/text-link-variants";

// A link in text (LinkButton is for links that look like buttons). `external`
// opens it in a new tab, marked with an arrow icon (unless `externalIcon` is
// false) and, for screen readers, "(opens in a new tab)".
const TextLink = ({
    className,
    variant,
    external = false,
    externalIcon = true,
    children,
    ...props
}: Omit<LinkPrimitiveProps, "className"> &
    VariantProps<typeof textLinkVariants> & {
        className?: string;
        external?: boolean;
        externalIcon?: boolean;
    }) => (
    <LinkPrimitive
        data-slot="text-link"
        className={cn(textLinkVariants({ variant, className }))}
        {...(external && { target: "_blank", rel: "noreferrer" })}
        {...props}
    >
        {composeRenderProps(children, (children) => (
            <>
                {children}
                {external && externalIcon && (
                    <ArrowTopRightOnSquareIcon
                        aria-hidden="true"
                        className="ms-[0.3em] inline size-[0.65em] align-middle text-muted-foreground"
                    />
                )}
                {external && (
                    <span className="sr-only">(opens in a new tab)</span>
                )}
            </>
        ))}
    </LinkPrimitive>
);

export { TextLink };
