import { cn } from "cn";
import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { headers } from "next/headers";

import { AppRouterProvider } from "@/components/providers/app-router-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { nonceHeader } from "@/lib/utils/security/content-security-policy";

import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const geistMono = Geist_Mono({
    subsets: ["latin"],
    variable: "--font-geist-mono",
});

const metadata: Metadata = {
    title: {
        default: "CodeRTR",
        template: "%s | CodeRTR",
    },
    description:
        "Hands-free code review by voice for public GitHub repositories, branches and pull requests.",
};

// Reads the proxy's nonce for next-themes' inline script. Reading a header
// also renders every page per request, which the nonce needs.
const RootLayout = async ({ children }: LayoutProps<"/">) => (
    <html
        lang="en"
        suppressHydrationWarning
        className={cn(
            "h-full font-sans antialiased",
            inter.variable,
            geistMono.variable,
        )}
    >
        <body>
            <AppRouterProvider>
                <ThemeProvider
                    nonce={(await headers()).get(nonceHeader) ?? undefined}
                >
                    {children}
                    <Toaster />
                </ThemeProvider>
            </AppRouterProvider>
        </body>
    </html>
);

export default RootLayout;

export { metadata };
