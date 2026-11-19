import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

import {LIVELIEST} from '../src/antics.js';
import {
    DANCE, PASTIMES, PASTIME_DURATION, choosePastime, nextPastimeDelay, pastimeDurationMs, pastimeIntervalMs, pickPastime,
} from '../src/pastimes.js';

describe('pastimeIntervalMs', () => {
    it('is never at the lowest notch', () => {
        assert.equal(pastimeIntervalMs(0), 0);
    });

    it('gets shorter with each notch', () => {
        for (let notch = 2; notch <= LIVELIEST; notch++)
            assert.ok(pastimeIntervalMs(notch) < pastimeIntervalMs(notch - 1));
    });

    it('reads a value past the top notch as the top notch', () => {
        assert.equal(pastimeIntervalMs(LIVELIEST + 3), pastimeIntervalMs(LIVELIEST));
    });
});

describe('nextPastimeDelay', () => {
    it('is null at the lowest notch', () => {
        assert.equal(nextPastimeDelay(0, () => 0.5), null);
    });

    it('stays between two thirds and four thirds of the average', () => {
        const average = pastimeIntervalMs(2);
        assert.equal(nextPastimeDelay(2, () => 0), Math.round(average * 2 / 3));
        assert.ok((nextPastimeDelay(2, () => 0.999) ?? 0) < average * 4 / 3);
    });
});

describe('pastimeDurationMs', () => {
    it('stays within the shortest and longest stretch', () => {
        const [shortest, longest] = PASTIME_DURATION;
        assert.equal(pastimeDurationMs(() => 0), shortest);
        assert.ok(pastimeDurationMs(() => 0.999) <= longest);
    });
});

describe('pickPastime', () => {
    it('is null when the pack drew none', () => {
        assert.equal(pickPastime(() => false, () => 0), null);
    });

    it('only picks a pastime the pack drew', () => {
        const drawn = PASTIMES[PASTIMES.length - 1] ?? '';
        assert.equal(pickPastime(name => name === drawn, () => 0.999), drawn);
    });
});

describe('choosePastime', () => {
    it('dances while music plays and the pack drew it', () => {
        assert.equal(choosePastime(() => true, true, () => 0), DANCE);
    });

    it('does not dance without music', () => {
        assert.notEqual(choosePastime(() => true, false, () => 0), DANCE);
    });

    it('falls back on another pastime when the pack drew no dance', () => {
        const pastime = choosePastime(name => name !== DANCE, true, () => 0);
        assert.ok(pastime !== null && PASTIMES.includes(pastime));
    });

    it('never picks the dance as an ordinary pastime', () => {
        assert.equal(PASTIMES.includes(DANCE), false);
    });
});
