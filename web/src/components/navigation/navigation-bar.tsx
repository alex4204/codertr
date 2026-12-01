"use client";

import { Bars3Icon } from "@heroicons/react/24/outline";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { AccountButton } from "@/components/auth/account-button";
import { BrandLink } from "@/components/navigation/brand-link";
import { ThemeToggle } from "@/components/navigation/theme-toggle";
import { Button } from "@/components/ui/button/button";
import { LinkButton } from "@/components/ui/button/link-button";
import { Separator } from "@/components/ui/separator";
import { Sheet } from "@/components/ui/sheet/sheet";
import { SheetHeader } from "@/components/ui/sheet/sheet-header";
import { SheetTitle } from "@/components/ui/sheet/sheet-title";
import { SheetTrigger } from "@/components/ui/sheet/sheet-trigger";

// githubLogin is the signed-in user's, read on the server by the site layout. Signed-out
// visitors only see Sign in: the other pages need an account anyway. The
// reviews link is the way back from a review's pages, so it is hidden on
// /reviews itself, and the mobile menu (which only holds that link) with it.
const NavigationBar = ({ githubLogin }: { githubLogin?: string }) => {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);
    const showReviews = Boolean(githubLogin) && pathname !== "/reviews";
    const reviewsLink = (
        <LinkButton
            href="/reviews"
            variant="ghost"
            onPress={() => setIsOpen(false)}
        >
            Reviews
        </LinkButton>
    );
    return (
        <header>
            <div className="mx-auto flex min-h-20 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <BrandLink />
                <div className="flex items-center gap-3">
                    {showReviews && (
                        <nav
                            aria-label="Main navigation"
                            className="hidden md:flex"
                        >
                            {reviewsLink}
                        </nav>
                    )}
                    <AccountButton githubLogin={githubLogin} />
                    <ThemeToggle />
                    <div className={showReviews ? "md:hidden" : "hidden"}>
                        <SheetTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
                            <Button
                                variant="outline"
                                size="icon"
                                aria-label="Open navigation"
                            >
                                <Bars3Icon />
                            </Button>
                            <Sheet side="right">
                                <SheetHeader>
                                    <SheetTitle>CodeRTR</SheetTitle>
                                </SheetHeader>
                                <nav
                                    aria-label="Main navigation"
                                    className="flex flex-col px-4"
                                >
                                    {reviewsLink}
                                </nav>
                            </Sheet>
                        </SheetTrigger>
                    </div>
                </div>
            </div>
            <Separator />
        </header>
    );
};

export { NavigationBar };
