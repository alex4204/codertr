"use client";

import * as React from "react";

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: "", dark: ".dark" } as const;

const INITIAL_DIMENSION = { width: 320, height: 200 } as const;

type TooltipNameType = number | string;

type ChartConfig = Record<
    string,
    {
        label?: React.ReactNode;
        icon?: React.ComponentType;
    } & (
        | {
              color?: string;
              theme?: never;
          }
        | {
              color?: never;
              theme: Record<keyof typeof THEMES, string>;
          }
    )
>;

type ChartContextProps = {
    config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

const useChart = () => {
    const context = React.useContext(ChartContext);
    if (!context) {
        throw new Error("useChart must be used within a <ChartContainer />");
    }
    return context;
};

const getPayloadConfigFromPayload = (
    config: ChartConfig,
    payload: unknown,
    key: string,
) => {
    if (typeof payload !== "object" || payload === null) {
        return undefined;
    }
    const payloadPayload =
        "payload" in payload &&
        typeof payload.payload === "object" &&
        payload.payload !== null
            ? payload.payload
            : undefined;
    let configLabelKey: string = key;
    if (
        key in payload &&
        typeof payload[key as keyof typeof payload] === "string"
    ) {
        configLabelKey = payload[key as keyof typeof payload] as string;
    } else if (
        payloadPayload &&
        key in payloadPayload &&
        typeof payloadPayload[key as keyof typeof payloadPayload] === "string"
    ) {
        configLabelKey = payloadPayload[
            key as keyof typeof payloadPayload
        ] as string;
    }
    return configLabelKey in config ? config[configLabelKey] : config[key];
};

export {
    THEMES,
    INITIAL_DIMENSION,
    type TooltipNameType,
    type ChartConfig,
    type ChartContextProps,
    ChartContext,
    useChart,
    getPayloadConfigFromPayload,
};
