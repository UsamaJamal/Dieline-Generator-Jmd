import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, intersect, offset, polygonsToPath, pt, rect, roundPt, signedArea } from '../geometry';
import { snapLockReference } from '../reference/double-snap-lock-153080';
import { dims } from './parts';
import { snap153080Row } from './snap153080Profile';
import { snap153080Sheet } from './snap153080Editor';

const CY = 346.5, CX = 342, EPS = 0.001, TAU = Math.PI * 2;
type VertexPair = [number, number];
const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < EPS;
type ReferenceSegment = (typeof snapLockReference)[keyof typeof snapLockReference][number];

function sample(segment: ReferenceSegment): Pt[] {
    if (segment[0] === 'L') {
        const [, a, b, c, d] = segment;
        return [pt(a, b), pt(c, d)];
    }
    if (segment[0] === 'A') {
        const [, a, b, c, d, e] = segment;
        const sweep = (e - d + TAU) % TAU;
        // Keep the sampled circular cutter path to better than 0.02 mm sagitta.
        const step = 2 * Math.acos(1 - Math.min(0.015 / c, 1));
        return arcPoints(pt(a, b), c, d, d + sweep, Math.max(4, Math.ceil(sweep / step)));
    }
    const [, a, b, c, d, e, f] = segment;
    const steps = Math.max(8, Math.ceil(Math.sqrt(Math.hypot(a - 2 * c + e, b - 2 * d + f) / 0.055)));
    return Array.from({ length: steps + 1 }, (_, i) => {
        const q = i / steps, p = 1 - q;
        return pt(p * p * a + 2 * p * q * c + q * q * e, p * p * b + 2 * p * q * d + q * q * f);
    });
}
function join(lines: Pt[][]): Pt[][] {
    const waiting = lines.map((x) => [...x]);
    const out: Pt[][] = [];
    while (waiting.length) {
        const chain = waiting.shift()!;
        while (!near(chain[0], chain.at(-1)!)) {
            const last = chain.at(-1)!;
            const i = waiting.findIndex((q) => near(q[0], last) || near(q.at(-1)!, last));
            if (i < 0) throw new Error('Disconnected 153080 outline.');
            const [next] = waiting.splice(i, 1);
            if (!near(next[0], last)) next.reverse();
            chain.push(...next.slice(1));
        }
        chain.pop();
        out.push(chain);
    }
    return out;
}
const cutter = join(snapLockReference.cut.map(sample)).sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
const printing = join(snapLockReference.bleed.map(sample));
const scores = snapLockReference.crease.map(sample);
const frontContour = (x: number, r: number) => x <= 100.5 && (r >= 219 || (r <= 153 && r >= 148));
function mapAxis(value: number, keys: readonly VertexPair[]): number {
    for (let i = 1; i < keys.length; i++) {
        const [a, va] = keys[i - 1], [b, vb] = keys[i];
        if (value <= b) return va + (value - a) * (vb - va) / (b - a);
    }
    const [end, mapped] = keys.at(-1)!;
    return mapped + value - end;
}

/** Both end returns lock into four base slots. Deep side flaps fold over the roll side walls. */
export function generateDoubleSnapLock(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const hx = W / 2, hy = L / 2, cx = hx + D;
    const rollRef = 100.5, edge = cx + f.innerWall, reach = f.thumbDepth;
    const xAxis: VertexPair[] = [[0, 0], [99, hx - t], [100.5, hx], [102, hx + t], [103.5, hx + 2 * t], [160.5, cx - 1], [161.5, cx], [161.6, cx + 0.1], [262, edge], [312, edge + reach]];
    const lockInside = (f.lockSpacing - f.lockTab) / 2;
    const lockOutside = (f.lockSpacing + f.lockTab) / 2;
    const lockAxis: VertexPair[] = [[0, 0], [20, lockInside], [60, lockOutside], [99, hx - t], [100.5, hx]];
    const yAxis: VertexPair[] = [[0, 0], [148, hy - f.slot], [151.5, hy - t], [153, hy], [214, hy + D]];
    const toe = hy + D + f.lockOffset;
    const tuckAxis: VertexPair[] = [...yAxis, [219, toe], [277.75, toe + f.tuck - f.lockNotch], [281.5, toe + f.tuck]];
    const sideAxis: VertexPair[] = [...yAxis, [250.5, hy + D + f.dust]];
    const project = (p: Pt): Pt => {
        const qx = p.x - CX, qy = CY - p.y;
        const ax = Math.abs(qx), ay = Math.abs(qy);
        const lockZone = frontContour(ax, ay);
        const x = mapAxis(ax, lockZone ? lockAxis : xAxis);
        const y = mapAxis(ay, ax <= 100.5 ? tuckAxis : sideAxis);
        return pt(Math.sign(qx) * x, Math.sign(qy) * y);
    };

    const allCut = cutter.map((loop) => loop.map(project));
    const extents = bounds(allCut);
    const normal = (p: Pt) => roundPt(pt(p.x - extents.minX, p.y - extents.minY));
    const map = (p: Pt) => normal(project(p));
    const geom = allCut.map((loop) => loop.map(normal));
    const isReference = L === 306 && W === 201 && D === 61 && t === 1.5 &&
        f.slot === 5 && f.lockSpacing === 80 && f.lockTab === 40 && f.lockNotch === 3.75 &&
        f.lockOffset === 5 && f.tuck === 62.5 && f.innerWall === rollRef && f.thumbDepth === 50 && f.dust === 36.5;

    const panels: Panel[] = [];
    type RawHinge = [number, number, number, number];
    // Capture the dust flaps inside the end walls, then lower both
    // returns vertically into their slots. Fold the ears before
    // swinging each snap-lock cover over the top.
    const add = (id: string, name: string, clip: [number, number, number, number], foldAngle: number, parentId?: string, hinge?: RawHinge, stage?: [number, number], preset?: number) => {
        const [x0, x1, y0, y1] = clip;
        const polys = intersect(cutter, [rect(x0, y0, x1 - x0, y1 - y0)]).sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
        if (!polys[0]?.length) throw new Error('Invalid 153080 panel: ' + id);
        const ends = hinge && { a: map(pt(hinge[0], hinge[1])), b: map(pt(hinge[2], hinge[3])) };
        panels.push({ id, name, polygon: polys[0].map(map), ...(polys.length > 1 ? { holes: polys.slice(1).map((p) => p.map(map)) } : {}),
            foldAngle, side: 'outside', ...(parentId && { parentId }), ...(ends && { hinge: ends }), ...(stage && { foldStage: stage }),
            ...(preset && { foldCurve: [{ at: .57, angle: preset }, { at: 1, angle: foldAngle }] }) });
    };
    add('base', 'Base with lock slots', [241.5, 442.5, 193.5, 499.5], 0);
    add('back', 'Back end wall', [241.5, 442.5, 499.5, 560.5], 90, 'base', [241.5, 499.5, 442.5, 499.5], [.33, .48]);
    add('front', 'Front end wall', [241.5, 442.5, 132.5, 193.5], 90, 'base', [442.5, 193.5, 241.5, 193.5], [.33, .48]);
    add('back-roll', 'Back fold-over edge', [241.5, 442.5, 560.5, 565.5], 90, 'back', [241.5, 560.5, 442.5, 560.5], [.48, .68], 50);
    add('front-roll', 'Front fold-over edge', [241.5, 442.5, 127.5, 132.5], 90, 'front', [442.5, 132.5, 241.5, 132.5], [.48, .68], 50);
    add('back-lock', 'Back locking return', [243, 441, 565.5, 630], 90, 'back-roll', [243, 565.5, 441, 565.5], [.48, .68], 130);
    add('front-lock', 'Front locking return', [243, 441, 60, 127.5], 90, 'front-roll', [441, 127.5, 243, 127.5], [.48, .68], 130);
    add('side-left', 'Left side wall', [180.5, 241.5, 195, 498], 90, 'base', [241.5, 193.5, 241.5, 499.5], [.13, .32]);
    add('side-right', 'Right side wall', [442.5, 503.5, 195, 498], 90, 'base', [442.5, 499.5, 442.5, 193.5], [.13, .32]);
    add('lid-left', 'Left snap-lock cover', [20, 180.5, 198.5, 494.5], 90, 'side-left', [180.5, 198.5, 180.5, 494.5], [.78, .89]);
    add('lid-right', 'Right snap-lock cover', [503.5, 664, 198.5, 494.5], 90, 'side-right', [503.5, 494.5, 503.5, 198.5], [.89, 1]);
    add('left-dust-back', 'Left back dust flap', [180.5, 241.5, 498, 630], 90, 'side-left', [181.5, 498, 240, 498], [0, .13]);
    add('left-dust-front', 'Left front dust flap', [180.5, 241.5, 60, 195], 90, 'side-left', [240, 195, 181.5, 195], [0, .13]);
    add('right-dust-back', 'Right back dust flap', [442.5, 503.5, 498, 630], 90, 'side-right', [444, 498, 502.5, 498], [0, .13]);
    add('right-dust-front', 'Right front dust flap', [442.5, 503.5, 60, 195], 90, 'side-right', [502.5, 195, 444, 195], [0, .13]);
    add('left-lid-ear-back', 'Left back cover ear', [20, 180.5, 494.5, 560], 90, 'lid-left', [80, 494.5, 180.5, 494.5], [.68, .78]);
    add('left-lid-ear-front', 'Left front cover ear', [20, 180.5, 135, 198.5], 90, 'lid-left', [180.5, 198.5, 80, 198.5], [.68, .78]);
    add('right-lid-ear-back', 'Right back cover ear', [503.5, 664, 494.5, 560], 90, 'lid-right', [503.5, 494.5, 604, 494.5], [.68, .78]);
    add('right-lid-ear-front', 'Right front cover ear', [503.5, 664, 135, 198.5], 90, 'lid-right', [604, 198.5, 503.5, 198.5], [.68, .78]);
    // Retain the calibrated native DXF generator for the original E-flute.
    const row = snap153080Row(params);
    if (row && params.measuredEditorStock !== 'corrugated-e') return snap153080Sheet(row, panels, f.bleed);
    // Only on a shortened blank can the arched ear be longer than
    // the side wall. Fold it further inward until its tip sits one
    // board above the floor. Neither the die nor the return changes.
    if (!isReference) {
        for (const ear of panels.filter(p => p.id.includes('-lid-ear-'))) {
            const y = ear.hinge!.a.y;
            const reach = Math.max(...ear.polygon.map(v => Math.abs(v.y - y)));
            if (reach > D && D > t) ear.foldAngle = 90 + Math.acos((D - t) / reach) * 180 / Math.PI;
        }
    }
    const creasePaths = scores.map((s) => s.map(map)).map(([a, b]) => 'M' + a.x + ' ' + a.y + ' L' + b.x + ' ' + b.y);
    const bleedPath = !f.bleed ? '' : polygonsToPath(isReference && f.bleed === 5 ? printing.map((s) => s.map(map)) : offset([geom[0]], f.bleed, true));
    return {
        panels,
        cutPath: polygonsToPath(geom),
        creasePaths,
        bleed: f.bleed,
        bleedPath,
        dxfBleed: true,
        safePath: polygonsToPath(offset(panels.map((p) => p.polygon), -3)),
        overallSize: { width: extents.width, height: extents.height },
        foldPlane: 'center',
    };
}
