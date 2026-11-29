"use client";

import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";
import { useCarousel } from "@/components/ui/carousel/carousel-shared";

const CarouselNext = ({
    className,
    variant = "outline",
    size = "icon-sm",
    ...props
}: React.ComponentProps<typeof Button>) => {
    const { orientation, scrollNext, canScrollNext } = useCarousel();
    return (
        <Button
            data-slot="carousel-next"
            variant={variant}
            size={size}
            className={cn(
                "absolute touch-manipulation rounded-full",
                orientation === "horizontal"
                    ? "inset-y-0 -right-12 my-auto"
                    : "-bottom-12 left-1/2 -translate-x-1/2 rotate-90",
                className,
            )}
            isDisabled={!canScrollNext}
            onPress={scrollNext}
            {...props}
        >
            <ChevronRightIcon />
            <span className="sr-only">Next slide</span>
        </Button>
    );
};

export { CarouselNext };
