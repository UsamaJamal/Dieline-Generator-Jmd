import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { distance, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { hinge } from './parts';
import { resolveFlaps } from '../flaps';
import { slideSquareGift16302001Size, slideSquareGift16302001Sizes } from './slideSquareGift16302001Profile';
import { FAN_PETALS, slideSquareGiftDrawing, type SlideSquareGiftDrawing as Drawing } from './slideSquareGiftDrawing';

/**
 * Slide square gift box, Pacdora dieline 16302001 (100 × 100 × 100 mm Manufacture default, 350 g white paperboard).
 *
 * Two loose pieces on one sheet. The cross-shaped piece folds into a square tub with double walls: the side walls
 * stand up with their dust flaps turned in, the end walls stand up outside those, and every wall rolls over and
 * down inside, its tongue on the floor. Turned over, it is the lid (Pacdora's 3D view, 25 December 2026; its panels
 * keep the ids `tray-...` they were first given). The scalloped piece is the box under it: a floor with four walls,
 * each ending in two round petals that stand upright under the lid, and at every corner a quarter-circle fan that
 * folds in between two walls. With the lid off, its walls fall open like a flower.
 *
 * Every line is drawn by rule from the size and the board (slideSquareGiftDrawing).
 * See docs/pacdora-reverse-engineering/slide-square-gift-16302001.md.
 */

function ring(points: Pt[]) {
    const out = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');

/** The two pieces, as the 3D view and the editor name them. */
export const SLIDE_SQUARE_GIFT_PARTS = ['tray', 'insert'] as const;

/**
 * Fold progress of the scalloped piece: its walls stand up while each corner fan pleats in between its two walls, the
 * pleats lie down on the walls, the fans' petals turn in, then the walls' petals close flat over the top. The 3D view
 * stops before that last step: under the lid the walls' petals stand upright (slideSquareGiftAssembly).
 */
export const SLIDE_SQUARE_GIFT_STEPS = {
    walls: [0, 0.45] as [number, number],
    fans: [0.45, 0.6] as [number, number],
    fanPetals: [0.62, 0.8] as [number, number],
    petals: [0.8, 1] as [number, number],
};
/**
 * The lid (the cross-shaped piece) is folded before it goes on: side walls up and their dust flaps round the corners, end
 * walls up outside those, every tongue and side flap turned on its inner wall, then the inner walls rolled over and
 * down one at a time (two at once would meet over the floor), the ends before the sides.
 */
const TRAY_STEPS = {
    sides: [0, 0.15] as [number, number],
    dust: [0.15, 0.25] as [number, number],
    ends: [0.25, 0.4] as [number, number],
    tuck: [0.4, 0.5] as [number, number],
    roll: { top: [0.5, 0.62], bottom: [0.62, 0.74], right: [0.76, 0.88], left: [0.88, 1] } as Record<string, [number, number]>,
};

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

type V3 = [number, number, number];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a: V3, ka: number, b: V3, kb: number): V3 => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
const unit = (a: V3): V3 => mix(a, 1 / Math.hypot(...a), a, 0);

/**
 * How a corner fan pleats while its two walls stand at `wallDeg` (0 flat, 90 upright): the turn of its first piece on
 * the wall, and of its second piece on the first (degrees; the other two pieces are their mirror images). The fan's
 * middle crease stays in the upright plane through the corner that halves it, as near the walls' edges as it can be,
 * and each half folds once on its own crease, into the box. Flat it is 0 and 0; with the walls upright the fan is a
 * pleat four pieces thick standing on the corner's diagonal: 135 and -180.
 */
export function fanFold(wallDeg: number): { outer: number; inner: number } {
    const w = (wallDeg * Math.PI) / 180, [c, s] = [Math.cos(w), Math.sin(w)];
    const piece = Math.PI / (2 * FAN_PETALS);
    // Floor corner at the origin, z up, the box over x < 0, y < 0. This wall's edge, the middle crease, and the way into the box.
    const edge: V3 = [c, 0, s], middle = unit([c / 2, c / 2, s]), into = unit([-s, -s, c]);
    const between = unit(mix(edge, 1, middle, 1)), spread = Math.acos(Math.min(1, dot(edge, middle)));
    const lift = Math.acos(Math.min(1, Math.cos(piece) / Math.cos(spread / 2)));
    const crease = mix(between, Math.cos(lift), into, Math.sin(lift));
    // The first piece's turn on the wall: from the wall's own plane (on past its edge) towards the inside.
    const inside: V3 = [-s, 0, c], on: V3 = [0, 1, 0];
    const lean = unit(mix(crease, 1, edge, -dot(crease, edge)));
    const outer = Math.atan2(dot(lean, inside), dot(lean, on));
    // The second piece's turn on the first, the same way round.
    const face = mix(inside, Math.cos(outer), on, -Math.sin(outer));
    const flat = unit(mix(edge, -1, crease, dot(edge, crease)));
    const rest = mix(middle, 1, crease, -dot(middle, crease)), size = Math.hypot(...rest);
    const inner = size < 1e-9 ? 0 : -Math.abs(Math.atan2(dot(rest, face) / size, dot(rest, flat) / size));
    return { outer: (outer * 180) / Math.PI, inner: (inner * 180) / Math.PI };
}

/** A fan piece's turn over its own share of the fold: pleating while the walls rise, then lying down to `turn`. */
function fanCurve(outer: boolean, turn: number): { at: number; angle: number }[] {
    // 64 points: one of them is where the walls stand (0.75 of the way, eased 54 / 64), so the pleat is square there.
    const { walls, fans } = SLIDE_SQUARE_GIFT_STEPS, POINTS = 64;
    const smooth = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
    return Array.from({ length: POINTS }, (_, i) => {
        const at = (i + 1) / POINTS;
        // Where the slider is when this piece is `at` through its own share (the share eases in and out), and the walls then.
        const progress = fans[1] * (0.5 - Math.sin(Math.asin(1 - 2 * at) / 3));
        const pleat = fanFold(90 * smooth((progress - walls[0]) / (walls[1] - walls[0])));
        const down = smooth((progress - fans[0]) / (fans[1] - fans[0]));
        return { at, angle: outer ? pleat.outer + (turn - 135) * down : pleat.inner };
    });
}

function panelsOf(d: Drawing): Panel[] {
    const face = (id: string) => ring(d.faces[id].map(p => pt(p.x, p.y)));
    const score = (id: string) => {
        const [x, y, u, v] = d.scores[id];
        return hinge(pt(x, y), pt(u, v));
    };
    const panels: Panel[] = [];
    const add = (id: string, name: string, part: Panel['part'], polygon: Pt[], fold?: Partial<Panel>) => {
        panels.push({ id, name, polygon, foldAngle: 0, side: 'outside', part, ...fold });
    };

    /* The tray. */
    add('tray-floor', 'Lid Top', 'tray', face('tray-floor'));
    for (const [side, Side] of [['right', 'Right'], ['left', 'Left']] as const) {
        const id = `tray-${side}`;
        add(id, `Lid ${Side} Wall`, 'tray', face(id), { parentId: 'tray-floor', hinge: score(id), foldAngle: 90, foldStage: TRAY_STEPS.sides });
        for (const [key, name] of [['dust-a', 'Dust Flap A'], ['dust-b', 'Dust Flap B']] as const) {
            add(`${id}-${key}`, `Lid ${Side} ${name}`, 'tray', face(`${id}-${key}`), { parentId: id, hinge: score(`${id}-${key}`), foldAngle: 90, foldStage: TRAY_STEPS.dust, side: 'inside' });
        }
        add(`${id}-inner`, `Lid ${Side} Inner Wall`, 'tray', face(`${id}-inner`), { parentId: id, hinge: score(`${id}-inner`), foldAngle: 180, foldStage: TRAY_STEPS.roll[side], side: 'inside' });
        // Down the inside of the wall, the tongue lies on the floor: it turns the other way, before its wall rolls over.
        add(`${id}-tongue`, `Lid ${Side} Tongue`, 'tray', face(`${id}-tongue`), { parentId: `${id}-inner`, hinge: score(`${id}-tongue`), foldAngle: -90, foldStage: TRAY_STEPS.tuck, side: 'inside' });
    }
    for (const [side, Side] of [['top', 'Top'], ['bottom', 'Bottom']] as const) {
        const id = `tray-${side}`;
        add(id, `Lid ${Side} Wall`, 'tray', face(id), { parentId: 'tray-floor', hinge: score(id), foldAngle: 90, foldStage: TRAY_STEPS.ends });
        add(`${id}-inner`, `Lid ${Side} Inner Wall`, 'tray', face(`${id}-inner`), { parentId: id, hinge: score(`${id}-inner`), foldAngle: 180, foldStage: TRAY_STEPS.roll[side], side: 'inside' });
        add(`${id}-tongue`, `Lid ${Side} Tongue`, 'tray', face(`${id}-tongue`), { parentId: `${id}-inner`, hinge: score(`${id}-tongue`), foldAngle: -90, foldStage: TRAY_STEPS.tuck, side: 'inside' });
        // The inner wall's side flaps turn in along the side walls, under those walls' inner halves.
        for (const [key, name] of [['flap-left', 'Left Flap'], ['flap-right', 'Right Flap']] as const) {
            add(`${id}-${key}`, `Lid ${Side} ${name}`, 'tray', face(`${id}-${key}`), { parentId: `${id}-inner`, hinge: score(`${id}-${key}`), foldAngle: -90, foldStage: TRAY_STEPS.tuck, side: 'inside' });
        }
    }

    /* The scalloped piece. */
    const { walls, fans, fanPetals, petals } = SLIDE_SQUARE_GIFT_STEPS;
    add('floor', 'Floor', 'insert', face('floor'));
    SIDES.forEach((side) => {
        const Side = side[0].toUpperCase() + side.slice(1);
        const id = `wall-${side}`;
        // A wall's face is [floor corner, petal start, first petal…, second petal…, floor corner]: its two petals are
        // one face with it and turn in on the line across their feet.
        const points = d.faces[id].map(p => pt(p.x, p.y)), last = points.length - 2;
        const half = pt((points[1].x + points[last].x) / 2, (points[1].y + points[last].y) / 2);
        const middle = points.findIndex(q => distance(q, half) < 1e-6);
        add(id, `${Side} Wall`, 'insert', ring([points[0], points[1], points[last], points[last + 1]]), { parentId: 'floor', hinge: score(id), foldAngle: 90, foldStage: walls });
        [[1, middle], [middle, last]].forEach(([from, to], k) => {
            add(`${id}-petal-${k + 1}`, `${Side} Wall Petal ${k + 1}`, 'insert', ring(points.slice(from, to + 1)), {
                parentId: id, hinge: hinge(points[from], points[to]), hingeKind: 'bend', faceOf: id,
                foldAngle: 90, foldStage: petals,
            });
        });
    });
    SIDES.forEach((side, n) => {
        const Side = side[0].toUpperCase() + side.slice(1);
        const next = SIDES[(n + 1) % 4];
        // The fan between this wall and the next. Its first piece hangs on this wall and its last on the next; the two
        // in between hang on those, and meet on the middle crease. It pleats as the walls rise (fanCurve), then the
        // whole pleat lies flat on this wall.
        for (let k = 1; k <= FAN_PETALS; k++) {
            const id = `fan-${side}-${k}`, first = k <= FAN_PETALS / 2;
            const outer = k === 1 || k === FAN_PETALS;
            const points = d.faces[id].map(p => pt(p.x, p.y));
            const turn = outer ? (first ? 180 : 90) : -180;
            const fold: Partial<Panel> = {
                ...(outer
                    ? { parentId: `wall-${first ? side : next}`, hinge: score(`fan-${side}-${first ? 0 : FAN_PETALS}`) }
                    : { parentId: `fan-${side}-${first ? k - 1 : k + 1}`, hinge: score(`fan-${side}-${first ? k - 1 : k}`) }),
                foldAngle: turn, foldCurve: fanCurve(outer, turn), foldCurveEase: 'linear', foldStage: [walls[0], fans[1]], side: 'inside',
            };
            if (!outer) fold.joinedEdges = [score(`fan-${side}-${FAN_PETALS / 2}`)];
            // Its petal would stand above the folded box: it turns in with the wall's petals, on the line across its foot.
            add(id, `${Side} Fan ${k}`, 'insert', ring([points[0], points[1], points.at(-1)!]), fold);
            add(`${id}-petal`, `${Side} Fan ${k} Petal`, 'insert', ring(points.slice(1)), {
                parentId: id, hinge: hinge(points[1], points.at(-1)!), hingeKind: 'bend', faceOf: id,
                foldAngle: k % 2 ? -90 : 90, foldStage: fanPetals, side: 'inside',
            });
        }
    });
    return panels;
}

/** The lines of one piece alone, moved so its own outline starts at (0, 0): what its own print file is drawn from. */
function pieceLines(d: Drawing, piece: number, edge: Pt[][]) {
    const outline = d.cut[piece];
    const dx = -Math.min(...outline.map(q => q.x)), dy = -Math.min(...outline.map(q => q.y));
    const move = (q: Pt) => pt(q.x + dx, q.y + dy);
    const own = (name: string) => (piece === 1) === name.startsWith('tray-');
    return {
        cutPath: polygonsToPath([outline.map(move)]),
        creasePaths: Object.entries(d.scores).filter(([name]) => own(name)).map(([, [x, y, u, v]]) => openPath([move(pt(x, y)), move(pt(u, v))])),
        bleedPath: edge.length ? polygonsToPath([edge[piece].map(move)]) : '',
    };
}

function sheet(d: Drawing, bleed: number): DielineResult {
    const edge = bleed > 0 ? d.printEdge(bleed) : [];
    return {
        panels: panelsOf(d),
        cutPath: polygonsToPath(d.cut),
        creasePaths: Object.values(d.scores).map(([x, y, u, v]) => openPath([pt(x, y), pt(u, v)])),
        safePath: polygonsToPath(d.keepInside(SAFE_MM)), bleed, bleedPath: polygonsToPath(edge), dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
        parts: [...SLIDE_SQUARE_GIFT_PARTS],
        partPaths: { tray: pieceLines(d, 1, edge), insert: pieceLines(d, 0, edge) },
        combinedSheet: true,
    };
}

export function generateSlideSquareGift(params: BoxParams): DielineResult {
    // The box is square and its height lies between its length and twice that: Pacdora draws any other size as the nearest it allows.
    const { L, H, t } = slideSquareGift16302001Size(params);
    const drawing = slideSquareGiftDrawing(L, H, t);
    return { ...sheet(drawing, resolveFlaps(params).bleed), sizes: slideSquareGift16302001Sizes(L, H) };
}
