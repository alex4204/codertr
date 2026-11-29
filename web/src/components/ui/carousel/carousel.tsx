"use client";

import { cn } from "cn";
import useEmblaCarousel from "embla-carousel-react";
import * as React from "react";

import {
    type CarouselProps,
    CarouselContext,
} from "@/components/ui/carousel/carousel-shared";

const Carousel = ({
    orientation = "horizontal",
    opts,
    setApi,
    plugins,
    className,
    children,
    ...props
}: React.ComponentProps<"div"> & CarouselProps) => {
    const [carouselRef, api] = useEmblaCarousel(
        {
            ...opts,
            axis: orientation === "horizontal" ? "x" : "y",
        },
        plugins,
    );
    const subscribe = React.useCallback(
        (listener: () => void) => {
            api?.on("reInit", listener);
            api?.on("select", listener);
            return () => {
                api?.off("reInit", listener);
                api?.off("select", listener);
            };
        },
        [api],
    );
    const canScrollPrev = React.useSyncExternalStore(
        subscribe,
        () => api?.canScrollPrev() ?? false,
        () => false,
    );
    const canScrollNext = React.useSyncExternalStore(
        subscribe,
        () => api?.canScrollNext() ?? false,
        () => false,
    );
    const scrollPrev = React.useCallback(() => {
        api?.scrollPrev();
    }, [api]);
    const scrollNext = React.useCallback(() => {
        api?.scrollNext();
    }, [api]);
    const handleKeyDown = React.useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                scrollPrev();
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                scrollNext();
            }
        },
        [scrollPrev, scrollNext],
    );
    React.useEffect(() => {
        if (!api || !setApi) return;
        setApi(api);
    }, [api, setApi]);
    return (
        <CarouselContext.Provider
            value={{
                carouselRef,
                api: api,
                opts,
                orientation:
                    orientation ||
                    (opts?.axis === "y" ? "vertical" : "horizontal"),
                scrollPrev,
                scrollNext,
                canScrollPrev,
                canScrollNext,
            }}
        >
            <div
                onKeyDownCapture={handleKeyDown}
                className={cn("relative", className)}
                role="region"
                aria-roledescription="carousel"
                data-slot="carousel"
                {...props}
            >
                {children}
            </div>
        </CarouselContext.Provider>
    );
};

export { Carousel };
