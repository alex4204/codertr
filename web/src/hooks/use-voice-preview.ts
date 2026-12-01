import { useEffect, useRef, useState } from "react";

import type { Voice } from "@/lib/types/settings";

// Plays voice samples one at a time: starting one stops the last, and
// pressing the playing one stops it. `progress` is how far the playing
// sample has got, from 0 to 100, read every animation frame so a progress
// bar moves smoothly. A sample that fails to load is listed in `failed` so
// its play button can be hidden. Everything stops when the component using
// it unmounts (the Settings window closing).
const useVoicePreview = () => {
    const audio = useRef<HTMLAudioElement | null>(null);
    const frame = useRef(0);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [failed, setFailed] = useState<string[]>([]);

    const stop = () => {
        cancelAnimationFrame(frame.current);
        audio.current?.pause();
        audio.current = null;
        setPlayingId(null);
        setProgress(0);
    };

    useEffect(
        () => () => {
            cancelAnimationFrame(frame.current);
            audio.current?.pause();
        },
        [],
    );

    const toggle = ({ id, preview_url: url }: Voice) => {
        const wasPlaying = playingId === id;
        stop();
        if (wasPlaying || !url) return;
        const sample = new Audio(url);
        audio.current = sample;
        const follow = () => {
            if (audio.current !== sample) return;
            if (sample.duration > 0)
                setProgress((sample.currentTime / sample.duration) * 100);
            frame.current = requestAnimationFrame(follow);
        };
        sample.onplaying = () => {
            cancelAnimationFrame(frame.current);
            frame.current = requestAnimationFrame(follow);
        };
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

    return { playingId, progress, failed, toggle };
};

export { useVoicePreview };
