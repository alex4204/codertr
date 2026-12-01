import { useEffect, useRef, useState } from "react";

import type { Voice } from "@/lib/types/settings";

// Plays voice samples one at a time: starting one stops the last, and
// pressing the playing one stops it. A sample that fails to load is listed
// in `failed` so its play button can be hidden. Everything stops when the
// component using it unmounts (the Settings window closing).
const useVoicePreview = () => {
    const audio = useRef<HTMLAudioElement | null>(null);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [failed, setFailed] = useState<string[]>([]);

    const stop = () => {
        audio.current?.pause();
        audio.current = null;
        setPlayingId(null);
    };

    useEffect(() => () => audio.current?.pause(), []);

    const toggle = ({ id, preview_url: url }: Voice) => {
        const wasPlaying = playingId === id;
        stop();
        if (wasPlaying || !url) return;
        const sample = new Audio(url);
        audio.current = sample;
        sample.onended = () => {
            if (audio.current === sample) stop();
        };
        sample.onerror = () => {
            if (audio.current === sample) stop();
            setFailed((ids) => [...ids, id]);
        };
        setPlayingId(id);
        sample.play().catch(() => {
            if (audio.current === sample) stop();
        });
    };

    return { playingId, failed, toggle };
};

export { useVoicePreview };
