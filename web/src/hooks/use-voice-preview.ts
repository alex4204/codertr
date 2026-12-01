import { useEffect, useRef, useState } from "react";

import type { Voice } from "@/lib/types/settings";

// Plays voice samples one at a time: starting one stops the last, and
// pressing the playing one stops it. `progress` is how far the playing
// sample has got, from 0 to 100. A sample that fails to load is listed in
// `failed` so its play button can be hidden. Everything stops when the
// component using it unmounts (the Settings window closing).
const useVoicePreview = () => {
    const audio = useRef<HTMLAudioElement | null>(null);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [failed, setFailed] = useState<string[]>([]);

    const stop = () => {
        audio.current?.pause();
        audio.current = null;
        setPlayingId(null);
        setProgress(0);
    };

    useEffect(() => () => audio.current?.pause(), []);

    const toggle = ({ id, preview_url: url }: Voice) => {
        const wasPlaying = playingId === id;
        stop();
        if (wasPlaying || !url) return;
        const sample = new Audio(url);
        audio.current = sample;
        sample.ontimeupdate = () => {
            if (audio.current === sample && sample.duration > 0)
                setProgress((sample.currentTime / sample.duration) * 100);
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
