// The colour inside: big circles filled with a radial gradient that fades to
// transparent, so where they overlap they melt into one blended mesh without
// any SVG filter (filters are far too slow to re-run every frame). Pale and
// neutral on purpose (white, blush, lavender, sky) and fixed rather than theme
// tokens.
const orbColours = [
    { color: "#f9a8d4", orbit: 15, speed: 0.7, phase: 0, radius: 34 },
    { color: "#a78bfa", orbit: 17, speed: -0.55, phase: 1.9, radius: 36 },
    { color: "#93c5fd", orbit: 14, speed: 0.85, phase: 3.6, radius: 35 },
    { color: "#c7d2fe", orbit: 11, speed: -0.95, phase: 5, radius: 32 },
];

export { orbColours };
