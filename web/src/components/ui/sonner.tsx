"use client";

import {
    CheckCircleIcon as CircleCheckIcon,
    InformationCircleIcon as InfoIcon,
    ExclamationTriangleIcon as TriangleAlertIcon,
    XCircleIcon as OctagonXIcon,
    ArrowPathIcon as Loader2Icon,
} from "@heroicons/react/24/outline";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
    const { theme = "system" } = useTheme();
    return (
        <Sonner
            theme={theme as ToasterProps["theme"]}
            className="toaster group"
            richColors
            icons={{
                success: <CircleCheckIcon className="size-4" />,
                info: <InfoIcon className="size-4" />,
                warning: <TriangleAlertIcon className="size-4" />,
                error: <OctagonXIcon className="size-4" />,
                loading: <Loader2Icon className="size-4 animate-spin" />,
            }}
            style={
                {
                    "--normal-bg": "var(--popover)",
                    "--normal-text": "var(--popover-foreground)",
                    "--normal-border": "var(--border)",
                    "--border-radius": "var(--radius)",
                    // Each variant (toast.success, .error, .warning, .info)
                    // tints the popover with its theme status colour.
                    "--success-bg":
                        "color-mix(in oklch, var(--success) 10%, var(--popover))",
                    "--success-border":
                        "color-mix(in oklch, var(--success) 35%, var(--popover))",
                    "--success-text": "var(--success)",
                    "--error-bg":
                        "color-mix(in oklch, var(--destructive) 10%, var(--popover))",
                    "--error-border":
                        "color-mix(in oklch, var(--destructive) 35%, var(--popover))",
                    "--error-text": "var(--destructive)",
                    "--warning-bg":
                        "color-mix(in oklch, var(--warning) 10%, var(--popover))",
                    "--warning-border":
                        "color-mix(in oklch, var(--warning) 35%, var(--popover))",
                    "--warning-text": "var(--warning)",
                    "--info-bg":
                        "color-mix(in oklch, var(--info) 10%, var(--popover))",
                    "--info-border":
                        "color-mix(in oklch, var(--info) 35%, var(--popover))",
                    "--info-text": "var(--info)",
                } as React.CSSProperties
            }
            toastOptions={{
                classNames: {
                    toast: "cn-toast",
                },
            }}
            {...props}
        />
    );
};

export { Toaster };
