import { cn } from "cn";
import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";

import { AppRouterProvider } from "@/components/providers/app-router-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";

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

const RootLayout = ({ children }: LayoutProps<"/">) => (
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
                <ThemeProvider>
                    {children}
                    <Toaster />
                </ThemeProvider>
            </AppRouterProvider>
        </body>
    </html>
);

export default RootLayout;

export { metadata };
