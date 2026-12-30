import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bleedFor } from '../boardKind';
import { folderRoom } from '../flapSpecs';
import { arcPoints, pt, rect, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, fillet, hinge } from './parts';

/**
 * Tear open box (Pacdora 114090): a tray whose two ends run on into a lid each. The right one goes in under, the left
 * one shuts over it and is glued down. Two perforated lines tear its middle free; the tongue left standing there goes
 * into the slot of the lid below and shuts the box again.
 *
 *                  quarter  | back wall  |  dust
 *   [ lid ][ end ]          [ base ]        [ end ][ inner lid ]
 *                  quarter  | front wall |  dust
 *
 * From Hassan's own .ai of its 150.6 × 100.6 × 20.1 mm Manufacture sheet in 350 g white, and the measurements of 83
 * other sizes on its canvas (docs/pacdora-reverse-engineering/tear-open-114090.md). It has no Details panel there, so
 * no size of a flap can be set.
 */
const DEG = Math.PI / 180;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Down to a half millimetre. */
const half = (v: number) => Math.floor(v * 2 + 1e-9) / 2;

/** The sizes that follow the box and are not entered, in mm. */
export function tearOpenSizes(L: number, W: number, D: number, t: number) {
    /** The flap on the front and the back wall that is glued under the lids. */
    const flap = clamp(Math.round(W / 8), 10, Math.min(35, L / 2));
    /** Rounds of the lid's corners. */
    const round = W <= 50 ? 1 : W <= 150 ? 2 : 3;

    /* The tear line leaves the lid's long side at `from` and leans `angle` towards its end, a third of the way across. */
    const degrees = clamp(Math.round(Math.atan((0.4 * L) / W) / DEG), 15, 30);
    // On a short and wide box they would meet past the middle of the length: there they lean less.
    const angle = Math.min(degrees * DEG, Math.atan(L / W));
    const line = Math.round(W / 3 / Math.cos(angle));
    const rest = W / 2 - line * Math.cos(angle);
    const from = (W / 2) * Math.tan(angle) - half(rest * (Math.tan(angle) - Math.tan(angle / 2)));
    const end = pt(from - line * Math.sin(angle), line * Math.cos(angle));
    /** Creased stretches of the tear line: at both ends and twice between the three cuts. Three boards long. */
    const bridge = W <= 50 ? stepOf(t) : Math.min(3 * t, 2.5);
    const pitch = (line - 4 * bridge) / 3 + bridge;

    /* The lid's end between the two lines bows out; under 30° its corners stand off the lines' ends. */
    const off = round * Math.sin(60 * DEG - 2 * angle);
    const corner = pt(end.x + off * Math.cos(angle), end.y - off * Math.sin(angle));

    /* The tongue, on the crease between the first two bridges, and its slot. */
    const chord = Math.min(W / 5, 40);
    const tongue = Math.min(W / 20, 7.5, Math.round(rest / Math.sin(angle) / 4) / 2);
    const tenth = Math.max(5, Math.round(L / 10));
    const open = tongue / 4 < 0.5 ? tongue / 4 : half(tongue / 4);
    return {
        flap, round, angle, line, from, end, bridge, pitch, corner,
        bow: (W / 2 - corner.y) / Math.sin(angle),
        fold: from - pitch * Math.sin(angle),
        chord, tongue, open,
        /** The dust flaps on the inner lid's end wall: a tenth of the length, 5 mm or more, or the whole height where that is less. */
        dust: Math.min(D, tenth),
        dustSlope: tenth < D ? Math.tan(15 * DEG) : 0.25,
    };
}

/** What the creases step in by: the board, and never more than 1 mm (1, 1.2 and 1.5 mm give the same sheet). */
const stepOf = (t: number) => Math.min(t, 1);

const segments = (line: Pt[]) => line.slice(1).map((b, i) => ({ a: line[i], b }));

/** The slot of the tongue: a bowed side towards the end wall's far side, and two slopes to a point. `x` is that side. */
function slotOutline(x: number, y: number, c: number, depth: number, open: number): Pt[] {
    const R = (c * c + open * open) / (2 * open);
    const reach = Math.asin(Math.min(1, c / R));
    const r = open / 2;
    // The rounds at both ends touch the slopes: seen from a round's middle, where the slope leaves it.
    const [dx, dy] = [depth - r, c];
    const turn = Math.PI + Math.atan2(dy, dx) - Math.acos(r / Math.hypot(dx, dy));
    const lower = arcPoints(pt(x - r, y + c), r, 0, turn, 8);
    const bow = arcPoints(pt(x + R - open, y), R, Math.PI + reach, Math.PI - reach, 24);
    return [...bow, ...lower.slice(1), pt(x - depth, y), ...lower.slice(1).map((p) => pt(p.x, 2 * y - p.y)).reverse()];
}

/** When each piece folds, stepped through in Pacdora's 3D on 2026-12-28. */
const STAGES: Record<string, [number, number]> = {
    'dust-left-back': [0, 0.12], 'dust-left-front': [0, 0.12], 'dust-right-back': [0, 0.12], 'dust-right-front': [0, 0.12],
    'end-left': [0.08, 0.36], 'end-right': [0.08, 0.36], 'wall-back': [0.12, 0.36], 'wall-front': [0.12, 0.36],
    'flap-back': [0.36, 0.57], 'flap-front': [0.36, 0.57],
    'lid-inner': [0.57, 0.86], 'lid-outer': [0.86, 1],
};

/** Sheet frame: x 0 at the outer lid's end, y 0 on the back wall's crease, the base from there down to W. */
export function tearOpenPanels(params: BoxParams): Panel[] {
    const { L, W, D, t: board } = dims(params);
    const t = stepOf(board);
    const z = tearOpenSizes(L, W, D, board);
    const down = (p: Pt) => pt(p.x, W - p.y);
    const mid = W / 2;
    const same = { side: 'outside' as const };

    /* Outer lid. */
    const lidEnd = L - t;
    const [sin, cos] = [Math.sin(z.angle), Math.cos(z.angle)];
    const turn = z.corner.y - z.corner.x * Math.tan(z.angle);
    const edge = fillet(fillet([pt(lidEnd, 0), pt(0, 0), pt(0, turn), z.corner], 2, z.round, 12, 0.95), 1, z.round, 12, 0.95);
    const bowed = arcPoints(pt(z.corner.x + z.bow * cos, mid), z.bow, Math.PI + z.angle, Math.PI - z.angle, 32);
    const lid = [...edge, ...bowed.slice(1), ...edge.slice(0, -1).map(down).reverse()];
    const along = (d: number) => pt(z.from - d * sin, d * cos);
    const tear = [0, 1, 2, 3].flatMap((i) => [
        { cut: false, a: along(i * z.pitch), b: along(i * z.pitch + z.bridge) },
        ...(i < 3 ? [{ cut: true, a: along(i * z.pitch + z.bridge), b: along((i + 1) * z.pitch) }] : []),
    ]);
    const both = (s: { a: Pt; b: Pt }) => [{ a: s.a, b: s.b }, { a: down(s.a), b: down(s.b) }];
    const c = z.chord / 2;
    const R = (c * c + z.tongue * z.tongue) / (2 * z.tongue);
    const swing = Math.atan2(c, R - z.tongue);
    const tongue = [
        pt(z.fold - t, mid - c),
        ...arcPoints(pt(z.fold + z.tongue - R, mid), R, -swing, swing, 24),
        pt(z.fold - t, mid + c),
    ];

    /* Its end wall, and the quarter rounds on it. */
    const left = L + D + t;
    const quarterFoot = lidEnd + 3 * t;
    const quarter = [pt(quarterFoot, t), ...arcPoints(pt(left, t), D - t, Math.PI, 1.5 * Math.PI, 24).slice(1), pt(left, t)];

    /* Walls of the base, their glue flaps. */
    const right = left + L;
    const f = z.flap;
    const flap = [pt(left, -D), ...arcPoints(pt(left + f, -D), f, Math.PI, 1.5 * Math.PI, 16).slice(1), pt(right - f * Math.tan(15 * DEG), -D - f), pt(right, -D)];

    /* The inner lid's end wall, with its dust flaps, and the inner lid. */
    const wallEnd = right + D;
    const inner = wallEnd + t;
    const notch = arcPoints(pt(inner, t), t, Math.PI, Math.PI / 2, 4);
    const dust = [pt(right, t), pt(right, t - z.dust), pt(wallEnd - z.dust * z.dustSlope, t - z.dust), pt(wallEnd, t)];
    const slotX = inner + z.fold + 2 * t;

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(left, 0, L, W), foldAngle: 0, ...same },
        { id: 'end-left', name: 'Outer Lid End', polygon: [pt(lidEnd, 0), pt(quarterFoot, t), pt(left, t), pt(left, W - t), pt(quarterFoot, W - t), pt(lidEnd, W)], hinge: hinge(pt(left, t), pt(left, W - t)), parentId: 'base', foldAngle: 90, ...same },
        {
            id: 'lid-outer', name: 'Outer Lid', polygon: lid, hinge: hinge(pt(lidEnd, 0), pt(lidEnd, W)), parentId: 'end-left', foldAngle: 90, ...same,
            creases: [...tear.filter((s) => !s.cut).flatMap(both), ...both({ a: along(z.pitch), b: pt(z.fold, mid - c) }).map((s) => ({ a: pt(z.fold, s.a.y), b: s.b }))],
            slits: [...tear.filter((s) => s.cut).flatMap(both), ...segments(tongue)],
        },
        {
            id: 'end-right', name: 'Inner Lid End', polygon: [pt(right, t), ...notch, ...notch.map(down).reverse(), pt(right, W - t)],
            hinge: hinge(pt(right, t), pt(right, W - t)), parentId: 'base', foldAngle: 90, ...same,
        },
        {
            id: 'lid-inner', name: 'Inner Lid', polygon: rect(inner, 2 * t, L - f, W - 4 * t), hinge: hinge(pt(inner, 2 * t), pt(inner, W - 2 * t)), parentId: 'end-right', foldAngle: 90, ...same,
            holes: [slotOutline(slotX, mid, c, z.tongue, z.open)],
        },
    ];
    for (const [id, name, at] of [['back', 'Back', (p: Pt) => p], ['front', 'Front', down]] as const) {
        const line = (a: Pt, b: Pt) => hinge(at(a), at(b));
        panels.push(
            { id: `wall-${id}`, name: `${name} Wall`, polygon: rect(left, -D, L, D).map(at), hinge: line(pt(left, 0), pt(right, 0)), parentId: 'base', foldAngle: 90, ...same },
            { id: `flap-${id}`, name: `${name} Top Flap`, polygon: flap.map(at), hinge: line(pt(left, -D), pt(right, -D)), parentId: `wall-${id}`, foldAngle: 90, side: 'inside' },
            { id: `dust-left-${id}`, name: `${name} Dust Flap, Outer Lid`, polygon: quarter.map(at), hinge: line(pt(quarterFoot, t), pt(left, t)), parentId: 'end-left', foldAngle: 90, side: 'inside' },
            { id: `dust-right-${id}`, name: `${name} Dust Flap, Inner Lid`, polygon: dust.map(at), hinge: line(pt(right, t), pt(wallEnd, t)), parentId: 'end-right', foldAngle: 90, side: 'inside' },
        );
    }
    for (const p of panels) {
        if (STAGES[p.id]) p.foldStage = [...STAGES[p.id]];
        if (signedArea(p.polygon) < 0) p.polygon.reverse();
    }
    return panels;
}

export function generateTearOpen(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const room = folderRoom(t);
    const inside = D - room + stepOf(t);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return buildDielineResult(tearOpenPanels(params), {
        bleed: bleedFor(params, t),
        bleedGlue: true,
        sizes: {
            // As Pacdora's Info gives them: 150 × 100 × 20 mm inside, 151 × 101 × 21.5 mm outside at 0.5 mm.
            inner: size(L - room, W - room, inside),
            knife: size(L, W, D),
            outer: size(L - room + 2 * t, W - room + 2 * t, inside + 2 * t + stepOf(t)),
            foldOffset: 0,
        },
    });
}
