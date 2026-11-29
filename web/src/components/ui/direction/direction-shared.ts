"use client";

import { useLocale } from "react-aria-components";

const useDirection = () => {
    const { direction } = useLocale();
    return direction;
};

export { useDirection };
