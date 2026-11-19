import {LIVELIEST} from './antics.js';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** What she can busy herself with when left alone, each a looped animation a pack may lack. */
export const PASTIMES: readonly string[] = ['lecture', 'tricot', 'jonglage', 'grignotage'];
/** What she does instead while a player on this desktop plays music, when the pack drew it. */
export const DANCE = 'danse';
/** How often a dance checks the music still plays: the watcher only tells about tracks and long sessions. */
export const DANCE_CHECK_MS = 5 * SECOND;
/** Average wait between two pastimes at each notch of the liveliness setting; 0 is never. */
const PASTIME_EVERY: readonly number[] = [0, 40 * MINUTE, 20 * MINUTE, 12 * MINUTE, 6 * MINUTE];
/** Each wait is picked around the average, like her outings: never like clockwork. */
const INTERVAL_SPREAD: [number, number] = [2 / 3, 4 / 3];
/** Long enough to be seen at it, short enough not to look stuck. */
export const PASTIME_DURATION: [number, number] = [20 * SECOND, 45 * SECOND];

/** The average wait between two pastimes at that notch, 0 when she never takes one up. */
export function pastimeIntervalMs(liveliness: number): number {
    const notch = Math.min(LIVELIEST, Math.max(0, Math.round(liveliness)));
    return PASTIME_EVERY[notch] ?? 0;
}

/** The wait before her next pastime, or null when she never takes one up. `random` is in [0, 1). */
export function nextPastimeDelay(liveliness: number, random: () => number): number | null {
    const average = pastimeIntervalMs(liveliness);
    if (average <= 0)
        return null;
    const [low, high] = INTERVAL_SPREAD;
    return Math.round(average * (low + random() * (high - low)));
}

/** How long she keeps at it. `random` is in [0, 1). */
export function pastimeDurationMs(random: () => number): number {
    const [shortest, longest] = PASTIME_DURATION;
    return Math.round(shortest + random() * (longest - shortest));
}

/** One of the pastimes `isDrawn` accepts, or null when the pack drew none. `random` is in [0, 1). */
export function pickPastime(isDrawn: (name: string) => boolean, random: () => number): string | null {
    const drawn = PASTIMES.filter(isDrawn);
    return drawn[Math.floor(random() * drawn.length)] ?? null;
}

/** The dance while music plays and the pack drew it, any other pastime otherwise. `random` is in [0, 1). */
export function choosePastime(isDrawn: (name: string) => boolean, musicPlaying: boolean, random: () => number): string | null {
    if (musicPlaying && isDrawn(DANCE))
        return DANCE;
    return pickPastime(isDrawn, random);
}
