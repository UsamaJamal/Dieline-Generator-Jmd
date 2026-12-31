import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { hinge } from './parts';
import { resolveFlaps } from '../flaps';
import { fefco0471Mailer156000Details, fefco0471Mailer156000Sizes } from './fefco0471Mailer156000Profile';
import { curveTurn, rollStages } from './rollTogether';
import { fefco0471Drawing, type Fefco0471Drawing as Drawing } from './fefco0471Drawing';

/**
 * FEFCO 0471, flip top polygonal mailer: Pacdora dieline 156000 (165 × 102 × 83.5 mm Manufacture default,
 * 1.5 mm E-flute).
 *
 *                 [ear][  lid front flap  ][ear]
 *      [inner wall]    [       lid        ]    [inner wall]
 *      [   rim    ]    [                  ]    [   rim    ]
 *      [side wall ][       back wall       ][ side wall ]
 *      [floor flap]    [       base       ]    [floor flap]
 *          [front flap][    front wall    ][front flap]
 *
 * A one-sheet mailer with a hinged lid. The back wall stands up and its two side walls fold forward along the
 * base, their floor flaps on it; the front wall stands up with its side flaps along the side walls, and each side
 * wall rolls over them, its tab dropping into the slot on its floor flap's crease. The lid then comes down, its
 * front flap outside the front wall and its ears in beside the side walls.
 *
 * Every line is drawn by rule from the size and the board (fefco0471Drawing).
 * See docs/pacdora-reverse-engineering/fefco-0471-156000.md.
 */

function ring(points: Pt[]) {
    const out = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');

/**
 * Fold progress, in the order of Pacdora's 3D view (28 December 2026, at the default size and 400 x 250 x 100): the
 * floor flaps turned up on the flat sheet, the back wall, its side walls forward along the base, the front wall's side
 * flaps turned up, the front wall, both side walls rolled over together (on paperboard followed by their tabs), the lid down level (three quarters of the way, its ears still out sideways), the ears
 * turned down and then the front flap, which swings them in through the front.
 */
type Steps = Record<'floors' | 'back' | 'sides' | 'frontFlaps' | 'front' | 'rollLeft' | 'rollRight' | 'tabLeft' | 'tabRight' | 'lid', [number, number]>;
const ROLL: [number, number] = [.45, .62];
const TOGETHER: Omit<Steps, 'rollLeft' | 'rollRight'> = {
    floors: [0, .06], back: [.05, .15], sides: [.14, .24], frontFlaps: [.24, .32], front: [.32, .43], tabLeft: [.62, .64], tabRight: [.62, .64], lid: [.64, .75],
};
/**
 * A box about as long as it is high (it is never drawn shorter) has no room for two walls in the air at once: one after
 * the other, led over as `ledOver` says (ours; at the length equal to the height Pacdora's 3D was not looked at).
 */
const ONE_BY_ONE: Steps = {
    floors: [0, .06], back: [.06, .16], sides: [.16, .27], frontFlaps: [.27, .32], front: [.32, .4],
    rollLeft: [.4, .47], rollRight: [.47, .54], tabLeft: [.47, .5], tabRight: [.54, .57], lid: [.57, .75],
};
const EARS: [number, number] = [.75, .82];
const TUCK: [number, number] = [.82, 1];

const DEG = Math.PI / 180;
const smooth = (u: number) => {
    const c = Math.max(0, Math.min(1, u));
    return c * c * (3 - 2 * c);
};
/** Rolling a wall over: rim and inner wall turn together until the inner wall hangs straight down, then the rim finishes its turn. */
const ROLL_PRESET = 70;

/** A fold that follows a motion: its angle at each point of the slider between `from` and `to`, sampled every 0.005 of it or finer. */
function motion([from, to]: [number, number], angle: (progress: number) => number, every = .005): Pick<Panel, 'foldStage' | 'foldCurve' | 'foldCurveEase'> {
    const steps = Math.max(8, Math.round((to - from) / every));
    return {
        foldStage: [from, to],
        foldCurve: Array.from({ length: steps }, (_, i) => ({ at: smooth((i + 1) / steps), angle: angle(from + (to - from) * (i + 1) / steps) })),
        foldCurveEase: 'linear',
    };
}

const within01 = ([from, to]: [number, number], progress: number) => Math.max(0, Math.min(1, (progress - from) / (to - from)));

/**
 * A side wall led over where the box is only just as wide as its inner wall is long: the rim leans out while the inner
 * wall comes level, and comes in over the wall's top only as fast as keeps the inner wall's end `room` or less from the
 * wall. The last quarter is the ordinary one: the inner wall hangs straight down and the rim finishes its turn.
 * Returns the turn of the rim on the wall and of the inner wall on the rim (degrees) at a share 0..1 of the fold.
 */
function ledOver(rim: number, inner: number, room: number, lean: number) {
    const OUT = -80, HANGS = .75;
    return (share: number): [number, number] => {
        const way = 180 * Math.min(1, share / HANGS);
        if (way >= 180) {
            const last = smooth((share - HANGS) / (1 - HANGS)), turn = ROLL_PRESET + (90 - ROLL_PRESET) * last;
            return [turn, 180 + lean * last - turn];
        }
        // As far in as the end allows, but never faster than would reach its preset as the inner wall comes to hang.
        const free = (room - .3 - inner * Math.sin(way * DEG)) / rim;
        const most = way < 90 ? OUT * smooth(way / 75) : OUT + (ROLL_PRESET - OUT) * smooth((way - 90) / 75);
        const turn = way < 90 ? most : Math.min(most, Math.max(OUT, Math.asin(Math.max(-1, Math.min(1, free))) / DEG));
        return [turn, way - turn];
    };
}

/**
 * How far (mm) the lid's front edge must rise for an ear to swing in over the floor flap, with the front flap turned
 * `turn` degrees down. The ear is as deep as the box and rounded, so half way in it reaches a few thousandths of the
 * height further from its crease than it does once it hangs straight: nothing to see on a small box, 2.5 mm at a metre.
 * It must also pass under the wall's rim, so the lid rises no more than it has to: SLACK is left to the board, which is
 * drawn without its thickness here.
 */
const SLACK = .4;
function earLift(ear: readonly (readonly [along: number, out: number])[], H: number, floor: number, turn: number): number {
    const [sin, cos] = [Math.sin(turn * DEG), Math.cos(turn * DEG)];
    let low = Infinity;
    // Only what is already inside the front wall is over the floor.
    for (const [along, out] of ear) if (along * cos < out * sin) low = Math.min(low, H - along * sin - out * cos);
    return Math.max(0, floor - low - SLACK);
}

type Part = {
    id: string; name: string; score?: [string, string?]; root?: 'left' | 'right'; parent?: string;
    angle?: number; stage?: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve'];
    moves?: ReturnType<typeof motion>;
};

function parts(d: Drawing, H: number): Part[] {
    const { flute, slot, t, tabHigh } = d.board;
    const body = H - t - 2 * d.rules.secondOffset;
    // The inner wall stands with its tab in the slot: on flute a fifth of the rim back towards the outer wall,
    // on paperboard, which has no rim, leaning from the top crease to the slot.
    const lean = Math.asin(Math.min(1, (flute ? .2 : 1) * slot / body)) / DEG;
    const within = ([from, to]: [number, number], progress: number) => smooth((progress - from) / (to - from));
    // Each side wall in section, from its top crease to its free end.
    const y = (id: string) => d.scores[id][1], reach = (id: string, from: number) => Math.max(...d.faces[id].map(q => Math.abs(q.y - from)));
    const rimCurve = [{ at: .6, angle: ROLL_PRESET }, { at: 1, angle: 90 }];
    const innerCurve = [{ at: .6, angle: 180 - ROLL_PRESET }, { at: 1, angle: 90 + lean }];
    const roll = rollStages(ROLL, {
        gap: Math.abs(d.scores['back-right'][0] - d.scores['back-left'][0]), clear: t + .5,
        rim: flute ? Math.abs(y('rim-left') - y('wall-top-left')) : 0,
        inner: reach('inner-left', y(flute ? 'rim-left' : 'wall-top-left')),
        tab: flute ? 0 : reach('tab-left', d.tabRoots.left[1]),
        turn: share => flute ? [curveTurn(rimCurve, share), curveTurn(innerCurve, share)] : [0, (180 - lean) * share],
    });
    const steps: Steps = roll.clear ? { ...TOGETHER, rollLeft: roll.left, rollRight: roll.right } : ONE_BY_ONE;
    // Clear of what stands on the other side: that wall's own inner half, once it is down, and its front flap before.
    const across = (from: string, to: string) => Math.abs(d.scores[to][0] - d.scores[from][0]);
    const rimWide = flute ? Math.abs(y('rim-left') - y('wall-top-left')) : 0;
    const led = !flute || roll.clear ? null : ledOver(
        rimWide, reach('inner-left', y('rim-left')), Math.min(across('back-left', 'back-right') - rimWide, across('back-left', 'front-right')), lean);
    // The lid gives way upwards while its front flap swings the ears in, by what they need to pass over the floor flaps.
    const ear = d.faces['ear-left'].map(q => [Math.abs(q.y - y('lid-front')), Math.abs(q.x - d.scores['ear-left'][0])] as const);
    const eased = (progress: number) => Math.atan2(earLift(ear, H, t, 90 * within(TUCK, progress)), reach('lid', y('lid'))) / DEG;
    const out: Part[] = [
        { id: 'base', name: 'Base' },
        { id: 'back', name: 'Back Wall', score: ['base-back'], parent: 'base', stage: steps.back },
        { id: 'front', name: 'Front Wall', score: ['base-front'], parent: 'base', stage: steps.front },
        { id: 'lid', name: 'Lid', score: ['lid'], parent: 'back', moves: motion([steps.lid[0], 1], p => 90 * within(steps.lid, p) - (p > TUCK[0] ? eased(p) : 0), .002) },
        { id: 'lid-front', name: 'Lid Front Flap', score: ['lid-front'], parent: 'lid', stage: TUCK },
    ];
    for (const [s, S] of [['left', 'Left'], ['right', 'Right']] as const) {
        const [rolls, tabs] = s === 'left' ? [steps.rollLeft, steps.tabLeft] : [steps.rollRight, steps.tabRight];
        out.push({ id: `ear-${s}`, name: `Lid Ear ${S}`, score: [`ear-${s}`], parent: 'lid-front', stage: EARS, side: 'inside' });
        out.push({ id: `front-flap-${s}`, name: `Front Side Flap ${S}`, score: [`front-${s}`], parent: 'front', stage: steps.frontFlaps, side: 'inside' });
        out.push({ id: `wall-${s}`, name: `Side Wall ${S}`, score: [`back-${s}`], parent: 'back', stage: steps.sides });
        out.push({ id: `floor-${s}`, name: `Floor Flap ${S}`, score: [`wall-foot-${s}-1`, `wall-foot-${s}-2`], parent: `wall-${s}`, stage: steps.floors, side: 'inside' });
        if (flute) {
            out.push({
                id: `rim-${s}`, name: `Side Wall ${S} Rim`, score: [`wall-top-${s}`], parent: `wall-${s}`, stage: rolls,
                ...(led ? { moves: motion(rolls, p => led(within01(rolls, p))[0], .001) } : { curve: rimCurve }),
            });
            out.push({
                id: `inner-${s}`, name: `Side Wall ${S} Inner`, score: [`rim-${s}`], parent: `rim-${s}`, angle: 90 + lean, stage: rolls, side: 'inside',
                ...(led ? { moves: motion(rolls, p => led(within01(rolls, p))[1], .001) } : { curve: innerCurve }),
            });
            continue;
        }
        out.push({ id: `inner-${s}`, name: `Side Wall ${S} Inner`, score: [`wall-top-${s}`], parent: `wall-${s}`, angle: 180 - lean, stage: rolls, side: 'inside' });
        // One crease only: the wall cannot come down on its slot from above. Its tab is bent back while it is turned
        // over, and let into the slot once it stands. A tab longer than the two boards under the wall's end (the floor
        // flap and its own) stays bent as far as it must to stand on the base.
        const room = H - t - body * Math.cos(lean * DEG);
        const stays = Math.acos(Math.max(0, Math.min(1, room / tabHigh))) / DEG;
        const bent = motion([steps.sides[0], tabs[1]], p => -90 * within(steps.sides, p) + (90 - stays) * within(tabs, p));
        out.push({ id: `tab-${s}`, name: `Side Wall ${S} Tab`, root: s, parent: `inner-${s}`, angle: 0, side: 'inside', moves: bent });
    }
    return out;
}

function sheet(d: Drawing, bleed: number, H: number): DielineResult {
    const face = (id: string) => ring(d.faces[id].map(p => pt(p.x, p.y)));
    // A crease drawn in two stretches (either side of a slot) is one hinge, from the start of the first to the end of the second.
    const score = (from: string, to?: string) => {
        const [x, y, u, v] = d.scores[from], far = to ? d.scores[to] : undefined;
        return hinge(pt(x, y), far ? pt(far[2], far[3]) : pt(u, v));
    };
    const panels = parts(d, H).map((part): Panel => {
        const panel: Panel = { id: part.id, name: part.name, polygon: face(part.id), foldAngle: part.parent ? part.angle ?? 90 : 0, side: part.side ?? 'outside' };
        if (part.parent) panel.parentId = part.parent;
        if (part.stage) panel.foldStage = part.stage;
        if (part.score) panel.hinge = score(...part.score);
        else if (part.root) {
            const [x, y, u, v] = d.tabRoots[part.root];
            panel.hinge = hinge(pt(x, y), pt(u, v));
        }
        if (part.curve) panel.foldCurve = part.curve;
        if (part.moves) Object.assign(panel, part.moves);
        return panel;
    });
    for (const s of ['left', 'right'] as const) {
        // The floor flap's crease has no line where the slot is cut.
        const [, , x1, y] = d.scores[`wall-foot-${s}-1`], [x2] = d.scores[`wall-foot-${s}-2`];
        panels.find(p => p.id === `floor-${s}`)!.hingeGaps = [hinge(pt(x1, y), pt(x2, y))];
    }

    const faces = panels.map(p => p.polygon);
    const bleedPath = bleed <= 0 ? '' : polygonsToPath(d.printEdge(bleed));
    return {
        panels,
        cutPath: [polygonsToPath(d.cut), ...d.openCut.map(openPath)].join(' '),
        creasePaths: Object.values(d.scores).map(([x, y, u, v]) => openPath([pt(x, y), pt(u, v)])),
        safePath: polygonsToPath(offset(faces, -SAFE_MM)), bleed, bleedPath, dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
    };
}

/** The drawing of this box, and the bleed its customer has set in the Details panel. */
export function fefco0471Sheet(params: BoxParams): { drawing: Drawing; bleed: number } {
    const { L, W, H, board, rules } = fefco0471Mailer156000Details(params);
    return { drawing: fefco0471Drawing(L, W, H, board, rules), bleed: resolveFlaps(params).bleed };
}

export function generateFefco0471(params: BoxParams): DielineResult {
    const { L, W, H, board } = fefco0471Mailer156000Details(params);
    const { drawing, bleed } = fefco0471Sheet(params);
    return { ...sheet(drawing, bleed, H), sizes: fefco0471Mailer156000Sizes(L, W, H, board) };
}
