import { useEffect, useRef, useState } from "react";

import type { Voice } from "@/lib/types/settings";
import { loadVoiceSample } from "@/lib/utils/settings/voice-sample";

// Plays voice samples one at a time through the Web Audio API: starting one
// stops the last, and pressing the playing one stops it. Each sample is
// decoded in full (and kept), so its length is exact, and `progress` (0 to
// 100) is read from the audio clock every animation frame, so a progress bar
// keeps pace with the sound. A sample that can't be loaded is listed in
// `failed` so its play button can be hidden. Everything stops when the
// component using it unmounts (the Settings window closing).
const useVoicePreview = () => {
    const context = useRef<AudioContext | null>(null);
    const samples = useRef(new Map<string, AudioBuffer>());
    const source = useRef<AudioBufferSourceNode | null>(null);
    const request = useRef(0);
    const frame = useRef(0);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [failed, setFailed] = useState<string[]>([]);

    const stop = () => {
        request.current += 1;
        cancelAnimationFrame(frame.current);
        if (source.current) {
            source.current.onended = null;
            source.current.stop();
        }
        source.current = null;
        setPlayingId(null);
        setProgress(0);
    };

    useEffect(
        () => () => {
            cancelAnimationFrame(frame.current);
            source.current?.stop();
            void context.current?.close();
        },
        [],
    );

    const toggle = async ({ id, preview_url: url }: Voice) => {
        const wasPlaying = playingId === id;
        stop();
        if (wasPlaying || !url) return;
        const current = request.current;
        setPlayingId(id);

        context.current ??= new AudioContext();
        const audio = context.current;
        await audio.resume();
        const sample =
            samples.current.get(id) ??
            (await loadVoiceSample(audio, id).catch(() => null));
        if (request.current !== current) return;
        if (!sample) {
            stop();
            setFailed((ids) => [...ids, id]);
            return;
        }
        samples.current.set(id, sample);

        const node = audio.createBufferSource();
        node.buffer = sample;
        node.connect(audio.destination);
        node.onended = stop;
        source.current = node;
        const startedAt = audio.currentTime;
        node.start();
        const follow = () => {
            if (request.current !== current) return;
            setProgress(
                Math.min(
                    100,
                    ((audio.currentTime - startedAt) / sample.duration) * 100,
                ),
            );
            frame.current = requestAnimationFrame(follow);
        };
        frame.current = requestAnimationFrame(follow);
    };

    return { playingId, progress, failed, toggle };
};

export { useVoicePreview };
