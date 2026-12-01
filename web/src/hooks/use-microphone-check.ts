import { useCallback, useEffect, useRef, useState } from "react";

import type { MicrophoneStatus } from "@/lib/types/audio";
import {
    microphoneFailure,
    openMicrophoneTest,
    type MicrophoneTest,
} from "@/lib/utils/audio/microphone-test";

// The local microphone check's state: whether it is listening, its level,
// and why it couldn't start. A newer start or a stop makes an earlier, still
// opening test close itself; everything is released on unmount.
const useMicrophoneCheck = () => {
    const [status, setStatus] = useState<MicrophoneStatus>("idle");
    const [level, setLevel] = useState(0);
    const test = useRef<MicrophoneTest | null>(null);
    const attempt = useRef(0);

    const release = useCallback(() => {
        attempt.current += 1;
        test.current?.close();
        test.current = null;
        setLevel(0);
    }, []);

    const stop = useCallback(() => {
        release();
        setStatus((current) => (current === "listening" ? "passed" : current));
    }, [release]);

    const start = useCallback(async () => {
        if (!navigator.mediaDevices?.getUserMedia)
            return setStatus("unsupported");
        release();
        const current = attempt.current;
        setStatus("requesting");
        const opened = await openMicrophoneTest({
            onLevel: setLevel,
            onLost: () => {
                release();
                setStatus("no-device");
            },
        }).catch(microphoneFailure);
        if (typeof opened === "string") {
            if (current === attempt.current) setStatus(opened);
            return;
        }
        if (current !== attempt.current) return opened.close();
        test.current = opened;
        setStatus("listening");
    }, [release]);

    useEffect(() => release, [release]);

    return { status, level, start, stop };
};

export { useMicrophoneCheck };
