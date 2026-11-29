"use client";

import * as React from "react";
import { I18nProvider, useLocale } from "react-aria-components";

import { useDirection } from "@/components/ui/direction/direction-shared";

const DirectionProvider = (
    props: React.ComponentProps<typeof I18nProvider> & {
        direction?: "ltr" | "rtl";
    },
) => {
    // For compatibility with Radix / Base UI, if only a `direction` is provided and not a `locale`,
    // create a locale string that forces the direction by setting the script to arabic or latin.
    const { locale: currentLocale } = useLocale();
    let locale = props.locale;
    if (!locale && props.direction) {
        locale = new Intl.Locale(currentLocale, {
            script: props.direction === "rtl" ? "Arab" : "Latn",
        }).toString();
    }
    return <I18nProvider {...props} locale={locale} />;
};

export { DirectionProvider, I18nProvider, useDirection, useLocale };
