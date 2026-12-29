import type { BoxParams, DielineResult, FoldCurvePoint, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { flipCoverRim } from '../flipCoverBoard';
import { folderRoom } from '../flapSpecs';
import { arcPoints, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { slot } from './options';
import { dims, fillet, hinge } from './parts';

const DEG = Math.PI / 180;

/**
 * Pacdora 150022: the parts that follow the board and not the box. From its .ai (0.5 mm) and the Info and Details
 * figures of 19 boards from 0.2 to 5 mm. In between it is the same rule, not a reading.
 */
export function foldingDisplayBoard(t: number) {
    const near = (v: number, unit: number) => Math.round(v / unit + 1e-6) * unit;
    return {
        /** Flute turns over a rim between two creases; in paperboard, up to 0.8 mm, one crease does it. */
        rim: t < 0.9 ? 0 : flipCoverRim(t),
        /** How far the lid's sides stand in from the base's, and how deep its slot and the base's are cut. */
        inset: flipCoverRim(t),
        /** How much lower the front wall is than the others. */
        drop: near(t, 0.5),
        /** How far in from the side walls the corner flaps' creases are: the front's, and the back's. */
        front: near(1.5 * t, 0.5),
        back: near(t, 0.05),
    };
}

/**
 * When each piece folds, in the order of Pacdora's 3D: front and back walls with their corner flaps, side walls,
 * their inner walls, the lid's flaps, the lid, and at the end the front wall's catch into the lid's slot.
 */
const STAGES = {
    walls: [0, 0.18] as [number, number],
    corners: [0.06, 0.22] as [number, number],
    sides: [0.22, 0.36] as [number, number],
    roll: [0.36, 0.52] as [number, number],
    lidFlaps: [0.52, 0.62] as [number, number],
    lid: [0.6, 0.78] as [number, number],
    catch: [0.74, 1] as [number, number],
};
/** Rolling an inner wall over a rim, as on the roll end mailers: down between the walls first, then onto the base. */
const ROLL_PRESET = 70;

const mirror = (L: number) => (p: Pt) => pt(p.x, L - p.y);

/** The slot of a corner flap ends in a round that touches both walls: from the flap's side of it to its crease. */
function slotEnd(NX: number, NY: number, R: number): Pt[] {
    // Seen from the point (-NX, -NY), with the round's middle at (-R, -R): where a line from there touches it.
    const [dx, dy] = [R - NX, R - NY];
    const far = Math.hypot(dx, dy);
    const start = far <= R + 1e-9 ? Math.PI : Math.atan2(dy, dx) - Math.acos(R / far);
    const from = start < 0 ? start + 2 * Math.PI : start;
    return arcPoints(pt(-R, -R), R, from, Math.PI / 2, 6);
}

/**
 * The catch goes out, bends and goes in: its foot leans out until its tip, turned in, reaches the slot, and
 * swings back with the tip's edge kept just under the lid.
 */
function catchCurves(foot: number, tip: number): { foot: FoldCurvePoint[]; tip: FoldCurvePoint[]; lean: number } {
    const under = 0.3;
    const rise = (lean: number) => Math.asin(Math.max(-1, Math.min(1, (foot - under - foot * Math.cos(lean * DEG)) / tip))) / DEG;
    let lean = 30;
    while (lean < 110 && foot * Math.sin(lean * DEG) < tip * Math.cos(rise(lean) * DEG)) lean += 1;
    const bend = (at: number) => 90 + at - rise(at);
    const ease = (v: number) => v * v * (3 - 2 * v);
    const steps = 12;
    const out = Array.from({ length: steps }, (_, i) => ({ at: 0.35 * ((i + 1) / steps), angle: -lean * ease((i + 1) / steps) }));
    const turn = Array.from({ length: steps }, (_, i) => ({ at: 0.35 + 0.25 * ((i + 1) / steps), angle: bend(lean) * ease((i + 1) / steps) }));
    const back = Array.from({ length: 2 * steps }, (_, i) => ({ at: 0.6 + 0.4 * ((i + 1) / (2 * steps)), lean: lean * (1 - ease((i + 1) / (2 * steps))) }));
    back[back.length - 1].at = 1;
    return {
        lean,
        foot: [...out, { at: 0.6, angle: -lean }, ...back.map((s) => ({ at: s.at, angle: -s.lean }))],
        tip: [{ at: 0.35, angle: 0 }, ...turn, ...back.map((s, i) => ({ at: s.at, angle: i === back.length - 1 ? 90 : bend(s.lean) }))],
    };
}

/**
 * The panels, laid out as on Pacdora's sheet: front wall on the left with its catch, then the base, the back wall, the
 * lid and its front flap; the length runs down the sheet. The base's top left corner is (0, 0).
 */
function foldingDisplayPanels(params: BoxParams): Panel[] {
    const { L, W, D: H, t } = dims(params);
    const f = resolveFlaps(params);
    const board = foldingDisplayBoard(t);
    const down = mirror(L);
    const mid = L / 2;
    const same = { side: 'outside' as const };
    const NX = f.gapWidth, NY = f.gapHeight, R = f.dustRelief;
    const [R1, R2] = [f.rootRadius, f.baseRadius];
    const panels: Panel[] = [];

    // The side walls' lock slots: a hole that touches the wall's crease in flute, one cut line across it in paperboard.
    const count = Math.round(f.lockCount);
    const centres = Array.from({ length: count }, (_, i) => W / 2 + (i - (count - 1) / 2) * f.lockSpacing);
    const deep = 2 * f.slotRadius;
    const holes = board.rim ? centres.flatMap((x) => { const h = slot(x, deep / 2, f.slot, deep); return [h, h.map(down)]; }) : [];
    const cutLine = (x: number): Pt[] => {
        const [half, slope] = [f.slot / 2, 1 / 1.5];
        const at = (y: number) => half - slope * y;
        return [pt(x - at(-t), -t), pt(x - at(board.inset), board.inset), pt(x + at(board.inset), board.inset), pt(x + at(-t), -t)];
    };
    const slits = board.rim ? [] : centres.flatMap((x) => [cutLine(x), cutLine(x).map(down)]).flatMap((line) => line.slice(1).map((b, i) => ({ a: line[i], b })));
    panels.push({ id: 'base', name: 'Base', polygon: rect(0, 0, W, L), foldAngle: 0, ...same, ...(holes.length ? { holes } : {}), ...(slits.length ? { slits } : {}) });

    // Front wall and its catch.
    const [top, y1] = [-(H - board.drop), board.front];
    const [c0, c1] = [mid - f.catchWidth / 2, mid + f.catchWidth / 2];
    const foot = top + f.catchDepth;
    const end = slotEnd(NX, NY, R);
    const rootFront = arcPoints(pt(-R, y1 - R), R, 0, Math.PI / 2, 4);
    const frontHalf = [...rootFront, pt(top, y1), pt(top, c0 - f.catchNotch), pt(top + f.catchNotch, c0), pt(foot, c0)];
    panels.push({
        id: 'front', name: 'Front', polygon: [...frontHalf, ...frontHalf.map(down).reverse()],
        hinge: hinge(pt(0, y1 - R), pt(0, L - y1 + R)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same,
    });
    const frontFlap = [...end.map((p) => pt(p.x, p.y + y1)).reverse(), pt(-NX, y1 - NY), pt(-NX, y1 - f.cornerFlap), pt(top, y1 - f.cornerFlap), pt(top, y1)];
    const curves = catchCurves(f.catchDepth, f.catchReach);
    const r = f.catchRadius;
    const tipEnd = top - f.catchReach;
    panels.push(
        { id: 'catch', name: 'Safety Catch', polygon: [pt(foot, c0), pt(top, c0), pt(top, c1), pt(foot, c1)], hinge: hinge(pt(foot, c0), pt(foot, c1)), parentId: 'front', foldAngle: 0, foldStage: STAGES.catch, foldCurve: curves.foot, foldCurveEase: 'linear', ...same },
        {
            id: 'catch-tip', name: 'Safety Catch Tip',
            polygon: [pt(top, c0), ...arcPoints(pt(tipEnd + r, c0 + r), r, 1.5 * Math.PI, Math.PI, 9), ...arcPoints(pt(tipEnd + r, c1 - r), r, Math.PI, Math.PI / 2, 9), pt(top, c1)],
            hinge: hinge(pt(top, c0), pt(top, c1)), parentId: 'catch', foldAngle: 90, foldStage: STAGES.catch, foldCurve: curves.tip, foldCurveEase: 'linear', ...same,
        },
    );

    // Back wall, up to the lid's crease.
    const y2 = board.back;
    const lidX = W + H;
    const k = board.inset;
    const backHalf = [
        ...arcPoints(pt(W + R, y2 - R), R, Math.PI, Math.PI / 2, 4), pt(lidX - R1, y2),
        ...arcPoints(pt(lidX, k - R1), R1, Math.PI, Math.PI / 2, 4),
    ];
    panels.push({
        id: 'back', name: 'Back', polygon: [...backHalf, ...backHalf.map(down).reverse()],
        hinge: hinge(pt(W, y2 - R), pt(W, L - y2 + R)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same,
    });
    const backFlap = [...end.map((p) => pt(W - p.x, p.y + y2)).reverse(), pt(W + NX, y2 - NY), pt(W + NX, y2 - f.cornerFlap), pt(lidX - R1, y2 - f.cornerFlap), pt(lidX - R1, y2)];

    // Lid. Where its front flap's crease meets the slot, the lid's own board fills it.
    const lidEnd = lidX + W - t;
    const [s0, s1] = [mid - f.catchSlot / 2, mid + f.catchSlot / 2];
    const slope = Math.min(t, f.catchSlot / 4);
    const slotLine = [pt(lidEnd, s0), pt(lidEnd + k, s0 + slope), pt(lidEnd + k, s1 - slope), pt(lidEnd, s1)];
    const m = lidEnd - f.dustOffset;
    panels.push(
        { id: 'lid', name: 'Lid', polygon: [pt(lidX, k), pt(m, k), pt(lidEnd, k), ...slotLine, pt(lidEnd, L - k), pt(m, L - k), pt(lidX, L - k)], hinge: hinge(pt(lidX, k), pt(lidX, L - k)), parentId: 'back', foldAngle: 90, foldStage: STAGES.lid, ...same },
    );
    const run = f.tuck * Math.tan(f.tuckAngle * DEG);
    const frontOuter = fillet(fillet([pt(lidEnd, k), pt(lidEnd + f.tuck, k + run), pt(lidEnd + f.tuck, L - k - run), pt(lidEnd, L - k)], 2, f.tuckRadius, 12), 1, f.tuckRadius, 12);
    panels.push({
        id: 'lid-front', name: 'Lid Front Flap', polygon: [...frontOuter, ...[...slotLine].reverse()],
        hinge: hinge(pt(lidEnd, k), pt(lidEnd, L - k)), hingeGaps: [{ a: slotLine[0], b: slotLine[3] }],
        parentId: 'lid', foldAngle: 90, foldFollow: 'tuck', foldStage: STAGES.lidFlaps, side: 'inside',
    });

    // From the lid's crease round to the flap's side, which slants by `dustAngle`.
    const slant = f.dustAngle * DEG;
    const root = arcPoints(pt(lidX, k - R2), R2, Math.PI / 2, slant, 5);
    const last = root[root.length - 1];
    const far = k - f.lidFlap;
    const lidFlap = fillet(fillet([...root, pt(last.x + (last.y - far) * Math.tan(slant), far), pt(m - f.lidFlap * Math.tan(slant), far), pt(m, k)], root.length + 1, f.dustRadius, 12), root.length, f.dustRadius, 12);

    const tab = (x: number, foot0: number, inner: number, outer: number, s: number) => {
        const tip = Math.max(1, f.lockTab - 2 * t) / 2;
        return [pt(x - foot0 / 2, inner), pt(x - tip, outer), pt(x + tip, outer), pt(x + foot0 / 2, inner)].map((p) => (s > 0 ? pt(p.x, L - p.y) : p));
    };
    const rolled = board.rim > 0;
    const lean = rolled ? Math.asin(Math.min(1, (0.2 * board.rim) / f.sideBody)) / DEG : 0;
    const together = 2 * (f.innerWall + board.rim) < L - 2;
    for (const [name, s] of [['top', -1], ['bottom', 1]] as const) {
        const at = (p: Pt) => (s > 0 ? down(p) : p);
        const Name = name === 'top' ? 'Left' : 'Right';
        const roll: [number, number] = together ? STAGES.roll : s < 0 ? [STAGES.roll[0], 0.44] : [0.44, STAGES.roll[1]];
        const line = (a: Pt, b: Pt) => hinge(at(a), at(b));
        const flat = -H - board.rim;
        const SX = f.innerSetback;
        // In paperboard the setback comes in over the first 1.5 mm.
        const start = rolled ? [pt(SX, flat)] : [pt(0, flat), pt(SX, flat - 1.5)];
        const inner = -H - board.rim - f.sideBody;
        const innerHalf = start.map(at);
        panels.push(
            {
                id: `side-${name}`, name: `${Name} Side`, polygon: [pt(0, 0), pt(0, -H), pt(W, -H), pt(W, 0)].map(at), hinge: line(pt(0, 0), pt(W, 0)), parentId: 'base', foldAngle: 90, foldStage: STAGES.sides, ...same,
                ...(rolled ? {} : { hingeGaps: centres.map((x) => ({ a: at(pt(x - f.slot / 2, 0)), b: at(pt(x + f.slot / 2, 0)) })) }),
            },
            ...(rolled ? [{
                id: `rim-${name}`, name: `${Name} Side Rim`, polygon: [pt(0, -H), pt(SX, flat), pt(W - SX, flat), pt(W, -H)].map(at), hinge: line(pt(0, -H), pt(W, -H)), parentId: `side-${name}`,
                foldAngle: 90, foldStage: roll, foldCurve: [{ at: 0.6, angle: ROLL_PRESET }, { at: 1, angle: 90 }], ...same,
            } satisfies Panel] : []),
            {
                id: `inner-${name}`, name: `${Name} Inner Side`,
                polygon: [...innerHalf, at(pt(SX, inner)), ...centres.flatMap((x) => tab(x, s < 0 ? f.lockTab : f.slot, inner, -H - board.rim - f.innerWall, s)), at(pt(W - SX, inner)), ...start.map((p) => at(pt(W - p.x, p.y))).reverse()],
                hinge: rolled ? line(pt(SX, flat), pt(W - SX, flat)) : line(pt(0, flat), pt(W, flat)), parentId: rolled ? `rim-${name}` : `side-${name}`,
                foldAngle: rolled ? 90 + lean : 180, foldStage: roll, side: 'inside',
                ...(rolled ? { foldCurve: [{ at: 0.6, angle: 180 - ROLL_PRESET }, { at: 1, angle: 90 + lean }] } : {}),
            },
            { id: `corner-front-${name}`, name: `Front Corner Flap ${Name}`, polygon: frontFlap.map(at), hinge: line(pt(-R, y1), pt(top, y1)), parentId: 'front', foldAngle: 90, foldStage: STAGES.corners, side: 'inside' },
            { id: `corner-back-${name}`, name: `Back Corner Flap ${Name}`, polygon: backFlap.map(at), hinge: line(pt(W + R, y2), pt(lidX - R1, y2)), parentId: 'back', foldAngle: 90, foldStage: STAGES.corners, side: 'inside' },
            { id: `lid-side-${name}`, name: `Lid Side Flap ${Name}`, polygon: lidFlap.map(at), hinge: line(pt(lidX, k), pt(m, k)), parentId: 'lid', foldAngle: 90, foldStage: STAGES.lidFlaps, side: 'inside' },
        );
    }
    return panels;
}

/**
 * Folding display box (Pacdora 150022, from Hassan's own .ai of its 300 × 200 × 60 mm sheet in 0.5 mm board;
 * docs/pacdora-reverse-engineering/folding-display-150022.md). Sized crease to crease.
 */
export function generateFoldingDisplay(params: BoxParams): DielineResult {
    const { L, W, D: H, t } = dims(params);
    const f = resolveFlaps(params);
    const board = foldingDisplayBoard(t);
    const outer = 2 * t - folderRoom(t);
    const result = buildDielineResult(foldingDisplayPanels(params), {
        foldPlane: 'center',
        bleed: f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // The side walls are double with a rim between them, the front has the lid's flap behind it.
            inner: { length: round(L + outer - 2 * board.inset - 4 * t), width: round(W + outer - 3 * t), depth: round(H + outer - 2 * t) },
            knife: { length: round(L), width: round(W), depth: round(H) },
            outer: { length: round(L + outer), width: round(W + outer), depth: round(H + outer) },
            foldOffset: round(board.rim),
        },
    });
    return { ...result, heightOnLeft: true };
}
