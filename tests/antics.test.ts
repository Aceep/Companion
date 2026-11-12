import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

import {LIVELIEST, inRandomOrder, nextOutingDelay, outingIntervalMs, pickSight, type Sight} from '../src/antics.js';

const MINUTE = 60 * 1000;
const HERE = {x: 100, y: 0};
const MIN_DISTANCE = 200;

function sight(kind: Sight['kind'], x: number): Sight {
    return {kind, spot: {x, y: 0}, room: 0, lookAt: {x, y: 300}};
}

/** Hands out `values` in turn, then keeps giving the last one. */
function sequence(...values: number[]): () => number {
    let index = 0;
    return () => values[Math.min(index++, values.length - 1)] ?? 0;
}

describe('outingIntervalMs', () => {
    it('is never at the lowest notch', () => {
        assert.equal(outingIntervalMs(0), 0);
    });

    it('gets shorter with each notch', () => {
        for (let notch = 2; notch <= LIVELIEST; notch++)
            assert.ok(outingIntervalMs(notch) < outingIntervalMs(notch - 1));
    });

    it('reads a value past the top notch as the top notch', () => {
        assert.equal(outingIntervalMs(LIVELIEST + 3), outingIntervalMs(LIVELIEST));
    });

    it('reads a negative value as never', () => {
        assert.equal(outingIntervalMs(-1), 0);
    });
});

describe('nextOutingDelay', () => {
    it('is null when she never goes out by herself', () => {
        assert.equal(nextOutingDelay(0, () => 0.5), null);
    });

    it('is two thirds of the average at the shortest', () => {
        assert.equal(nextOutingDelay(2, () => 0), 10 * MINUTE);
    });

    it('stays under four thirds of the average', () => {
        const delay = nextOutingDelay(2, () => 0.999);
        assert.ok(delay !== null && delay < 20 * MINUTE && delay > 19 * MINUTE);
    });
});

describe('pickSight', () => {
    it('is null with nothing to see', () => {
        assert.equal(pickSight([], HERE, MIN_DISTANCE, () => 0), null);
    });

    it('leaves out a sight a few steps away', () => {
        assert.equal(pickSight([sight('explore', 150)], HERE, MIN_DISTANCE, () => 0), null);
    });

    it('takes a sight exactly the minimum distance away', () => {
        const edge = sight('explore', HERE.x + MIN_DISTANCE);
        assert.equal(pickSight([edge], HERE, MIN_DISTANCE, () => 0), edge);
    });

    it('gives looking in on you even odds against many things to explore', () => {
        const dropIn = sight('drop-in', 900);
        const sights = [dropIn, sight('explore', 500), sight('explore', 600), sight('explore', 700)];
        assert.equal(pickSight(sights, HERE, MIN_DISTANCE, sequence(0.4, 0)), dropIn);
    });

    it('picks among the sights of the kind drawn', () => {
        const second = sight('explore', 600);
        const sights = [sight('drop-in', 900), sight('explore', 500), second];
        assert.equal(pickSight(sights, HERE, MIN_DISTANCE, sequence(0.6, 0.5)), second);
    });

    it('explores when the window you work in is too close to look in on', () => {
        const corner = sight('explore', 800);
        assert.equal(pickSight([sight('drop-in', 120), corner], HERE, MIN_DISTANCE, () => 0), corner);
    });
});

describe('inRandomOrder', () => {
    it('keeps every item exactly once', () => {
        const items = ['coucou', 'soupir', 'regard'];
        assert.deepEqual(inRandomOrder(items, sequence(0.9, 0.1)).sort(), [...items].sort());
    });

    it('leaves the list it was given as it was', () => {
        const items = ['coucou', 'soupir', 'regard'];
        inRandomOrder(items, () => 0);
        assert.deepEqual(items, ['coucou', 'soupir', 'regard']);
    });
});
