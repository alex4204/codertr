"use client";

import { cn } from "cn";
import {
    motion,
    useAnimationFrame,
    useMotionValue,
    useReducedMotion,
    useSpring,
    useTransform,
} from "framer-motion";
import { useId, useRef } from "react";

import { Card } from "@/components/ui/card/card";

// The colour inside: big circles filled with a radial gradient that fades to
// transparent, so where they overlap they melt into one blended mesh without
// any SVG filter (filters are far too slow to re-run every frame). Pale and
// neutral on purpose (white, blush, lavender, sky) and fixed rather than theme
// tokens.
const colours = [
    { color: "#f9a8d4", orbit: 15, speed: 0.7, phase: 0, radius: 34 },
    { color: "#a78bfa", orbit: 17, speed: -0.55, phase: 1.9, radius: 36 },
    { color: "#93c5fd", orbit: 14, speed: 0.85, phase: 3.6, radius: 35 },
    { color: "#c7d2fe", orbit: 11, speed: -0.95, phase: 5, radius: 32 },
];

// The reviewer's voice tile: one crisp round blob, like the Siri orb but
// fainter and fully blended. framer-motion drives it every frame without
// React re-renders. It idles with a slow drift and a slight squish and, while
// the reviewer speaks, it reacts straight away to the real output volume:
// the colour swirls faster and spreads, the orb swells and the glow brightens.
// getLevel returns 0 to 1.
const VoiceOrb = ({
    name,
    speaking,
    live,
    getLevel,
    className,
    orbClassName = "size-52 sm:size-72",
}: {
    name: string;
    speaking: boolean;
    live: boolean;
    getLevel: () => number;
    className?: string;
    orbClassName?: string;
}) => {
    const reduceMotion = useReducedMotion();
    const ids = useId().replaceAll(":", "");
    const phase = useRef(0);
    const circles = useRef<(SVGCircleElement | null)[]>([]);

    // A stiff spring keeps the orb tight to the voice.
    const target = useMotionValue(0);
    const energy = useSpring(target, { stiffness: 650, damping: 30 });
    const scaleX = useMotionValue(1);
    const scaleY = useMotionValue(1);
    const halo = useTransform(energy, [0, 1], [0.5, 1]);

    useAnimationFrame((_, delta) => {
        // Some connections report no volume; keep a gentle baseline while speaking.
        target.set(speaking ? Math.max(0.3, Math.min(1, getLevel() * 4.5)) : 0);
        if (reduceMotion) return;

        const level = energy.get();
        phase.current += (delta / 1000) * (0.4 + level * 4.5);
        // The orb swells with the voice, plus a small, slow squish so the round
        // shape feels like liquid.
        const swell = 1 + level * 0.2;
        const squish = (0.015 + level * 0.03) * Math.sin(phase.current * 1.3);
        scaleX.set(swell * (1 + squish));
        scaleY.set(swell * (1 - squish));
        colours.forEach((colour, index) => {
            const circle = circles.current[index];
            if (!circle) return;
            const angle = phase.current * colour.speed + colour.phase;
            const orbit = colour.orbit * (1 + level * 0.6);
            circle.setAttribute("cx", String(50 + orbit * Math.cos(angle)));
            circle.setAttribute(
                "cy",
                String(50 + orbit * Math.sin(angle * 1.2)),
            );
        });
    });

    return (
        <Card
            className={cn(
                "relative aspect-video items-center justify-center overflow-hidden bg-muted py-0",
                className,
            )}
        >
            <motion.svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                className={cn("overflow-visible", orbClassName)}
                style={{ scaleX, scaleY }}
                animate={{ opacity: live ? 1 : 0.5 }}
                transition={{ duration: 0.6 }}
            >
                <defs>
                    <radialGradient
                        id={`${ids}-base`}
                        cx="50%"
                        cy="38%"
                        r="70%"
                    >
                        <stop offset="0" stopColor="#f5f3ff" />
                        <stop offset="1" stopColor="#e0e7ff" />
                    </radialGradient>
                    <radialGradient id={`${ids}-halo`}>
                        <stop
                            offset="0.82"
                            stopColor="#a5b4fc"
                            stopOpacity="1"
                        />
                        <stop offset="1" stopColor="#a5b4fc" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id={`${ids}-shine`}>
                        <stop
                            offset="0"
                            stopColor="#ffffff"
                            stopOpacity="0.35"
                        />
                        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>
                    {colours.map((colour) => (
                        <radialGradient
                            key={colour.color}
                            id={`${ids}-${colour.color}`}
                        >
                            <stop
                                offset="0"
                                stopColor={colour.color}
                                stopOpacity="0.95"
                            />
                            <stop
                                offset="1"
                                stopColor={colour.color}
                                stopOpacity="0"
                            />
                        </radialGradient>
                    ))}
                    <clipPath id={`${ids}-clip`}>
                        <circle cx="50" cy="50" r="38" />
                    </clipPath>
                </defs>

                {/* Soft glow around the orb; brighter while speaking. */}
                <motion.circle
                    cx="50"
                    cy="50"
                    r="46"
                    fill={`url(#${ids}-halo)`}
                    style={{ opacity: halo }}
                />

                <g clipPath={`url(#${ids}-clip)`}>
                    <circle cx="50" cy="50" r="38" fill={`url(#${ids}-base)`} />
                    {colours.map((colour, index) => (
                        <circle
                            key={colour.color}
                            ref={(node) => {
                                circles.current[index] = node;
                            }}
                            cx="50"
                            cy="50"
                            r={colour.radius}
                            fill={`url(#${ids}-${colour.color})`}
                        />
                    ))}
                    {/* Static glossy highlight. */}
                    <circle
                        cx="41"
                        cy="35"
                        r="15"
                        fill={`url(#${ids}-shine)`}
                    />
                </g>
            </motion.svg>
            <span className="absolute bottom-3 left-3 rounded-md bg-background/80 px-2 py-1 text-xs font-medium">
                {name}
            </span>
        </Card>
    );
};

export { VoiceOrb };
