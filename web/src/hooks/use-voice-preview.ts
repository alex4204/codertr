import { Howl } from "howler";
import { useEffect, useRef, useState } from "react";

import type { Voice } from "@/lib/types/settings";
import { voiceSampleUrl } from "@/lib/utils/settings/voice-sample";

// Plays voice samples one at a time with Howler: starting one stops the
// last, and pressing the playing one stops it. Howler decodes each clip in
// full, so its duration is exact and `progress` (0 to 100, read every frame)
// keeps pace with the sound. A sample that can't load or play is listed in
// `failed` so its play button can be hidden. Everything is released when the
// component using it unmounts (the Settings window closing).
const useVoicePreview = () => {
    const sounds = useRef(new Map<string, Howl>());
    const frame = useRef(0);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [failed, setFailed] = useState<string[]>([]);

    const stop = () => {
        cancelAnimationFrame(frame.current);
        sounds.current.forEach((sound) => sound.stop());
        setPlayingId(null);
        setProgress(0);
    };

    useEffect(() => {
        const loaded = sounds.current;
        return () => {
            cancelAnimationFrame(frame.current);
            loaded.forEach((sound) => sound.unload());
        };
    }, []);

    // Each voice's Howl, made once, with its progress, end and failures.
    const soundFor = (id: string) => {
        const existing = sounds.current.get(id);
        if (existing) return existing;
        const sound = new Howl({ src: [voiceSampleUrl(id)], format: ["mp3"] });
        const follow = () => {
            setProgress((sound.seek() / sound.duration()) * 100);
            frame.current = requestAnimationFrame(follow);
        };
        const fail = () => {
            stop();
            setFailed((ids) => [...ids, id]);
        };
        sound.on("play", follow);
        sound.on("end", stop);
        sound.on("loaderror", fail);
        sound.on("playerror", fail);
        sounds.current.set(id, sound);
        return sound;
    };

    const toggle = ({ id, preview_url: url }: Voice) => {
        const wasPlaying = playingId === id;
        stop();
        if (wasPlaying || !url) return;
        setPlayingId(id);
        soundFor(id).play();
    };

    return { playingId, progress, failed, toggle };
};

export { useVoicePreview };
