import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { hinge } from './parts';
import { resolveFlaps } from '../flaps';
import { hangingFlipTopWindow102051Details, hangingFlipTopWindow102051Sizes } from './hangingFlipTopWindow102051Profile';
import { hangingFlipTopWindowDrawing, type HangingFlipTopWindowDrawing as Drawing } from './hangingFlipTopWindowDrawing';

/**
 * Hanging flip-top window box, Pacdora dieline 102051 (120 × 20 × 160 mm Manufacture default).
 *
 *          [tongue]                  [hang tab]
 *          [top    ] [dust ]         [hang flap] [dust ]
 *   [glue] [front  ] [side ]         [back     ] [side ] [cover] [lining + lock tab]
 *          [bottom ] [hook ]         [bottom   ] [hook ]
 *
 * A tuck end tube with a window in its front. The back's top flap folds forward to the middle of the box and its
 * hang tab stands up through the slit of the front's top flap, whose tongue goes down the slot at the back. The
 * cover goes round the second side and shuts over the front, its lining folded back inside it; the lock tab cut out
 * of the lining stays on the cover's edge and goes into the slot beside the first side.
 *
 * Every line is drawn by rule from the size and the board (hangingFlipTopWindowDrawing).
 * See docs/pacdora-reverse-engineering/hanging-flip-top-window-102051.md.
 */

function ring(points: Pt[]) {
    const out = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');

/**
 * Fold progress. The small parts are creased first, on the flat sheet: the lining goes back on the cover, the lock
 * tab, the tongue and the hang tab stand square. Then the tube, the bottom (the two hooked side flaps, the back's
 * flap, the front's eared flap), the dust flaps, the hang flap and the top flap with its tongue together, and the cover.
 */
const CREASE: [number, number] = [0, 0.08];
const WALLS: [number, number] = [0.08, 0.34];
const HOOKS: [number, number] = [0.34, 0.42];
const BOTTOM_BACK: [number, number] = [0.42, 0.5];
const BOTTOM_FRONT: [number, number] = [0.5, 0.58];
const DUST: [number, number] = [0.58, 0.64];
const TOP: [number, number] = [0.64, 0.88];
const COVER: [number, number] = [0.88, 1];

const DEG = Math.PI / 180;
const smooth = (u: number) => {
    const v = Math.max(0, Math.min(1, u));
    return v * v * (3 - 2 * v);
};
const within = ([from, to]: [number, number], g: number) => smooth((g - from) / (to - from));

type Part = {
    id: string; name: string; hinge?: [number, number, number, number]; parent?: string;
    angle?: number; stage?: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve'];
};

/**
 * The hang tab and the tongue are led through their slots, as hands do it. In the section across the box (z towards
 * the front from the front wall's inside, y up from the walls' top crease):
 *
 * - The hang tab, square on its upright flap, is as high as the slit of the upright top flap: closing the tube slides
 *   it in sideways. Its flap comes forward while the top flap comes down, each as far as keeps the tab square to
 *   the top flap and through the slit; it ends upright.
 * - The tongue, square on the upright top flap, comes down with its end half a board in front of the back wall: down
 *   the middle of the slot between the wall and the hang flap.
 */
function ledThrough(W: number, t: number, tongue: number) {
    const end = TOP[1];
    const steps = 384;
    const tab: NonNullable<Panel['foldCurve']> = [], tuck: NonNullable<Panel['foldCurve']> = [], fore: NonNullable<Panel['foldCurve']> = [];
    /** The tongue's fold on the top flap leaning `lid` degrees: its end stays `back` behind its crease, level with it while it cannot reach. */
    const tucked = (lid: number) => {
        const back = (W - t) * (1 - Math.sin(lid * DEG)) + t / 2;
        const drop = back >= tongue ? 180 : Math.atan2(-Math.sqrt(tongue * tongue - back * back), -back) / DEG + 360;
        return drop - 90 - lid;
    };
    for (let i = 1; i <= steps; i++) {
        const g = end * i / steps;
        const square = 90 * within(CREASE, g);
        const lid = 90 * within(TOP, g);
        const [sl, cl] = [Math.sin(lid * DEG), Math.cos(lid * DEG)];
        // The slit's middle is half a board short of the middle of the box: the tab is led through it, and ends upright.
        const reach = W / 2 - t / 2 * cl;
        // The hang flap comes forward as the top flap comes down, just so far that the tab stands square to the top
        // flap: it goes through the slit straight, however wide the box is.
        const flap = Math.max(0, Math.acos(Math.max(-1, Math.min(1, (reach + t * cl - W * sl) / (W / 2)))) / DEG - lid);
        const [sa, ca] = [Math.sin(flap * DEG), Math.cos(flap * DEG)];
        // The hang tab's crease, on the end of its flap, and the point of the top flap it is led through.
        const foot = { z: -W + W / 2 * sa, y: W / 2 * ca };
        const slit = { z: -reach * sl, y: t + reach * cl };
        const lean = Math.atan2(slit.y - foot.y, slit.z - foot.z) / DEG;
        tab.push({ at: smooth(g / end), angle: g <= TOP[0] ? square : 90 - flap - lean });
        fore.push({ at: smooth(g / end), angle: flap });
        tuck.push({ at: smooth(g / end), angle: g <= TOP[0] ? tucked(0) * within(CREASE, g) : tucked(lid) });
    }
    return { tab, tuck, fore };
}

function parts(d: Drawing, W: number, t: number): Part[] {
    const [, xFR, xH, xHR, , xR1] = d.x;
    const { wallTop: yT, bottomCrease: yB } = d.y;
    const s = d.scores;
    const { tab, tuck, fore } = ledThrough(W, t, d.rules.tongue);
    const led: [number, number] = [0, TOP[1]];
    return [
        // The front, with the window, stands still and faces the viewer.
        { id: 'front', name: 'Front' },
        { id: 'glue', name: 'Glue Flap', hinge: s.glue, parent: 'front', stage: WALLS, side: 'inside' },
        { id: 'side-1', name: 'Side 1', hinge: [xFR, yT, xFR, yB], parent: 'front', stage: WALLS },
        { id: 'back', name: 'Back', hinge: [xH, yT, xH, yB], parent: 'side-1', stage: WALLS },
        { id: 'side-2', name: 'Side 2', hinge: [xHR, yT, xHR, yB], parent: 'back', stage: WALLS },
        { id: 'bottom-side-1', name: 'Bottom Hook Flap 1', hinge: s['bottom-side-1'], parent: 'side-1', stage: HOOKS },
        { id: 'bottom-side-2', name: 'Bottom Hook Flap 2', hinge: s['bottom-side-2'], parent: 'side-2', stage: HOOKS },
        { id: 'bottom-back', name: 'Bottom Back Flap', hinge: s['bottom-back'], parent: 'back', stage: BOTTOM_BACK },
        { id: 'bottom-front', name: 'Bottom Front Flap', hinge: s['bottom-front'], parent: 'front', stage: BOTTOM_FRONT },
        { id: 'dust-1', name: 'Dust Flap 1', hinge: s['dust-1'], parent: 'side-1', stage: DUST },
        { id: 'dust-2', name: 'Dust Flap 2', hinge: s['dust-2'], parent: 'side-2', stage: DUST },
        { id: 'hang-flap', name: 'Hang Flap', hinge: [xH, yT, xHR, yT], parent: 'back', stage: led, curve: fore },
        { id: 'hang-tab', name: 'Hang Tab', hinge: s['hang-tab'], parent: 'hang-flap', angle: -90, stage: led, curve: tab },
        { id: 'top', name: 'Top Flap', hinge: s.top, parent: 'front', stage: TOP },
        { id: 'tongue', name: 'Tuck Tongue', hinge: s.tongue, parent: 'top', stage: led, curve: tuck },
        { id: 'cover', name: 'Cover', hinge: s.cover, parent: 'side-2', stage: COVER },
        { id: 'lining', name: 'Cover Lining', hinge: [xR1, yT + t, xR1, yB - t], parent: 'cover', angle: 180, stage: CREASE },
        { id: 'lock-tab', name: 'Lock Tab', hinge: s['lock-tab'], parent: 'cover', stage: CREASE },
    ];
}

function sheet(d: Drawing, bleed: number, W: number, t: number): DielineResult {
    const face = (id: keyof Drawing['faces']) => ring(d.faces[id].map(p => pt(p.x, p.y)));
    const line = ([x, y, u, v]: [number, number, number, number]) => hinge(pt(x, y), pt(u, v));
    const panels = parts(d, W, t).map((part): Panel => {
        const panel: Panel = {
            id: part.id, name: part.name, polygon: face(part.id as keyof Drawing['faces']),
            foldAngle: part.parent ? part.angle ?? 90 : 0, side: part.side ?? 'outside',
        };
        if (part.parent) panel.parentId = part.parent;
        if (part.stage) panel.foldStage = part.stage;
        if (part.hinge) panel.hinge = line(part.hinge);
        if (part.curve) Object.assign(panel, { foldCurve: part.curve, foldCurveEase: 'linear' });
        return panel;
    });
    const by = (id: string) => panels.find(p => p.id === id)!;
    const [, slit, win, hole] = d.cut.map(ring);
    const cuts = (points: Pt[]) => points.slice(1).map((p, i) => ({ a: points[i], b: p }));
    const [nickLeft, nickRight, lockSlot, slotLeft, slotRight, tab] = d.openCut;
    by('front').holes = [win];
    by('top').holes = [slit];
    by('top').slits = [...cuts(nickLeft), ...cuts(nickRight)];
    by('hang-tab').holes = [hole];
    // The slots are cut a board beside their creases: no crease line there, and the strip between stays on the wall.
    const [, xFR, xH, , , xR1] = d.x;
    const half = d.rules.lockLength / 2, base = d.rules.tongueBase / 2, mid = (xH + d.x[3]) / 2;
    by('side-1').hingeGaps = [{ a: pt(xFR, d.y.lock - half), b: pt(xFR, d.y.lock + half) }];
    by('hang-flap').hingeGaps = [{ a: pt(mid - base, d.y.wallTop), b: pt(mid + base, d.y.wallTop) }];
    by('side-1').slits = [cuts(lockSlot)[0], cuts(lockSlot)[2]].map(c => (c.a.x > c.b.x ? { a: c.a, b: pt(xFR, (c.a.y + c.b.y) / 2) } : { a: pt(xFR, (c.a.y + c.b.y) / 2), b: c.b }));
    by('back').slits = [{ a: slotLeft[0], b: pt(mid - base, d.y.wallTop) }, { a: pt(mid + base, d.y.wallTop), b: slotRight.at(-1)! }];
    by('cover').slits = [{ a: tab[0], b: pt(xR1, tab[0].y) }, { a: pt(xR1, tab.at(-1)!.y), b: tab.at(-1)! }];

    const faces = panels.map(p => p.polygon);
    const bleedPath = bleed <= 0 ? '' : polygonsToPath([d.printEdge(bleed)]);
    return {
        panels,
        cutPath: [polygonsToPath(d.cut), ...d.openCut.map(openPath)].join(' '),
        creasePaths: Object.values(d.scores).map(score => {
            const { a, b } = line(score);
            return openPath([a, b]);
        }),
        safePath: polygonsToPath(offset(faces, -SAFE_MM)), bleed, bleedPath, dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
    };
}

export function generateHangingFlipTopWindow(params: BoxParams): DielineResult {
    // The height is never above four thirds of the length: Pacdora draws 90 x 25 x 200 as 90 x 25 x 120.
    const { L, W, H, t, board, rules } = hangingFlipTopWindow102051Details(params);
    const drawing = hangingFlipTopWindowDrawing(L, W, H, board, rules);
    // Pacdora has no Details tab for this box: only the bleed, a setting of the export, can be other than the board's.
    return { ...sheet(drawing, resolveFlaps(params).bleed, W, t), sizes: hangingFlipTopWindow102051Sizes(L, W, H, t) };
}
