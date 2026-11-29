"use client";

import { ChevronLeftIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";
import * as React from "react";

import { Button } from "@/components/ui/button/button";
import { useCarousel } from "@/components/ui/carousel/carousel-shared";

const CarouselPrevious = ({
    className,
    variant = "outline",
    size = "icon-sm",
    ...props
}: React.ComponentProps<typeof Button>) => {
    const { orientation, scrollPrev, canScrollPrev } = useCarousel();
    return (
        <Button
            data-slot="carousel-previous"
            variant={variant}
            size={size}
            className={cn(
                "absolute touch-manipulation rounded-full",
                orientation === "horizontal"
                    ? "inset-y-0 -left-12 my-auto"
                    : "-top-12 left-1/2 -translate-x-1/2 rotate-90",
                className,
            )}
            isDisabled={!canScrollPrev}
            onPress={scrollPrev}
            {...props}
        >
            <ChevronLeftIcon />
            <span className="sr-only">Previous slide</span>
        </Button>
    );
};

export { CarouselPrevious };
