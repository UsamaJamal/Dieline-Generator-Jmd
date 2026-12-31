import type { BoxParams, DielineResult, FlapKey, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { hinge } from './parts';
import { resolveFlaps } from '../flaps';
import { flipTopFolio156260Details, flipTopFolio156260Holds, flipTopFolio156260Sizes } from './flipTopFolio156260Profile';
import { curveTurn, rollStages } from './rollTogether';
import { flipTopFolioDrawing, flipTopFolioSlot, type FlipTopFolioDrawing as Drawing } from './flipTopFolioDrawing';

/**
 * Flip top box, folio: Pacdora dieline 156260 (211 × 302 × 62 mm Manufacture default, 1.5 mm E-flute).
 *
 *                      [ tuck flap ]
 *            [wing]    [    lid    ]    [wing]
 *   [corner flap ]     [ end strip ]     [corner flap ]
 *   [tabs][inner wall][rim][side wall][   base   ][side wall][rim][inner wall][tabs]
 *   [corner flap ]     [ end strip ]     [corner flap ]
 *            [wing]    [    lid    ]    [wing]
 *                      [ tuck flap ]
 *
 * A one-sheet mailer with two lids. The end strips stand up and their corner flaps turn in along the sides; the
 * side walls stand up outside them and roll over them, their tabs dropping into the slots on the base creases.
 * The two lids then fold over from the ends and meet over the middle, their wings inside the side walls and
 * their tuck flaps down between them.
 *
 * Every line is drawn by rule from the size and the board (flipTopFolioDrawing).
 * See docs/pacdora-reverse-engineering/flip-top-folio-156260.md.
 */

function ring(points: Pt[]) {
    const out = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');

/**
 * Fold progress, in the order of Pacdora's 3D view (28 December 2026, at the default size and 400 x 302 x 80): end
 * strips with their corner flaps, side walls, both walls rolled over together (on paperboard followed by their tabs),
 * which leaves a tray with its lids standing, wings and tuck flaps flat in their plane; then the wings and the tuck
 * flaps turned in on the standing lids (one lid's wings, then the other's: on a deep box they pass each other), then the lids.
 */
const ENDS: [number, number] = [0, .16];
const CORNERS: [number, number] = [.04, .16];
const SIDES: [number, number] = [.18, .31];
const ROLL: [number, number] = [.32, .56];
const TABS: [number, number] = [.56, .61];
const WINGS: Record<'top' | 'bottom', [number, number]> = { top: [.63, .7], bottom: [.68, .75] };
const TUCKS: [number, number] = [.63, .75];
const LIDS: [number, number] = [.76, 1];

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
    id: string; name: string; score?: [string, string?]; parent?: string;
    angle?: number; stage?: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve']; bias?: number;
    moves?: ReturnType<typeof motion>;
};

function parts(d: Drawing, H: number): Part[] {
    const { flute, end, slot } = d.board;
    const body = H - 1.5 * end;
    // The inner wall stands with its tabs in the slots: on flute a fifth of the rim back towards the outer wall,
    // on paperboard, which has no rim, leaning from the top crease to the slot.
    const lean = Math.asin(Math.min(1, (flute ? .2 : 1) * slot / body)) / DEG;
    const within = ([from, to]: [number, number], progress: number) => smooth((progress - from) / (to - from));
    // Square on its lid before the lid comes down, as on Pacdora. On the way down its edge would swing past the middle
    // of the box, where the other lid's flap comes down too: there it gives, by no more than keeps it on its own side.
    const lidDeep = Math.abs(d.scores['tuck-top-left'][1] - d.scores['lid-top'][1]);
    const tuck = motion([TUCKS[0], 1], p => {
        const up = 90 * (1 - within(LIDS, p)), room = lidDeep * (1 - Math.cos(up * DEG)) / d.rules.flap;
        return Math.max(90 * within(TUCKS, p), p > LIDS[0] ? up + Math.acos(Math.min(1, room)) / DEG : 0);
    });
    // Each side wall in section, from its top crease to its free end.
    const x = (id: string) => d.scores[id][0], reach = (id: string, from: number) => Math.max(...d.faces[id].map(q => Math.abs(q.x - from)));
    const rimCurve = [{ at: .6, angle: ROLL_PRESET }, { at: 1, angle: 90 }];
    const innerCurve = [{ at: .6, angle: 180 - ROLL_PRESET }, { at: 1, angle: 90 + lean }];
    const roll = rollStages(ROLL, {
        gap: Math.abs(x('base-right-1') - x('base-left-1')), clear: d.board.t + .5,
        rim: flute ? Math.abs(x('roll-left') - x('side-left')) : 0,
        inner: reach('side-left-inner', x(flute ? 'roll-left' : 'side-left')),
        tab: flute || !d.tabRoots['side-left-tab-1'] ? 0 : reach('side-left-tab-1', d.tabRoots['side-left-tab-1'][0]),
        turn: share => flute ? [curveTurn(rimCurve, share), curveTurn(innerCurve, share)] : [0, (180 - lean) * share],
    });
    const out: Part[] = [{ id: 'base', name: 'Base' }];
    for (const [v, V] of [['top', 'Top'], ['bottom', 'Bottom']] as const) {
        out.push({ id: `end-${v}`, name: `${V} End Strip`, score: [`end-${v}`], parent: 'base', stage: ENDS });
        out.push({ id: `lid-${v}`, name: `${V} Lid`, score: [`lid-${v}`], parent: `end-${v}`, stage: LIDS });
        out.push({ id: `tuck-${v}`, name: `${V} Tuck Flap`, score: [`tuck-${v}-left`, `tuck-${v}-right`], parent: `lid-${v}`, side: 'inside', moves: tuck });
        // The thumb tab is cut out of the lid and creased on the flap: it stays level with the lid.
        out.push({ id: `thumb-${v}`, name: `${V} Thumb Tab`, score: [`thumb-${v}`], parent: `lid-${v}`, angle: 0, stage: LIDS });
        for (const [s, S] of [['left', 'Left'], ['right', 'Right']] as const) {
            out.push({ id: `corner-${v}-${s}`, name: `${V} Corner Flap ${S}`, score: [`corner-${v}-${s}`], parent: `end-${v}`, stage: CORNERS, side: 'inside' });
            // Deeper than half the width, the wings of the two lids lie on each other: the first a touch further in.
            out.push({ id: `wing-${v}-${s}`, name: `${V} Lid Side Flap ${S}`, score: [`wing-${v}-${s}`], parent: `lid-${v}`, stage: WINGS[v], side: 'inside', ...(v === 'top' ? { bias: .4 } : {}) });
        }
    }
    for (const [s, S] of [['left', 'Left'], ['right', 'Right']] as const) {
        out.push({ id: `side-${s}`, name: `Side Wall ${S}`, score: [`base-${s}-1`, `base-${s}-${d.slots.length + 1}`], parent: 'base', stage: SIDES });
        if (flute) {
            out.push({
                id: `side-${s}-roll`, name: `Side Wall ${S} Rim`, score: [`side-${s}`], parent: `side-${s}`, stage: roll[s],
                curve: rimCurve,
            });
            out.push({
                id: `side-${s}-inner`, name: `Side Wall ${S} Inner`, score: [`roll-${s}`], parent: `side-${s}-roll`, angle: 90 + lean, stage: roll[s], side: 'inside',
                curve: innerCurve,
            });
            continue;
        }
        out.push({ id: `side-${s}-inner`, name: `Side Wall ${S} Inner`, score: [`side-${s}`], parent: `side-${s}`, angle: 180 - lean, stage: roll[s], side: 'inside' });
        // One crease only: the wall cannot come down on its slots from above. Its tabs are bent back while it is
        // turned over, and let into the slots once it stands.
        const bent = motion([SIDES[0], TABS[1]], p => -90 * (within(SIDES, p) - within(TABS, p)));
        d.slots.forEach((_, i) => out.push({ id: `side-${s}-tab-${i + 1}`, name: `Side Wall ${S} Tab ${i + 1}`, parent: `side-${s}-inner`, angle: 0, side: 'inside', moves: bent }));
    }
    return out;
}

function sheet(d: Drawing, bleed: number, H: number): DielineResult {
    const face = (id: string) => ring(d.faces[id].map(p => pt(p.x, p.y)));
    // A crease drawn in two stretches (either side of a slot or of the thumb cut) is one hinge, from the start of the
    // first to the end of the second; the second half of a tuck crease is drawn from its outer end inwards.
    const score = (from: string, to?: string) => {
        const [x, y, u, v] = d.scores[from], far = to ? d.scores[to] : undefined;
        return hinge(pt(x, y), !far ? pt(u, v) : to!.startsWith('tuck-') ? pt(far[0], far[1]) : pt(far[2], far[3]));
    };
    const panels = parts(d, H).map((part): Panel => {
        const panel: Panel = { id: part.id, name: part.name, polygon: face(part.id), foldAngle: part.parent ? part.angle ?? 90 : 0, side: part.side ?? 'outside' };
        if (part.parent) panel.parentId = part.parent;
        if (part.stage) panel.foldStage = part.stage;
        if (part.score) panel.hinge = score(...part.score);
        else if (d.tabRoots[part.id]) {
            const [x, y, u, v] = d.tabRoots[part.id];
            panel.hinge = hinge(pt(x, y), pt(u, v));
        }
        if (part.curve) panel.foldCurve = part.curve;
        if (part.moves) Object.assign(panel, part.moves);
        if (part.bias) panel.foldBiasDeg = part.bias;
        return panel;
    });
    const by = (id: string) => panels.find(p => p.id === id)!;
    for (const s of ['left', 'right'] as const) {
        // The base crease has no line where a slot is cut.
        const x = d.scores[`base-${s}-1`][0];
        by(`side-${s}`).hingeGaps = d.slots.map(([y0, y1]) => hinge(pt(x, y0), pt(x, y1)));
    }

    const faces = panels.map(p => p.polygon);
    const bleedPath = bleed <= 0 ? '' : polygonsToPath([d.printEdge(bleed)]);
    return {
        panels,
        cutPath: [polygonsToPath(d.cut), ...d.openCut.map(openPath)].join(' '),
        creasePaths: Object.values(d.scores).map(([x, y, u, v]) => openPath([pt(x, y), pt(u, v)])),
        safePath: polygonsToPath(offset(faces, -SAFE_MM)), bleed, bleedPath, dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
    };
}

/** The drawing of this box with the sizes its customer has set in the Details panel. */
export function flipTopFolioSheet(params: BoxParams): { drawing: Drawing; bleed: number } {
    const { L, W, H, board, rules } = flipTopFolio156260Details(params);
    // A size the customer has set in the Details panel replaces the rule's; everything else stays the box's own.
    const f = resolveFlaps(params);
    const given = (...keys: FlapKey[]) => keys.some((key) => {
        const v = params.flapSizes?.[key];
        return v !== undefined && v !== null && Number.isFinite(Number(v));
    });
    const mine = { ...rules };
    if (given('cornerFlap')) mine.cornerFlap = f.cornerFlap;
    if (given('gapHeight')) mine.gap = f.gapHeight;
    // The round end of the gap fits in it: it follows a smaller gap.
    if (given('gapHeight', 'gapRadius')) mine.gapRadius = f.gapRadius;
    if (given('lockCount', 'lockSpacing')) Object.assign(mine, { slots: f.lockCount, pitch: f.lockSpacing });
    if (flipTopFolio156260Holds(params)) mine.slotLength = flipTopFolioSlot(W, mine.slots);
    if (given('innerSetback')) mine.step = f.innerSetback;
    if (given('lidFlap')) mine.flap = f.lidFlap;
    // The corners of the wings and the tuck flaps fit their flap: they follow its depth and its lean.
    if (given('lidFlap', 'dustAngle')) mine.wingAngle = f.dustAngle;
    if (given('lidFlap', 'dustAngle', 'dustRadius')) mine.wingRadius = f.dustRadius;
    if (given('lidFlap', 'backAngle')) mine.tuckAngle = f.backAngle;
    if (given('lidFlap', 'backAngle', 'tuckRadius')) mine.tuckRadius = f.tuckRadius;
    if (given('rootRadius')) mine.root = f.rootRadius;
    if (given('thumbDepth', 'thumbRadius')) Object.assign(mine, { thumbDepth: f.thumbDepth, thumbRadius: f.thumbRadius });
    return { drawing: flipTopFolioDrawing(L, W, H, board, mine), bleed: f.bleed };
}

export function generateFlipTopFolio(params: BoxParams): DielineResult {
    const { L, W, H, board } = flipTopFolio156260Details(params);
    const { drawing, bleed } = flipTopFolioSheet(params);
    return { ...sheet(drawing, bleed, H), sizes: flipTopFolio156260Sizes(L, W, H, board) };
}
