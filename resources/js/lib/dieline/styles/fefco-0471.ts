import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { hinge } from './parts';
import { resolveFlaps } from '../flaps';
import { fefco0471Mailer156000Details, fefco0471Mailer156000Sizes } from './fefco0471Mailer156000Profile';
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
 * Fold progress: the floor flaps turned up on the flat sheet, the back wall, its side walls forward along the base,
 * the front wall's side flaps turned up, the front wall, one side wall rolled over and then the other (on paperboard
 * each followed by its tab), the lid down level (three quarters of the way, its ears still out sideways), the ears
 * turned down and then the front flap, which swings them in through the front.
 */
const FLOORS: [number, number] = [0, .06];
const BACK: [number, number] = [.06, .16];
const SIDES: [number, number] = [.16, .27];
const FRONT_FLAPS: [number, number] = [.27, .32];
const FRONT: [number, number] = [.32, .4];
const ROLL: Record<'left' | 'right', [number, number]> = { left: [.4, .47], right: [.47, .54] };
const TABS: Record<'left' | 'right', [number, number]> = { left: [.47, .5], right: [.54, .57] };
const LID: [number, number] = [.57, .75];
const EARS: [number, number] = [.75, .82];
const TUCK: [number, number] = [.82, 1];

const DEG = Math.PI / 180;
const smooth = (u: number) => {
    const c = Math.max(0, Math.min(1, u));
    return c * c * (3 - 2 * c);
};
/** Rolling a wall over: rim and inner wall turn together until the inner wall hangs straight down, then the rim finishes its turn. */
const ROLL_PRESET = 70;

/** A fold that follows a motion: its angle at each point of the slider between `from` and `to`, sampled every 0.005 of it. */
function motion([from, to]: [number, number], angle: (progress: number) => number): Pick<Panel, 'foldStage' | 'foldCurve' | 'foldCurveEase'> {
    const steps = Math.max(8, Math.round((to - from) / .005));
    return {
        foldStage: [from, to],
        foldCurve: Array.from({ length: steps }, (_, i) => ({ at: smooth((i + 1) / steps), angle: angle(from + (to - from) * (i + 1) / steps) })),
        foldCurveEase: 'linear',
    };
}

type Part = {
    id: string; name: string; score?: [string, string?]; root?: 'left' | 'right'; parent?: string;
    angle?: number; stage?: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve'];
    moves?: ReturnType<typeof motion>;
};

function parts(d: Drawing, H: number): Part[] {
    const { flute, slot, t, tabHigh } = d.board;
    const body = H - 3 * t;
    // The inner wall stands with its tab in the slot: on flute a fifth of the rim back towards the outer wall,
    // on paperboard, which has no rim, leaning from the top crease to the slot.
    const lean = Math.asin(Math.min(1, (flute ? .2 : 1) * slot / body)) / DEG;
    const within = ([from, to]: [number, number], progress: number) => smooth((progress - from) / (to - from));
    const out: Part[] = [
        { id: 'base', name: 'Base' },
        { id: 'back', name: 'Back Wall', score: ['base-back'], parent: 'base', stage: BACK },
        { id: 'front', name: 'Front Wall', score: ['base-front'], parent: 'base', stage: FRONT },
        { id: 'lid', name: 'Lid', score: ['lid'], parent: 'back', stage: LID },
        { id: 'lid-front', name: 'Lid Front Flap', score: ['lid-front'], parent: 'lid', stage: TUCK },
    ];
    for (const [s, S] of [['left', 'Left'], ['right', 'Right']] as const) {
        out.push({ id: `ear-${s}`, name: `Lid Ear ${S}`, score: [`ear-${s}`], parent: 'lid-front', stage: EARS, side: 'inside' });
        out.push({ id: `front-flap-${s}`, name: `Front Side Flap ${S}`, score: [`front-${s}`], parent: 'front', stage: FRONT_FLAPS, side: 'inside' });
        out.push({ id: `wall-${s}`, name: `Side Wall ${S}`, score: [`back-${s}`], parent: 'back', stage: SIDES });
        out.push({ id: `floor-${s}`, name: `Floor Flap ${S}`, score: [`wall-foot-${s}-1`, `wall-foot-${s}-2`], parent: `wall-${s}`, stage: FLOORS, side: 'inside' });
        if (flute) {
            out.push({
                id: `rim-${s}`, name: `Side Wall ${S} Rim`, score: [`wall-top-${s}`], parent: `wall-${s}`, stage: ROLL[s],
                curve: [{ at: .6, angle: ROLL_PRESET }, { at: 1, angle: 90 }],
            });
            out.push({
                id: `inner-${s}`, name: `Side Wall ${S} Inner`, score: [`rim-${s}`], parent: `rim-${s}`, angle: 90 + lean, stage: ROLL[s], side: 'inside',
                curve: [{ at: .6, angle: 180 - ROLL_PRESET }, { at: 1, angle: 90 + lean }],
            });
            continue;
        }
        out.push({ id: `inner-${s}`, name: `Side Wall ${S} Inner`, score: [`wall-top-${s}`], parent: `wall-${s}`, angle: 180 - lean, stage: ROLL[s], side: 'inside' });
        // One crease only: the wall cannot come down on its slot from above. Its tab is bent back while it is turned
        // over, and let into the slot once it stands. A tab longer than the two boards under the wall's end (the floor
        // flap and its own) stays bent as far as it must to stand on the base.
        const room = H - t - body * Math.cos(lean * DEG);
        const stays = Math.acos(Math.max(0, Math.min(1, room / tabHigh))) / DEG;
        const bent = motion([SIDES[0], TABS[s][1]], p => -90 * within(SIDES, p) + (90 - stays) * within(TABS[s], p));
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
