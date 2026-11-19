import assert from 'node:assert/strict';
import {describe, it} from 'node:test';

import type {Bounds} from '../src/monitors.js';
import {curvedLeg} from '../src/paths.js';

/** Plays back `values` one call at a time, then 0. */
function sequence(...values: number[]): () => number {
    let next = 0;
    return () => values[next++] ?? 0;
}

describe('curvedLeg', () => {
    it('ends exactly at the destination', () => {
        const points = curvedLeg({x: 100, y: 500}, {x: 900, y: 300}, sequence(0.9, 0));
        assert.deepEqual(points.at(-1), {x: 900, y: 300});
    });

    it('bends away from the straight line', () => {
        const points = curvedLeg({x: 100, y: 500}, {x: 900, y: 500}, sequence(0.9, 0));
        assert.ok(points.some(point => point.y !== 500));
    });

    it('never turns her back on the way', () => {
        const points = curvedLeg({x: 900, y: 200}, {x: 300, y: 700}, sequence(0.9, 0.999999));
        const xs = [900, ...points.map(point => point.x)];
        assert.ok(xs.every((x, index) => index === 0 || x <= (xs[index - 1] ?? x)));
    });

    it('goes straight when the draw falls in the straight share', () => {
        assert.deepEqual(curvedLeg({x: 100, y: 500}, {x: 900, y: 300}, sequence(0.1)), [{x: 900, y: 300}]);
    });

    it('goes straight on a leg too short to bend', () => {
        assert.deepEqual(curvedLeg({x: 100, y: 500}, {x: 130, y: 510}, sequence(0.9, 0)), [{x: 130, y: 510}]);
    });

    it('keeps the points on the way inside the bounds', () => {
        const bounds: Bounds = {minX: 0, maxX: 1000, minY: 480, maxY: 1000};
        const points = curvedLeg({x: 100, y: 500}, {x: 900, y: 500}, sequence(0.9, 0), bounds);
        assert.ok(points.every(point => point.y >= bounds.minY && point.y <= bounds.maxY));
    });
});
