import type { MicrophoneStatus } from "@/lib/types/audio";

// The microphone check's audio, local only: it never starts a call.

// Loudness of the latest samples, 0–100. Time-domain samples are centred on
// 128; their root mean square gives a steady level.
const loudness = (analyser: AnalyserNode, samples: Uint8Array<ArrayBuffer>) => {
    analyser.getByteTimeDomainData(samples);
    const meanSquare =
        samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) /
        samples.length;
    return Math.min(100, Math.round(Math.sqrt(meanSquare) * 300));
};

// Opens the microphone and reports its level every frame through `onLevel`.
// `onLost` runs if the device goes away. close() releases everything.
const openMicrophoneTest = async ({
    onLevel,
    onLost,
}: {
    onLevel: (level: number) => void;
    onLost: () => void;
}) => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const releaseStream = () =>
        stream.getTracks().forEach((track) => track.stop());
    // If analysis can't be set up, the microphone is still released.
    const { context, analyser } = (() => {
        try {
            const context = new AudioContext();
            const analyser = context.createAnalyser();
            context.createMediaStreamSource(stream).connect(analyser);
            return { context, analyser };
        } catch (error) {
            releaseStream();
            throw error;
        }
    })();
    const samples = new Uint8Array(analyser.fftSize);
    // The next frame's handle, replaced every frame, so close can cancel it.
    let frame = 0;
    const measure = () => {
        onLevel(loudness(analyser, samples));
        frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    stream.getAudioTracks()[0]?.addEventListener("ended", onLost);

    return {
        close: () => {
            cancelAnimationFrame(frame);
            releaseStream();
            void context.close();
        },
    };
};

// What a failure to open the microphone means for the check.
const microphoneFailure = (error: unknown): MicrophoneStatus => {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") return "denied";
    if (name === "NotFoundError" || name === "OverconstrainedError")
        return "no-device";
    return "error";
};

type MicrophoneTest = Awaited<ReturnType<typeof openMicrophoneTest>>;

export { openMicrophoneTest, microphoneFailure, type MicrophoneTest };
