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
 * Fold progress, in the order of Pacdora's 3D view (28 December 2026, at the default size and 400 x 100 x 160): the
 * tube by an eighth of the way and the bottom shut well before half way, where the top, its dust flaps and the hang
 * flap all stand and the cover is swung open; the dust flaps just before three quarters, the top after it. The small
 * parts are creased first, on the flat sheet: the lining goes back on the cover, the lock tab, the tongue and the hang
 * tab stand square. Then the tube, its glue flap a little ahead, the bottom (the two hooked side flaps, the back's
 * flap, the front's eared flap), the dust flaps, the hang flap and the top flap with its tongue together, and the cover.
 */
const CREASE: Stage = [0, 0.05];
const GLUE: Stage = [0.05, 0.13];
const WALLS: Stage = [0.05, 0.16];
const HOOKS: Stage = [0.16, 0.22];
const BOTTOM_BACK: Stage = [0.22, 0.3];
const BOTTOM_FRONT: Stage = [0.3, 0.38];
const COVER: Stage = [0.88, 1];
const TOP_END = 0.93;

/**
 * The top's stages. SLID: the hang tab is square from the start, and closing the tube slides it sideways into the slit
 * of the top flap. THREADED: where the standing tab would be in the dust flaps' way, or stands so far out through the
 * slit that it cannot come in sideways, it stays in line with its flap until the dust flaps are down. Then it is
 * squared, its flap drawn back as far as the tab needs, and put through the slit from behind; the tongue is folded last.
 */
type TopStages = { back?: Stage; dust: Stage; tab: Stage; through?: Stage; tongue: Stage; top: Stage };
const SLID: TopStages = { dust: [0.64, 0.74], tab: CREASE, tongue: CREASE, top: [0.76, TOP_END] };
const THREADED: TopStages = { back: [0.5, 0.58], dust: [0.58, 0.68], tab: [0.65, 0.71], through: [0.71, 0.77], tongue: [0.71, 0.77], top: [0.77, TOP_END] };
/** A tab more than half as high again as the box is wide (its dust flaps are far too short to meet it). */
const LONG_TAB: Stage = [0.6, 0.66];
const LONG_THROUGH: Stage = [0.66, 0.77];
/** A tongue about as long as the box is wide would reach over the back while the tube closes: it is folded after that. */
const LATE_TONGUE: Stage = [0.68, 0.76];
/** How far a tab may stand out through the slit and still be slid in sideways, mm. */
const SLIDES = 5;

type Stage = [number, number];
type Motion = Pick<Panel, 'foldStage' | 'foldCurve' | 'foldCurveEase'>;
type Spot = { z: number; y: number };

const DEG = Math.PI / 180;
const smooth = (u: number) => {
    const v = Math.max(0, Math.min(1, u));
    return v * v * (3 - 2 * v);
};
const within = ([from, to]: Stage, g: number) => smooth((g - from) / (to - from));

/** A fold that follows a motion: its angle at each point of the slider between `from` and `to`. */
function motion([from, to]: Stage, angle: (progress: number) => number): Motion {
    const steps = Math.ceil((to - from) / 0.002);
    return {
        foldStage: [from, to],
        foldCurve: Array.from({ length: steps }, (_, i) => ({ at: smooth((i + 1) / steps), angle: angle(from + (to - from) * (i + 1) / steps) })),
        foldCurveEase: 'linear',
    };
}

type Part = {
    id: string; name: string; hinge?: [number, number, number, number]; parent?: string;
    angle?: number; stage?: Stage; side?: Panel['side']; moves?: Motion;
};

const crossed = (a: Spot, b: Spot, c: Spot, d: Spot) => {
    const turn = (p: Spot, q: Spot, r: Spot) => Math.sign((q.z - p.z) * (r.y - p.y) - (q.y - p.y) * (r.z - p.z));
    return turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b);
};

/**
 * The hang tab and the tongue are led through their slots, as hands do it. In the section across the box (z towards
 * the front from the front wall's inside, y up from the walls' top crease):
 *
 * - The hang tab goes through the slit of the upright top flap (SLID or THREADED, above). Its flap comes forward while
 *   the top flap comes down, each as far as keeps the tab square to the top flap and through the slit; it ends upright.
 * - The tongue comes down with its end over the slot between the back wall and the hang flap, goes in along the slot's
 *   inner edge, so that its wide shoulders stay on the back's side of the hang flap, and ends against the back wall.
 *   A tongue so long that it would meet the hang tab or its flap is folded no further than just above them.
 */
function ledThrough(L: number, W: number, t: number, { tongue, hangW, hangH, dustLength }: Drawing['rules']) {
    const dustMeetsTab = Math.hypot((L - hangW) / 2, W / 2) < dustLength + 1;
    const order = dustMeetsTab || hangH - W > SLIDES ? THREADED : tongue > 0.9 * W ? { ...SLID, tongue: LATE_TONGUE } : SLID;
    // The hang flap is drawn back, and on a box much narrower than the tab is high the top flap swung out as well, until
    // the squared tab's end is clear of the slit. The hang flap stays above the strip of the back that stands a board high beside the slot.
    const lowest = Math.min(85, Math.acos(Math.min(1, (t + 1) / (W / 2))) / DEG);
    let drawn = 0, swung = 0;
    const apart = () => Math.hypot(W + W / 2 * (Math.sin(drawn * DEG) + Math.sin(swung * DEG)), W / 2 * (Math.cos(swung * DEG) - Math.cos(drawn * DEG)) + t / 2);
    while (order.back && drawn < lowest && apart() < hangH + 2) drawn += 0.5;
    while (order.back && swung < 85 && apart() < hangH + 2) swung += 0.5;
    // Such a tab goes a long way through the slit: it takes longer over it.
    const stages = swung ? { ...order, tab: LONG_TAB, through: LONG_THROUGH } : order;
    // A tongue nearly as long as the box is wide comes in low: the hang flap is laid down ahead of it, and its end is
    // pressed on the back wall.
    const long = tongue > 0.7 * W;

    const at = (g: number) => {
        const open = stages.back ? within(stages.through!, g) - within(stages.back, g) : 0;
        const lid = 90 * within(stages.top, g) + swung * open;
        const [sl, cl] = [Math.sin(lid * DEG), Math.cos(lid * DEG)];
        // The slit's middle is half a board short of the middle of the box: the tab is led through it, and ends upright.
        const reach = W / 2 - t / 2 * cl;
        // The hang flap comes forward as the top flap comes down, just so far that the tab stands square to the top
        // flap: it goes through the slit straight, however wide the box is.
        const square = Math.max(0, Math.acos(Math.max(-1, Math.min(1, (reach + t * cl - W * sl) / (W / 2)))) / DEG - lid);
        const flap = g > stages.top[0] ? (long ? Math.max(square, 90 * smooth(lid / 30)) : square) : drawn * open;
        const [sa, ca] = [Math.sin(flap * DEG), Math.cos(flap * DEG)];
        // The hang tab's crease, on the end of its flap, and the point of the top flap it is led through.
        const foot = { z: -W + W / 2 * sa, y: W / 2 * ca };
        const slit = { z: -reach * sl, y: t + reach * cl };
        const lean = Math.atan2(slit.y - foot.y, slit.z - foot.z) / DEG;
        const squared = 90 - flap - lean;

        // The tongue: its crease, and the point of the slot it is led through, just inside the slot's inner edge.
        const crease = { z: -(W - t) * sl, y: t + (W - t) * cl };
        const loose = Math.min(t / 2, 0.25), inside = t - loose;
        const slot = { z: -W + inside * sa, y: inside * ca };
        const least = long ? loose - (loose + 0.45) * smooth((90 - lid) / 8) : loose;
        const down = (z: number) => (crease.z - z >= tongue ? 180 : 180 + Math.acos((crease.z - z) / tongue) / DEG);
        const endAt = (deg: number, length: number) => ({ z: crease.z + length * Math.cos(deg * DEG), y: crease.y + length * Math.sin(deg * DEG) });
        let turn = down(slot.z);
        const entered = endAt(turn, tongue).y < slot.y;
        if (entered) turn = Math.max(180, down(-W + least), 270 - Math.atan2(crease.z - slot.z, crease.y - slot.y) / DEG);
        // Never so far that it meets the hang flap past the slot, or the hang tab.
        const tip = { z: foot.z + hangH * Math.sin((flap + squared) * DEG), y: foot.y + hangH * Math.cos((flap + squared) * DEG) };
        const past = Math.min(W / 2 - 1, t + (entered ? 4 : 0.5)), edge = { z: -W + past * sa, y: past * ca };
        for (let deg = Math.max(90 + lid, 135); deg < turn + 2; deg += 0.25) {
            const end = endAt(deg, tongue + 1);
            if (!crossed(crease, end, edge, foot) && !crossed(crease, end, foot, tip)) continue;
            turn = Math.min(turn, deg - 2);
            break;
        }
        return { flap, tab: squared * within(stages.tab, g), top: lid, tongue: (turn - 90 - Math.max(0, lid)) * within(stages.tongue, g) };
    };
    // The three move together: each point of the slider is worked out once.
    const poses = new Map<number, ReturnType<typeof at>>();
    const led = (part: keyof ReturnType<typeof at>) => motion([0, TOP_END], g => {
        if (!poses.has(g)) poses.set(g, at(g));
        return poses.get(g)![part];
    });
    const top: Pick<Part, 'stage' | 'moves'> = swung ? { moves: led('top') } : { stage: stages.top };
    return { dust: stages.dust, top, flap: led('flap'), tab: led('tab'), tongue: led('tongue') };
}

/**
 * The lock tab is led into its slot as the cover shuts. In the section across the box (x from the second side, out in
 * front of the front wall) the cover's edge comes in on an arc, `reach` about its crease: the tab leans towards the
 * slot, so that it goes in through the same point all the way, and rests against the first side at most. It ends
 * square on paperboard; on flute it leans by up to 0.4 mm at the slot, off the front's cut edge.
 */
function ledLock(reach: number, t: number, tab: number) {
    const aim = reach + (t < 0.8 ? 0 : Math.min(t / 4, 0.4)), wall = reach + t;
    return motion([0, 1], g => {
        const open = 90 * (1 - within(COVER, g));
        const edge = { x: reach * Math.cos(open * DEG), out: 2 * t + reach * Math.sin(open * DEG) };
        const lean = Math.min(Math.atan2(aim - edge.x, edge.out), Math.asin(Math.min(1, (wall - edge.x) / tab))) / DEG;
        return 90 * within(CREASE, g) + (open - lean) * smooth((90 - open) / 30);
    });
}

/**
 * The front's bottom flap. The second hook flap's foot stands two boards out past the front: from E flute up the
 * front's flap is held right out of its way while it folds.
 */
const HELD_OUT: Stage = [0.11, 0.18];
function bottomFront(t: number): Pick<Part, 'stage' | 'moves'> {
    if (t < 1.5) return { stage: BOTTOM_FRONT };
    return { moves: motion([HELD_OUT[0], BOTTOM_FRONT[1]], g => (90 + 88) * within(BOTTOM_FRONT, g) - 88 * within(HELD_OUT, g)) };
}

function parts(d: Drawing, L: number, W: number, t: number): Part[] {
    const [, xFR, xH, xHR, xR3, xR1] = d.x;
    const { wallTop: yT, bottomCrease: yB } = d.y;
    const s = d.scores;
    const led = ledThrough(L, W, t, d.rules);
    return [
        // The front, with the window, stands still and faces the viewer.
        { id: 'front', name: 'Front' },
        { id: 'glue', name: 'Glue Flap', hinge: s.glue, parent: 'front', stage: GLUE, side: 'inside' },
        { id: 'side-1', name: 'Side 1', hinge: [xFR, yT, xFR, yB], parent: 'front', stage: WALLS },
        { id: 'back', name: 'Back', hinge: [xH, yT, xH, yB], parent: 'side-1', stage: WALLS },
        { id: 'side-2', name: 'Side 2', hinge: [xHR, yT, xHR, yB], parent: 'back', stage: WALLS },
        { id: 'bottom-side-1', name: 'Bottom Hook Flap 1', hinge: s['bottom-side-1'], parent: 'side-1', stage: HOOKS },
        { id: 'bottom-side-2', name: 'Bottom Hook Flap 2', hinge: s['bottom-side-2'], parent: 'side-2', stage: HOOKS },
        { id: 'bottom-back', name: 'Bottom Back Flap', hinge: s['bottom-back'], parent: 'back', stage: BOTTOM_BACK },
        { id: 'bottom-front', name: 'Bottom Front Flap', hinge: s['bottom-front'], parent: 'front', ...bottomFront(t) },
        { id: 'dust-1', name: 'Dust Flap 1', hinge: s['dust-1'], parent: 'side-1', stage: led.dust },
        { id: 'dust-2', name: 'Dust Flap 2', hinge: s['dust-2'], parent: 'side-2', stage: led.dust },
        { id: 'hang-flap', name: 'Hang Flap', hinge: [xH, yT, xHR, yT], parent: 'back', moves: led.flap },
        { id: 'hang-tab', name: 'Hang Tab', hinge: s['hang-tab'], parent: 'hang-flap', angle: -90, moves: led.tab },
        { id: 'top', name: 'Top Flap', hinge: s.top, parent: 'front', ...led.top },
        { id: 'tongue', name: 'Tuck Tongue', hinge: s.tongue, parent: 'top', moves: led.tongue },
        { id: 'cover', name: 'Cover', hinge: s.cover, parent: 'side-2', stage: COVER },
        { id: 'lining', name: 'Cover Lining', hinge: [xR1, yT + t, xR1, yB - t], parent: 'cover', angle: 180, stage: CREASE },
        { id: 'lock-tab', name: 'Lock Tab', hinge: s['lock-tab'], parent: 'cover', moves: ledLock(xR1 - xR3, t, d.rules.lockTab) },
    ];
}

function sheet(d: Drawing, bleed: number, L: number, W: number, t: number): DielineResult {
    const face = (id: keyof Drawing['faces']) => ring(d.faces[id].map(p => pt(p.x, p.y)));
    const line = ([x, y, u, v]: [number, number, number, number]) => hinge(pt(x, y), pt(u, v));
    const panels = parts(d, L, W, t).map((part): Panel => {
        const panel: Panel = {
            id: part.id, name: part.name, polygon: face(part.id as keyof Drawing['faces']),
            foldAngle: part.parent ? part.angle ?? 90 : 0, side: part.side ?? 'outside',
        };
        if (part.parent) panel.parentId = part.parent;
        if (part.stage) panel.foldStage = part.stage;
        if (part.hinge) panel.hinge = line(part.hinge);
        if (part.moves) Object.assign(panel, part.moves);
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
    // The slot's two slanted ends: its first cut and its last (a slot two boards long has nothing between them).
    by('side-1').slits = [cuts(lockSlot)[0], cuts(lockSlot).at(-1)!].map(c => (c.a.x > c.b.x ? { a: c.a, b: pt(xFR, (c.a.y + c.b.y) / 2) } : { a: pt(xFR, (c.a.y + c.b.y) / 2), b: c.b }));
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
    return { ...sheet(drawing, resolveFlaps(params).bleed, L, W, t), sizes: hangingFlipTopWindow102051Sizes(L, W, H, t) };
}
