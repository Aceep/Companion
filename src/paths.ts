import type {Point} from './geometry.js';
import type {Bounds} from './monitors.js';

/** Share of her legs walked dead straight, so the curves stay a habit and not a rule. */
const STRAIGHT_CHANCE = 1 / 4;
/** Stage pixels under which a leg is too short to bend: a wobble that small only looks like a stumble. */
const MIN_CURVE_LENGTH = 96;
/** Most a curve bows out from the straight line, as a share of the leg's length. */
const MAX_BULGE_SHARE = 0.2;
/** Most a curve bows out in stage pixels, so a stroll across a wide monitor does not swing halfway up it. */
const MAX_BULGE = 160;
/** Stage pixels of curve per straight slide: short enough that she reads as turning, not zigzagging. */
const SEGMENT_LENGTH = 32;

/**
 * The points of a leg from `from` to `to`, after `from` and ending
 * exactly on `to`: usually a gentle bow to one side or the other, now
 * and then a straight line. The bow never turns her back, x only ever
 * goes one way, so her left or right walk stays the right one. Points
 * on the way are kept inside `bounds` when given. `random` is in [0, 1).
 */
export function curvedLeg(from: Point, to: Point, random: () => number, bounds?: Bounds): Point[] {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length < MIN_CURVE_LENGTH || random() < STRAIGHT_CHANCE)
        return [to];
    const control = controlPoint(from, to, length, random);
    const segments = Math.max(2, Math.ceil(length / SEGMENT_LENGTH));
    const points: Point[] = [];
    for (let step = 1; step < segments; step++) {
        const point = onCurve(from, control, to, step / segments);
        points.push(bounds ? clampInto(point, bounds) : point);
    }
    points.push(to);
    return points;
}

/** The leg's midpoint pushed sideways off it, its x kept between the ends so the curve never doubles back. */
function controlPoint(from: Point, to: Point, length: number, random: () => number): Point {
    const bulge = (random() * 2 - 1) * Math.min(length * MAX_BULGE_SHARE, MAX_BULGE);
    const normalX = -(to.y - from.y) / length;
    const normalY = (to.x - from.x) / length;
    const x = (from.x + to.x) / 2 + normalX * bulge;
    const y = (from.y + to.y) / 2 + normalY * bulge;
    return {x: clamp(x, Math.min(from.x, to.x), Math.max(from.x, to.x)), y};
}

function onCurve(from: Point, control: Point, to: Point, t: number): Point {
    const rest = 1 - t;
    return {
        x: rest * rest * from.x + 2 * rest * t * control.x + t * t * to.x,
        y: rest * rest * from.y + 2 * rest * t * control.y + t * t * to.y,
    };
}

function clampInto(point: Point, bounds: Bounds): Point {
    return {x: clamp(point.x, bounds.minX, bounds.maxX), y: clamp(point.y, bounds.minY, bounds.maxY)};
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}
