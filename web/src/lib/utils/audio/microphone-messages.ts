import type { MicrophoneStatus } from "@/lib/types/audio";

// What the microphone check says in each state.
const microphoneMessages = {
    idle: "Test your microphone before you start. Nothing is recorded or sent.",
    requesting: "Allow microphone access in your browser…",
    listening: "Say something. The bar should move when you speak.",
    passed: "Your microphone works.",
    denied: "Microphone access is blocked. Allow it in your browser's site settings, then test again.",
    "no-device": "No microphone was found. Connect one and test again.",
    unsupported:
        "This browser can't access a microphone. Try a current browser.",
    error: "The microphone couldn't be opened. Check it isn't in use elsewhere.",
} satisfies Record<MicrophoneStatus, string>;

export { microphoneMessages };
