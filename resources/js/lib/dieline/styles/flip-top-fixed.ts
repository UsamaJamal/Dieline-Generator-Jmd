import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { resolveFlaps } from '../flaps';
import { SAFE_MM } from '../result';
import { flipTopFixed150440Details, flipTopFixedBleed, flipTopFixed150440Sizes, flipTopFixedSet } from './flipTopFixed150440Profile';
import { flipTopFixedDrawing, type FlipTopFixedDrawing, type FlipTopFixedSide } from './flipTopFixedDrawing';
import { hinge } from './parts';

/**
 * Flip top box with a fixing insert of its own: Pacdora dieline 150440 (333 x 101 x 41 mm Manufacture default, 1.5 mm E-flute).
 *
 * A one-sheet mailer. The back and the front wall stand up with their corner flaps along the ends, the two side walls stand
 * up outside those, and the liner on each side wall goes level into the box, back down to the base and along it to the middle.
 * The lid's front flap comes down outside the front wall, its ears in between the side walls and the front corner flaps.
 *
 * Every line is drawn by rule from the size and the board (flipTopFixedDrawing).
 * See docs/pacdora-reverse-engineering/flip-top-fixed-150440.md.
 */

/**
 * The order of Pacdora's 3D view (its slider at nine places, 30 December 2026): the side walls with their liners, down at 0.46, the corner
 * flaps turned in meanwhile, then the front and the back wall, upright at 0.55, the ears, the lid from 0.65, its front flap last.
 * The liners come down one just after the other here, or their ends would cross over the middle on the way.
 */
export const FLIP_TOP_FIXED_STEPS = {
    shape: [0, 0.12], sides: [0.06, 0.3], left: [0.26, 0.37], right: [0.36, 0.46], flaps: [0.26, 0.37], walls: [0.46, 0.55], ears: [0.55, 0.65], lid: [0.64, 0.87], tuck: [0.86, 1],
} satisfies Record<string, [number, number]>;

function ring(points: Pt[]) {
    const out = points.map((p) => pt(p.x, p.y)).filter((p, i, all) => i === 0 || distance(all[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

function panelsOf(d: FlipTopFixedDrawing): Panel[] {
    const S = FLIP_TOP_FIXED_STEPS, { x, y } = d, { t, slant, chamfer, frontInset } = d.board, flip = (v: number) => d.width - v;
    const panels: Panel[] = [];
    const add = (id: string, name: string, parentId: string | null, fold: [number, number, number, number] | null, foldStage: [number, number] | null, more: Partial<Panel> = {}) => panels.push({
        id, name, polygon: ring(d.faces[id]), foldAngle: parentId ? 90 : 0, side: 'outside',
        ...(parentId ? { parentId } : {}), ...(fold ? { hinge: hinge(pt(fold[0], fold[1]), pt(fold[2], fold[3])) } : {}), ...(foldStage ? { foldStage } : {}), ...more,
    });
    const across = (xa: number, level: number): [number, number, number, number] => [xa, level, flip(xa), level];
    add('base', 'Base', null, null, null);
    add('back', 'Back Wall', 'base', across(x.base, y.base), S.walls);
    add('front', 'Front Wall', 'base', across(x.base, y.front), S.walls);
    add('lid', 'Lid', 'back', across(x.base + t, y.back), S.lid);
    add('lid-front', 'Lid Front Flap', 'lid', across(x.base + t, y.lidFront), S.tuck);
    const inner = [y.linerTop + d.rules.edge, y.linerFoot - d.rules.edge], end = d.height;
    for (const [side, name] of [['left', 'Left'], ['right', 'Right']] as [FlipTopFixedSide, string][]) {
        const at = (v: number) => (side === 'left' ? v : flip(v)), upright = (v: number, ya: number, yb: number): [number, number, number, number] => [at(v), ya, at(v), yb];
        const inside = { side: 'inside' as const };
        add(`ear-${side}`, `Lid Ear ${name}`, 'lid-front', upright(x.base + t, chamfer, y.lidFront), S.ears, inside);
        add(`back-flap-${side}`, `Back Corner Flap ${name}`, 'back', upright(x.base + t, y.back, y.base - d.rules.gapRadius), S.flaps, inside);
        add(`front-flap-${side}`, `Front Corner Flap ${name}`, 'front', upright(x.base + frontInset, y.front + d.rules.gapRadius, end), S.flaps, inside);
        add(`wall-${side}`, `Side Wall ${name}`, 'base', upright(x.base, y.base, y.front), S.sides);
        add(`shelf-${side}`, `Liner Shelf ${name}`, `wall-${side}`, upright(x.wall, y.base, y.front), S[side]);
        const flap = [at(x.wall - d.rules.linerFlap), at(x.wall - slant)];
        add(`liner-flap-${side}-1`, `Liner Flap ${name} Back`, `shelf-${side}`, [flap[0], y.linerTop, flap[1], y.linerTop], S.shape);
        add(`liner-flap-${side}-2`, `Liner Flap ${name} Front`, `shelf-${side}`, [flap[0], y.linerFoot, flap[1], y.linerFoot], S.shape);
        // The tongue and the two edges come down side by side, so the rest stays level with the shelf all the way.
        add(`tongue-${side}`, `Liner Tongue ${name}`, `shelf-${side}`, upright(x.tongue, inner[0], inner[1]), S.shape);
        add(`drop-${side}-1`, `Liner Drop ${name} Back`, `shelf-${side}`, upright(x.shelfEdge, y.linerTop, inner[0]), S.shape);
        add(`drop-${side}-2`, `Liner Drop ${name} Front`, `shelf-${side}`, upright(x.shelfEdge, inner[1], y.linerFoot), S.shape);
        add(`rest-${side}`, `Liner Rest ${name}`, `tongue-${side}`, upright(x.restTongue, inner[0], inner[1]), S.shape, {
            foldAngle: -90, joinedEdges: [[y.linerTop, inner[0]], [inner[1], y.linerFoot]].map(([ya, yb]) => hinge(pt(at(x.restEdge), ya), pt(at(x.restEdge), yb))),
        });
    }
    return panels;
}

/** How far the safe line's outline may run inside a round (mm). */
const SAFE_CHORD = 0.05;

/** The outline with no more points than keep it within SAFE_CHORD: an ear's rounds have hundreds, and the safe line would take seconds. */
function lighter(points: Pt[]): Pt[] {
    if (points.length < 20) return points;
    const thin = (from: number, to: number): Pt[] => {
        const [a, b] = [points[from], points[to % points.length]], len = distance(a, b);
        let worst = 0, at = from;
        for (let i = from + 1; i < to; i++) {
            const p = points[i], off = len < 1e-9 ? distance(a, p) : Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
            if (off > worst) [worst, at] = [off, i];
        }
        return worst > SAFE_CHORD ? [...thin(from, at), ...thin(at, to)] : [a];
    };
    const middle = Math.floor(points.length / 2);
    return [...thin(0, middle), ...thin(middle, points.length)];
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');

export function generateFlipTopFixed(params: BoxParams): DielineResult {
    const { L, W, H, own, rules: standard, board } = flipTopFixed150440Details(params), flaps = resolveFlaps(params);
    const rules = flipTopFixedSet(standard, flaps), bleed = flipTopFixedBleed(flaps.bleed, params);
    const d = flipTopFixedDrawing(rules, board), panels = panelsOf(d);
    return {
        panels,
        cutPath: [polygonsToPath([d.cut]), ...d.slits.map(({ a, b }) => openPath([a, b]))].join(' '),
        creasePaths: d.creases.map(({ a, b }) => openPath([a, b])),
        safePath: polygonsToPath(offset(panels.map((p) => lighter(p.polygon)), -SAFE_MM)),
        bleed, bleedPath: bleed > 0 ? polygonsToPath(d.printEdge(bleed)) : '', dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
        sizes: flipTopFixed150440Sizes(L, W, H, own, rules, board),
    };
}
