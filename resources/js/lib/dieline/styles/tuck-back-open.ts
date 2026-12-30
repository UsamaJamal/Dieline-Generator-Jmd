import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { backOpenBoard, backOpenJog, backOpenSpots, folderRoom } from '../flapSpecs';
import { snapTongues } from '../pacdoraSteps';
import { resolveFlaps } from '../flaps';
import { arcPoints, distance, pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, fillet, hinge } from './parts';

/**
 * Tuck end box that opens at the back, with a handle in its top and a snap lock bottom (Pacdora 103090).
 *
 *         lock flap    dust flap    lid (with the lock tab)    dust flap
 *   [glue][back]       [side 1]     [front]                    [side 2]
 *         notch        side         tongue                     side          bottom flaps
 *
 * Measured on Pacdora's 204 × 139 × 130 mm Manufacture sheet in 1.5 mm E-flute (its .ai file, see
 * docs/pacdora-reverse-engineering/tuck-back-open-103090.md). How the small parts follow the board comes from the
 * sheet, cut and crease figures Pacdora shows for seven boards and the sizes in its Details panel; how they follow the
 * box's size has not been read.
 */
const DEG = Math.PI / 180;
const QUARTER = Math.PI / 2;
const STEP = 1 / 7;
const step = (n: number): [number, number] => [(n - 1) * STEP, Math.min(1, n * STEP)];

/** From `a` to `b` round the centre side of `c`, on a circle of radius `r`: short of `b`, which the caller adds. */
function bend(a: Pt, b: Pt, r: number, c: Pt): Pt[] {
    const d = distance(a, b);
    if (d < 0.01) return [a];
    const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    const h = Math.sqrt(Math.max(0, r * r - (d * d) / 4));
    const n = pt((b.y - a.y) / d, (a.x - b.x) / d);
    const side = (c.x - mx) * n.x + (c.y - my) * n.y >= 0 ? 1 : -1;
    const o = pt(mx + n.x * h * side, my + n.y * h * side);
    const from = Math.atan2(a.y - o.y, a.x - o.x);
    let turn = Math.atan2(b.y - o.y, b.x - o.x) - from;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    return arcPoints(o, r, from, from + turn, 6).slice(0, -1);
}

export function tuckBackOpenPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const { trim, shoulderGap } = backOpenBoard(t);
    const o = f.foldOffset;
    const same = { side: 'outside' as const };
    const x = { back: 0, side1: L, front: L + W, side2: 2 * L + W };
    const end = x.side2 + W - trim;

    /* The top creases are a fold offset apart: the front's highest, then the sides', then the back's. */
    const R = f.dustGap / 2;
    const s = Math.min(R, reliefReach(o, R));
    const c1 = pt(x.side1, 2 * o - R);
    const c2 = pt(x.front, o - R);
    const c3 = pt(x.side2 + s, o - R);
    /** The round cut between two flaps: from the lower crease's end up beside its flap, and beside the higher one's. */
    const quarter = (c: Pt, dir: 1 | -1) => arcPoints(c, R, QUARTER, dir > 0 ? 0 : Math.PI, 8);
    const high = (c: Pt, dir: 1 | -1) => {
        const crease = pt(c.x + dir * s, c.y + R - o);
        return { crease, up: [...bend(crease, pt(c.x + dir * R, c.y), R, c), pt(c.x + dir * R, c.y)], corner: [...bend(pt(c.x, c.y + R), crease, R, c), crease] };
    };
    const [h1, h2, h3] = [high(c1, 1), high(c2, 1), high(c3, -1)];

    /* Where two walls meet at the foot a round cut takes the corner: a circle a little below the crease. */
    const r = f.baseRadius;
    const drop = f.baseRaise;
    const half = Math.sqrt(Math.max(0, r * r - drop * drop));
    const atCrease = Math.asin(Math.min(1, drop / r)) / DEG;
    const foot = D - (r - drop);
    const corner = (cx: number, from: number, to: number) => arcPoints(pt(cx, D + drop), r, from * DEG, to * DEG, 6);
    const base = (x0: number, x1: number, open = false) => [...(open ? [pt(x1, D)] : corner(x1, 270, 180 + atCrease)), ...corner(x0, 360 - atCrease, 270)];
    const post = (cx: number, top: number) => hinge(pt(cx, top), pt(cx, foot));

    /* Lid: its lock tab goes down behind the back wall. */
    const lid = W - o;
    const mid = x.front + (L + s) / 2;
    const [lidLeft, lidRight] = [c2.x + R, c3.x - R];
    // Where the lock tabs stand, from the middle: one, or on a long box two.
    const spots = backOpenSpots(L, f.lockTab);
    const lift = f.tabStep;
    const thumb = f.thumbWidth / 2;
    const tabEnds = spots.map((off) => [mid + off - f.lockTab / 2, mid + off + f.lockTab / 2]);
    const lidCorner = f.cornerRadius;
    const lidOutline = [
        h2.crease, ...h2.up.slice(1), pt(lidLeft, -lid - lift + lidCorner),
        ...arcPoints(pt(lidLeft + lidCorner, -lid - lift + lidCorner), lidCorner, Math.PI, 1.5 * Math.PI, 8).slice(1),
        ...spots.flatMap((off, i) => {
            const [c, [a, b]] = [mid + off, tabEnds[i]];
            return [
                pt(a, -lid - lift), pt(a, -lid), pt(c - thumb, -lid),
                ...arcPoints(pt(c, -lid), 1, Math.PI, 0, 24).map((q) => pt(c + (q.x - c) * thumb, -lid + (q.y + lid) * f.thumbDepth)).slice(1, -1),
                pt(c + thumb, -lid), pt(b, -lid), pt(b, -lid - lift),
            ];
        }),
        ...arcPoints(pt(lidRight - lidCorner, -lid - lift + lidCorner), lidCorner, 1.5 * Math.PI, 2 * Math.PI, 8),
        ...[...h3.up].reverse(),
    ];
    const tabTop = -lid - f.tuck;
    const tr = f.lockRadius;
    const slotOf = (off: number) => ({ x0: mid + off - f.slotLength / 2, x1: mid + off + f.slotLength / 2, r: f.slotHeight / 2 });
    const lockTab = (off: number, [tabLeft, tabRight]: number[], slot = slotOf(off)) => [
        pt(tabLeft, -lid), ...arcPoints(pt(tabLeft + tr, tabTop + tr), tr, Math.PI, 1.5 * Math.PI, 10), ...arcPoints(pt(tabRight - tr, tabTop + tr), tr, 1.5 * Math.PI, 2 * Math.PI, 10), pt(tabRight, -lid),
        ...arcPoints(pt(slot.x1 - slot.r, -lid - slot.r), slot.r, QUARTER, -QUARTER, 10), ...arcPoints(pt(slot.x0 + slot.r, -lid - slot.r), slot.r, 1.5 * Math.PI, QUARTER, 10),
    ];
    /* The handle: a hole in the lid with a round for the fingers, over two slots in the flap below. */
    const middle = x.front + L / 2;
    const [hw, hh] = [f.outerLength / 2, f.handleHeight / 2 + 0.5];
    const hr = Math.min(3, hh * 0.6);
    const box = (cx: number, cy: number) => [
        ...arcPoints(pt(cx - hw + hr, cy - hh + hr), hr, Math.PI, 1.5 * Math.PI, 8), ...arcPoints(pt(cx + hw - hr, cy - hh + hr), hr, 1.5 * Math.PI, 2 * Math.PI, 8), ...arcPoints(pt(cx + hw - hr, cy + hh - hr), hr, 0, QUARTER, 8),
    ];
    const finger = f.notchWidth / 2;
    const grip = [
        ...box(middle, -W / 2),
        ...arcPoints(pt(0, 0), 1, 0, Math.PI, 32).map((q) => pt(middle + q.x * finger, -W / 2 + hh + q.y * f.hookHeight)),
        ...arcPoints(pt(middle - hw + hr, -W / 2 + hh - hr), hr, QUARTER, Math.PI, 8),
    ];
    const strap = (cx: number): Pt[] => {
        const [a, b] = [f.slot / 2, f.handleHeight / 2 - f.slot / 2];
        return [...arcPoints(pt(cx, 2 * o - W / 2 - b), a, Math.PI, 2 * Math.PI, 12), ...arcPoints(pt(cx, 2 * o - W / 2 + b), a, 0, Math.PI, 12)];
    };

    /* The flap from the back, which goes in under the lid: a slit takes the lock tab, a tongue keeps it there. */
    const y0 = 2 * o;
    const flapTop = y0 - (W - 3);
    const m = L / 2;
    const tongue = f.tongueTip / 2;
    const slit = f.lockTab / 2 + f.lockGap / 2;
    const sr = f.slotHeight / 2;
    const [ty, foldY] = [y0 - f.tongueRise, y0 + f.tongueShoulder];
    const half2 = f.slitLength / 2;
    const cr = f.cornerRadius;
    const slitRight = [...arcPoints(pt(m + slit - sr, y0 - sr), sr, QUARTER, -QUARTER, 10), pt(m + tongue, y0 - 2 * sr), pt(m + tongue, y0)];
    const mirror = (p: Pt) => pt(2 * m - p.x, p.y);
    const moved = (points: Pt[], off: number) => points.map((p) => pt(p.x + off, p.y));
    const lockFlap = [
        ...quarter(pt(0, y0 - R), 1), pt(R, flapTop + cr), ...arcPoints(pt(R + cr, flapTop + cr), cr, Math.PI, 1.5 * Math.PI, 8).slice(1),
        ...arcPoints(pt(L - R - cr, flapTop + cr), cr, 1.5 * Math.PI, 2 * Math.PI, 8), ...[...quarter(c1, -1)].reverse(),
        ...[...spots].reverse().flatMap((off) => moved([...slitRight, ...slitRight.map(mirror).reverse()], off)),
    ];
    const tr2 = f.tabRadius;
    const upRight = [pt(m + tongue, y0), ...arcPoints(pt(m + tongue - tr2, ty + tr2), tr2, 0, -QUARTER, 8)];
    const path = (points: Pt[]) => points.slice(1).map((q, i) => hinge(points[i], q)).filter((q) => distance(q.a, q.b) > 0.005);

    /* A dust flap: `u` from its side beside the lid, `v` up from its crease. The other side steps in, clear of the lock flap. */
    const high1 = f.dust;
    const { at: jogAt, width: jog } = backOpenJog(L, f);
    // Its notch keeps 8.5 mm clear of the handle's hole and is 10 mm deep at least.
    const deep = Math.max(Math.min(10, f.dust * 0.3), Math.min(f.dust * 0.8, f.dust - (L / 2 - f.outerLength / 2 - 8.5)));
    const wide = Math.min(15.5, W * 0.12);
    const dust = (width: number, centre: number): Pt[] => {
        const lean = Math.tan(f.dustAngle * DEG);
        const open = wide + deep * Math.tan(f.tabAngle * DEG);
        const line = [
            pt(0, jogAt * 0.3), pt(lean * high1, high1), pt(centre - open, high1), pt(centre - wide, high1 - deep), pt(centre + wide, high1 - deep), pt(centre + open, high1),
            ...(jog ? [pt(width - jog - lean * high1, high1), pt(width - jog, jogAt), pt(width, jogAt)] : [pt(width - lean * high1, high1), pt(width, jogAt)]),
        ];
        let points = line;
        for (let i = line.length - 2; i >= 1; i -= 1) points = fillet(points, i, f.dustRadius, 8, 0.5);
        return points;
    };
    // Side 1 has the lid at its right, side 2 at its left.
    const [w1, w2] = [W - 2 * R, W - trim - s - R - 1];
    const dust1 = dust(w1, W / 2 - R).map((q) => pt(x.front - R - q.x, o - q.y));
    const left2 = c3.x + R;
    const dust2 = dust(w2, x.side2 + (W - trim) / 2 - left2).map((q) => pt(left2 + q.x, o - q.y));

    /* The bottom: the side flaps go in first, the flap with the tongue over them, the notched one last. */
    const deepest = W / 2 + f.notchDepth;
    // From the shoulder on: notches and what stands between them are all as wide.
    const a = f.shoulder + shoulderGap;
    const b = shoulderGap;
    const tongues = snapTongues(L, W);
    const width = (L - 2 * a) / (2 * tongues - 1);
    const slots = Array.from({ length: tongues }, (_, i) => a + 2 * (tongues - 1 - i) * width);
    const flap = (id: string, name: string, parentId: string, x0: number, x1: number, n: number, layer: number, outline: Pt[], open = false): Panel => ({
        id, name, parentId, polygon: outline.map((q) => pt(x0 + q.x, D + q.y)), hinge: hinge(pt(x0 + half, D), pt(x1 - (open ? 0 : half), D)),
        foldAngle: 90, foldStage: step(n), stackLayer: layer, side: layer === 2 ? 'inside' : 'outside',
    });
    const down = (w: number) => arcPoints(pt(w, drop), r, (180 + atCrease) * DEG, Math.PI, 5);
    const downLeft = arcPoints(pt(0, drop), r, -atCrease * DEG, 0, 5);
    const notched = [...down(L), pt(L - r, deepest), ...slots.flatMap((from) => [pt(from + width, deepest), pt(from + width, W / 2), pt(from, W / 2), pt(from, deepest)]), pt(r, deepest), ...[...downLeft].reverse()];
    const at = down(L).length;
    const rounded = (points: Pt[], corners: number[], radius: number) => [...corners].sort((p, q) => q - p).reduce((line, i) => fillet(line, i, radius, 16), points);
    const back = rounded(notched, slots.flatMap((_, i) => [at + 4 * i + 1, at + 4 * i + 4]), f.sideTabRadius);
    const tongueLine = [pt(L - half, 0), ...slots.flatMap((from) => [pt(from + width - b, W / 2), pt(from + width - b, deepest), pt(from + b, deepest), pt(from + b, W / 2)]), pt(half, 0)];
    const front = rounded(tongueLine, slots.flatMap((_, i) => [4 * i + 2, 4 * i + 3]), f.tongueRadius);
    const sideDeep = a + f.sideTab;
    const hook = f.sideTab * Math.tan(f.autoAngle * DEG);
    /** From the back's side to the front's: sloped, then a foot that hooks back a little. */
    const sideFlap = (from: number, inner: number, w: number) => fillet([pt(from, 0), pt(inner, a), pt(inner - hook, sideDeep), pt(w - r, sideDeep), pt(w - r, drop)], 2, f.sideTabRadius, 10, 0.6);

    return [
        {
            id: 'back', name: 'Back', polygon: [pt(0, y0), pt(L, y0), ...base(0, L)], hinge: post(x.side1, y0), parentId: 'side-1', foldAngle: 90, foldStage: step(1), ...same,
            slits: spots.flatMap((off) => [m + off + tongue, m + off - tongue]).flatMap((at) => path([pt(at, foldY + 1), pt(at, y0)])),
            creases: spots.map((off) => hinge(pt(m + off - tongue, foldY), pt(m + off + tongue, foldY))),
        },
        { id: 'side-1', name: 'Side 1', polygon: [...h1.corner, pt(x.front, o), ...base(x.side1, x.front)], hinge: post(x.front, o), parentId: 'front', foldAngle: 90, foldStage: step(1), ...same },
        { id: 'front', name: 'Front', polygon: [...h2.corner, pt(x.side2, 0), ...base(x.front, x.side2)], foldAngle: 0, ...same },
        { id: 'side-2', name: 'Side 2', polygon: [...[...h3.corner].reverse(), pt(end, o), ...base(x.side2, end, true)], hinge: post(x.side2, 0), parentId: 'front', foldAngle: 90, foldStage: step(2), ...same },
        {
            id: 'glue', name: 'Glue Flap',
            polygon: [pt(0, y0), pt(-f.glue, y0 + f.glue * Math.tan(f.glueAngle * DEG)), pt(-f.glue, foot - f.glue * Math.tan(f.glueAngle * DEG)), pt(0, foot)],
            hinge: post(0, y0), parentId: 'back', foldAngle: 90, foldStage: step(1), side: 'inside',
        },
        {
            id: 'top-back', name: 'Lock Flap', polygon: lockFlap, holes: [strap(m - f.handleWidth / 2 + f.slot / 2), strap(m + f.handleWidth / 2 - f.slot / 2)],
            hinge: hinge(pt(0, y0), pt(L, y0)),
            hingeGaps: spots.map((off) => m + off).flatMap((c) => [hinge(pt(c - slit + sr, y0), pt(c - tongue, y0)), hinge(pt(c - half2, y0), pt(c + half2, y0)), hinge(pt(c + tongue, y0), pt(c + slit - sr, y0))]),
            slits: spots.flatMap((off) => [...path(moved([...upRight, ...upRight.map(mirror).reverse()], off)), ...path(moved([pt(m - half2, y0), pt(m - half2 + 1, y0 - 1), pt(m + half2 - 1, y0 - 1), pt(m + half2, y0)], off))]),
            parentId: 'back', foldAngle: 90, foldStage: step(6), stackLayer: 1, ...same,
        },
        { id: 'dust-1', name: 'Dust Flap 1', polygon: [...quarter(c2, -1), ...dust1.slice(1), ...[...h1.up].reverse()], hinge: hinge(h1.crease, pt(x.front, o)), parentId: 'side-1', foldAngle: 90, foldStage: step(6), stackLayer: 2, ...same },
        {
            id: 'dust-2', name: 'Dust Flap 2', polygon: [...quarter(c3, 1), ...dust2.slice(1), pt(end - 1, o - 1), pt(end, o)],
            hinge: hinge(pt(c3.x, o), pt(end, o)), parentId: 'side-2', foldAngle: 90, foldStage: step(6), stackLayer: 2, ...same,
        },
        { id: 'top-front', name: 'Lid', polygon: lidOutline, holes: [grip], hinge: hinge(h2.crease, pt(x.side2, 0)), parentId: 'front', foldAngle: 90, foldStage: step(7), slits: tabEnds.flat().flatMap((at) => path([pt(at, -lid + 1), pt(at, -lid)])), ...same },
        ...spots.map((off, i): Panel => {
            const [ends, slot] = [tabEnds[i], slotOf(off)];
            return {
                id: i ? `lock-tab-${i + 1}` : 'lock-tab', name: i ? `Lock Tab ${i + 1}` : 'Lock Tab', polygon: lockTab(off, ends),
                hinge: hinge(pt(ends[0], -lid), pt(ends[1], -lid)), hingeGaps: [hinge(pt(slot.x0 + slot.r, -lid), pt(slot.x1 - slot.r, -lid))],
                parentId: 'top-front', foldAngle: 90, foldStage: step(7), stackLayer: 1, ...same,
            };
        }),
        flap('bottom-back', 'Bottom Flap Back (notch)', 'back', x.back, x.side1, 5, 0, back),
        flap('bottom-side-1', 'Bottom Flap Side 1', 'side-1', x.side1, x.front, 3, 2, [...sideFlap(half, W / 2, W), ...[...down(W)].reverse()]),
        flap('bottom-front', 'Bottom Flap Front (tongue)', 'front', x.front, x.side2, 4, 1, front),
        flap('bottom-side-2', 'Bottom Flap Side 2', 'side-2', x.side2, end, 3, 2, [...downLeft, ...sideFlap(0, W / 2 - trim, W - trim).map((q) => pt(W - trim - q.x, q.y)).reverse()], true),
    ];
}

/** How far along the higher crease the round cut reaches: read at four offsets from Pacdora's crease lengths, a straight line in between. */
function reliefReach(offset: number, radius: number) {
    const read = [[0, 0.55], [0.35, 0.66], [0.5, 0.707], [1, 0.811], [1.2, 0.83], [1.5, 1]];
    const at = Math.min(1.5, (offset / radius) * 1.5);
    const i = Math.max(1, read.findIndex(([v]) => at <= v));
    const [[a, p], [b, q]] = [read[i - 1], read[i]];
    return radius * (p + ((q - p) * (at - a)) / (b - a));
}

export function generateTuckBackOpen(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const room = folderRoom(t);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const panels = tuckBackOpenPanels(params);
    const gaps = (id: string) => panels.find((p) => p.id === id)!.hingeGaps!;
    return buildDielineResult(panels, {
        bleed: f.bleed,
        // The three slits for the lock tab stand on the creases: cut there too, but not at the notch under the tongue.
        cutAlongHinges: [...gaps('top-back').filter((_, i) => i % 3 !== 1), ...panels.filter((p) => p.id.startsWith('lock-tab')).flatMap((p) => p.hingeGaps!)],
        sizes: {
            // As Pacdora's Info gives them: 202 × 137 × 125 mm inside, 205 × 140 × 131 mm outside in E-flute.
            inner: size(L - room, W - room, D - room - 2 * t),
            knife: size(L, W, D),
            outer: size(L - room + 2 * t, W - room + 2 * t, D - room + 2 * t),
            foldOffset: round(f.foldOffset, 2),
        },
    });
}
