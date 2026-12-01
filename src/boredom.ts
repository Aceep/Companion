const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Nothing touched for this long with you still at the desk: she comes to see what you are waiting for. */
export const STILL_BEFORE_BORED = 90 * SECOND;
/** A window title still loading this long after she started tapping: she finds something else to do. */
export const WAIT_BEFORE_PASTIME = 60 * SECOND;
/** Entertaining you more often than this would be keeping you from being bored at all. */
export const ENTERTAIN_EVERY = 10 * MINUTE;

/**
 * How often she may take your boredom on herself, whatever gave it away.
 * Keeps no timer of its own, so a test drives it with any clock.
 */
export class Boredom {
    private lastEntertainedAt = Number.NEGATIVE_INFINITY;

    /** Whether enough time has passed since she last entertained you. */
    isDue(now: number): boolean {
        return now - this.lastEntertainedAt >= ENTERTAIN_EVERY;
    }

    /** She did something about it: the wait before the next time starts now. */
    entertained(now: number): void {
        this.lastEntertainedAt = now;
    }
}
