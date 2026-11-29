import { useCallback, useEffect, useRef, useState } from "react";

type MicrophoneStatus =
    | "idle"
    | "requesting"
    | "listening"
    | "passed"
    | "denied"
    | "no-device"
    | "unsupported"
    | "error";

type Resources = {
    stream: MediaStream;
    context: AudioContext;
    frame: { id: number };
};

// Local-only microphone test: it never starts a cloud call. It reads the
// input level so the user can see their mic works, and always releases the
// tracks when stopped, when the device disappears, and when the page unmounts.
const useMicrophoneCheck = () => {
    const [status, setStatus] = useState<MicrophoneStatus>("idle");
    const [level, setLevel] = useState(0);
    const resources = useRef<Resources | null>(null);
    const requestId = useRef(0);

    const release = useCallback(() => {
        requestId.current += 1;
        const current = resources.current;
        if (!current) return;
        resources.current = null;
        cancelAnimationFrame(current.frame.id);
        current.stream.getTracks().forEach((track) => track.stop());
        void current.context.close();
        setLevel(0);
    }, []);

    const stop = useCallback(() => {
        release();
        setStatus((current) => (current === "listening" ? "passed" : current));
    }, [release]);

    const start = useCallback(async () => {
        if (!navigator.mediaDevices?.getUserMedia) {
            setStatus("unsupported");
            return;
        }
        release();
        const currentRequest = requestId.current;
        setStatus("requesting");

        const stream = await navigator.mediaDevices
            .getUserMedia({ audio: true })
            .catch((error: unknown) => error);
        if (currentRequest !== requestId.current) {
            if (stream instanceof MediaStream)
                stream.getTracks().forEach((track) => track.stop());
            return;
        }
        if (!(stream instanceof MediaStream)) {
            const name = stream instanceof DOMException ? stream.name : "";
            setStatus(
                name === "NotAllowedError" || name === "SecurityError"
                    ? "denied"
                    : name === "NotFoundError" ||
                        name === "OverconstrainedError"
                      ? "no-device"
                      : "error",
            );
            return;
        }

        try {
            const context = new AudioContext();
            const frame = { id: 0 };
            resources.current = { stream, context, frame };
            const analyser = context.createAnalyser();
            context.createMediaStreamSource(stream).connect(analyser);
            const samples = new Uint8Array(analyser.fftSize);

            const measure = () => {
                analyser.getByteTimeDomainData(samples);
                // Samples are centred on 128; root-mean-square gives a steady loudness.
                const meanSquare =
                    samples.reduce(
                        (sum, value) => sum + ((value - 128) / 128) ** 2,
                        0,
                    ) / samples.length;
                setLevel(
                    Math.min(100, Math.round(Math.sqrt(meanSquare) * 300)),
                );
                frame.id = requestAnimationFrame(measure);
            };
            frame.id = requestAnimationFrame(measure);

            stream.getAudioTracks()[0]?.addEventListener("ended", () => {
                release();
                setStatus("no-device");
            });
            setStatus("listening");
        } catch {
            stream.getTracks().forEach((track) => track.stop());
            release();
            setStatus("error");
        }
    }, [release]);

    useEffect(() => release, [release]);

    return { status, level, start, stop };
};

export { useMicrophoneCheck, type MicrophoneStatus };
