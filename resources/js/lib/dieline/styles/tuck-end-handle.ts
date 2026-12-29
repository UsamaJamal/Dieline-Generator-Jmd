import type { BoxParams, DielineResult, FlapKey, Panel, Pt } from '@/types/design';
import { distance, offset, polygonsToPath, pt, round, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { dims, hinge } from './parts';
import { resolveFlaps } from '../flaps';
import { tuckEndHandle112043Details, tuckEndHandle112043Sizes } from './tuckEndHandle112043Profile';
import { tuckEndHandleDrawing, type TuckEndHandleDrawing as Drawing } from './tuckEndHandleDrawing';

/**
 * Tuck end box with handle, Pacdora dieline 112043 (120.6 × 60.6 × 200.6 mm Manufacture default).
 *
 *   [roof tab] [roof 1 ] [gusset 2] [roof 3 + tuck] [gusset 4]
 *   [glue    ] [wall 1 ] [wall 2  ] [wall 3       ] [wall 4  ]
 *              [lock 1 ] [dust 2  ] [lock 3       ] [dust 4  ]
 *
 * A gable top: roofs 1 and 3 lean in until they meet at the ridge, the gussets fold in between
 * them, and the tuck flap on roof 3 goes over the ridge and down the outside of roof 1, where its
 * thumb tab locks into a slit. The handle slots of roof 1, roof 3 and the tuck then lie on each other.
 * The bottom is a 1-2-3 lock: dust flaps first, then the eared flap, then the tongued one into it.
 *
 * Every line is drawn by rule from the size and the board (tuckEndHandleDrawing).
 * See docs/pacdora-reverse-engineering/tuck-end-handle-112043.md.
 */

function ring(points: Pt[]) {
    const out = points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 1e-6);
    if (out.length > 1 && distance(out[0], out.at(-1)!) < 1e-6) out.pop();
    return signedArea(out) < 0 ? out.reverse() : out;
}

const fmt = (v: number) => String(round(v));
const openPath = (points: Pt[]) => points.map((p, i) => (i ? 'L' : 'M') + fmt(p.x) + ' ' + fmt(p.y)).join(' ');

/** Fold progress: the tube, the bottom (dust flaps, eared flap, tongued flap), then the gable top and its tuck. */
const WALLS: [number, number] = [0, .25];
const DUST: [number, number] = [.25, .33];
const LOCK_1: [number, number] = [.33, .42];
const LOCK_3: [number, number] = [.42, .5];
const ROOF: [number, number] = [.5, .8];
const TUCK: [number, number] = [.8, .95];
const THUMB: [number, number] = [.95, 1];

type Part = {
    id: string; name: string; score?: keyof Drawing['scores']; parent?: string;
    angle?: number; stage?: [number, number]; side?: Panel['side']; curve?: Panel['foldCurve'];
};

const DEG = Math.PI / 180;
const smooth = (u: number) => u * u * (3 - 2 * u);

/**
 * The gable top is one movement: as the two roofs lean in by `lean`, each gusset leans in between
 * them and its wings turn back on its diagonal creases until they lie under the roofs. With
 * k = (W / 2) / roof, a wing stands at `wing` to its roof (90° on the open tube, 180° shut), the
 * gusset leans by `gusset`, and the two are folded by `diagonal` on the crease between them.
 */
function gableFold(k: number, lean: number) {
    const s = Math.sin(lean * DEG), c = Math.cos(lean * DEG);
    const sin = Math.max(0, Math.min(1, (k - s) / (k * c)));
    const wing = Math.PI - Math.asin(sin);
    const gusset = Math.asin(Math.max(-1, Math.min(1, -k * Math.cos(wing))));
    // The wing's plane holds the roof's side edge and the direction it has turned to.
    const edge = [0, s, c], out = [-Math.cos(wing), Math.sin(wing) * c, -Math.sin(wing) * s];
    const normal = [out[1] * edge[2] - out[2] * edge[1], out[2] * edge[0] - out[0] * edge[2], out[0] * edge[1] - out[1] * edge[0]];
    const diagonal = Math.acos(Math.max(-1, Math.min(1, normal[0] * Math.cos(gusset) - normal[2] * Math.sin(gusset))));
    return { wing: wing / DEG, gusset: gusset / DEG, diagonal: diagonal / DEG };
}

const STEPS = 24;

function parts(W: number, roof: number): Part[] {
    // The roofs lean in until their edges meet over the middle of the box.
    const k = Math.min(1, W / 2 / roof), lean = Math.asin(k) / DEG;
    const shut = gableFold(k, lean);
    // A roof turns evenly through its stage; these follow it point by point.
    const follow = (of: (fold: ReturnType<typeof gableFold>) => number) =>
        Array.from({ length: STEPS }, (_, i) => ({ at: (i + 1) / STEPS, angle: of(gableFold(k, lean * (i + 1) / STEPS)) }));
    const gusset = follow(f => f.gusset), wing = follow(f => -f.diagonal);
    // The roof's glue tab is on the tube's glue crease: square to its roof once the tube stands, then a wing of gusset 4.
    const [from, mid, end] = [WALLS[1], ROOF[0], ROOF[1]];
    const tab = [
        ...Array.from({ length: STEPS }, (_, i) => ({ at: smooth(from * (i + 1) / STEPS / end), angle: 90 * smooth((i + 1) / STEPS) })),
        { at: smooth(mid / end), angle: 90 },
        ...Array.from({ length: STEPS }, (_, i) => {
            const u = (i + 1) / STEPS;
            return { at: smooth((mid + (end - mid) * u) / end), angle: gableFold(k, lean * smooth(u)).wing };
        }),
    ];
    return [
        // Wall 1, the length panel beside the glue flap, is the front: it stands still and faces the viewer.
        { id: 'wall-1', name: 'Wall 1' },
        { id: 'wall-2', name: 'Wall 2', score: 'wall-1-2', parent: 'wall-1', stage: WALLS },
        { id: 'wall-3', name: 'Wall 3', score: 'wall-2-3', parent: 'wall-2', stage: WALLS },
        { id: 'wall-4', name: 'Wall 4', score: 'wall-3-4', parent: 'wall-3', stage: WALLS },
        { id: 'glue', name: 'Glue Flap', score: 'glue', parent: 'wall-1', stage: WALLS, side: 'inside' },
        { id: 'bottom-2', name: 'Bottom Dust Flap 2', score: 'bottom-2', parent: 'wall-2', stage: DUST },
        { id: 'bottom-4', name: 'Bottom Dust Flap 4', score: 'bottom-4', parent: 'wall-4', stage: DUST },
        { id: 'bottom-1', name: 'Bottom Lock Flap 1', score: 'bottom-1', parent: 'wall-1', stage: LOCK_1 },
        { id: 'bottom-3', name: 'Bottom Lock Flap 3', score: 'bottom-3', parent: 'wall-3', stage: LOCK_3 },
        { id: 'roof-1', name: 'Roof 1', score: 'roof-1', parent: 'wall-1', angle: lean, stage: ROOF },
        { id: 'roof-3', name: 'Roof 3', score: 'roof-3', parent: 'wall-3', angle: lean, stage: ROOF },
        { id: 'gusset-2', name: 'Gusset 2', score: 'gusset-2', parent: 'wall-2', angle: shut.gusset, stage: ROOF, curve: gusset },
        { id: 'gusset-4', name: 'Gusset 4', score: 'gusset-4', parent: 'wall-4', angle: shut.gusset, stage: ROOF, curve: gusset },
        { id: 'gusset-2-left', name: 'Gusset 2 Left Wing', score: 'gusset-2-left', parent: 'gusset-2', angle: -shut.diagonal, stage: ROOF, curve: wing },
        { id: 'gusset-2-right', name: 'Gusset 2 Right Wing', score: 'gusset-2-right', parent: 'gusset-2', angle: -shut.diagonal, stage: ROOF, curve: wing },
        { id: 'gusset-4-left', name: 'Gusset 4 Left Wing', score: 'gusset-4-left', parent: 'gusset-4', angle: -shut.diagonal, stage: ROOF, curve: wing },
        { id: 'gusset-4-right', name: 'Gusset 4 Right Wing', score: 'gusset-4-right', parent: 'gusset-4', angle: -shut.diagonal, stage: ROOF, curve: wing },
        { id: 'roof-tab', name: 'Roof Glue Tab', score: 'roof-tab', parent: 'roof-1', angle: 180, stage: [0, end], side: 'inside', curve: tab },
        { id: 'roof-tab-foot', name: 'Roof Glue Tab Foot', score: 'roof-tab-diagonal', parent: 'roof-tab', angle: -shut.diagonal, stage: ROOF, side: 'inside', curve: wing },
        { id: 'tuck', name: 'Tuck Flap', score: 'tuck', parent: 'roof-3', angle: 180 - 2 * lean, stage: TUCK },
        { id: 'thumb', name: 'Thumb Tab', score: 'thumb', parent: 'tuck', angle: 0, stage: THUMB },
    ];
}

function sheet(d: Drawing, bleed: number, W: number): DielineResult {
    const face = (id: keyof Drawing['faces']) => ring(d.faces[id].map(p => pt(p.x, p.y)));
    const score = (id: keyof Drawing['scores']) => {
        const [x, y, u, v] = d.scores[id];
        return hinge(pt(x, y), pt(u, v));
    };
    const panels = parts(W, d.rules.roof).map((part): Panel => {
        const panel: Panel = {
            id: part.id, name: part.name, polygon: face(part.id as keyof Drawing['faces']),
            foldAngle: part.parent ? part.angle ?? 90 : 0, side: part.side ?? 'outside',
        };
        if (part.parent) panel.parentId = part.parent;
        if (part.stage) panel.foldStage = part.stage;
        if (part.score) panel.hinge = score(part.score);
        if (part.curve) Object.assign(panel, { foldCurve: part.curve, foldCurveEase: 'linear' });
        return panel;
    });
    const by = (id: string) => panels.find(p => p.id === id)!;
    const [slot1, slot3, slotTuck] = d.cut.slice(1).map(ring);
    by('roof-1').holes = slot1 ? [slot1] : [];
    by('roof-1').slits = d.openCut[0].slice(1).map((p, i) => ({ a: d.openCut[0][i], b: p }));
    by('roof-3').holes = slot3 ? [slot3] : [];
    by('tuck').holes = [...(slotTuck ? [slotTuck] : []), face('thumb')];
    // A wing hangs on its gusset in the fold tree; the crease to its roof is board all the same.
    by('roof-1').joinedEdges = [score('roof-1-2')];
    by('roof-3').joinedEdges = [score('roof-2-3'), score('roof-3-4')];
    by('gusset-2-left').joinedEdges = [score('roof-1-2')];
    by('gusset-2-right').joinedEdges = [score('roof-2-3')];
    by('gusset-4-left').joinedEdges = [score('roof-3-4')];

    const faces = panels.map(p => p.polygon);
    const bleedPath = bleed <= 0 ? '' : polygonsToPath([d.printEdge(bleed)]);
    return {
        panels,
        cutPath: [polygonsToPath(d.cut), ...d.openCut.map(openPath)].join(' '),
        creasePaths: Object.keys(d.scores).map(id => {
            const { a, b } = score(id as keyof Drawing['scores']);
            return openPath([a, b]);
        }),
        safePath: polygonsToPath(offset(faces, -SAFE_MM)), bleed, bleedPath, dxfBleed: bleed > 0,
        overallSize: { width: d.width, height: d.height },
        // Pacdora's sheet label starts at the glue flap's edge and leaves a roof tab past it out (415.5 beside a cut of
        // 424.5 at 100 x 100 x 150, 30 December 2026).
        ...(d.left > 1e-6 ? { editorLeft: d.left, editorWidth: Number((d.width - d.left).toFixed(6)) } : {}),
    };
}

export function generateTuckEndHandle(params: BoxParams): DielineResult {
    // The width is never above the length: Pacdora draws 70.6 x 80.6 as 70.6 x 70.6.
    const { L, W, H, board, rules } = tuckEndHandle112043Details(params);
    // A size the customer has set in the Details panel replaces the rule's; everything else stays the box's own.
    const f = resolveFlaps(params);
    const given = (key: FlapKey) => {
        const v = params.flapSizes?.[key];
        return v !== undefined && v !== null && Number.isFinite(Number(v));
    };
    const mine = { ...rules }, stock = { ...board, relief: { ...board.relief } };
    if (given('glue')) mine.glue = f.glue;
    if (given('notchDepth')) {
        // The bottom crease follows the lock the customer sets.
        mine.lock = f.notchDepth;
        mine.depth = W / 2 + f.notchDepth;
    }
    if (given('sideTab')) {
        // A dust flap set deeper than the lock flaps is the deepest part of the sheet.
        mine.dust = rules.ears[0] + f.sideTab;
        mine.depth = Math.max(mine.depth, mine.dust);
    }
    if (given('sideTabRadius')) {
        // The customer's radius is for every corner of the bottom, the end ones included.
        mine.lockR = f.sideTabRadius;
        mine.endR = f.sideTabRadius;
    }
    if (given('baseRadius') || given('baseRaise')) stock.relief = { r: f.baseRadius, h: f.baseRadius - f.baseRaise };
    if (given('roof')) mine.roof = f.roof;
    if (given('tuckRadius')) mine.tuckR = f.tuckRadius;
    if (given('ridge')) stock.ridge = f.ridge;
    if (given('thumbWidth')) mine.thumbR = f.thumbWidth / 2;
    if (given('lockOffset') || given('tuckRadius')) mine.thumbDrop = f.lockOffset;
    if (given('handleWidth')) mine.slotW = f.handleWidth;
    if (given('handleHeight')) mine.slotH = f.handleHeight;
    if (given('handleRadius')) mine.slotR = f.handleRadius;
    if (given('handleTop') || given('ridge') || given('roof')) mine.slotRise = f.handleTop + stock.ridge;
    const drawing = tuckEndHandleDrawing(L, W, H, stock, mine);
    const { t } = dims(params);
    return { ...sheet(drawing, f.bleed, W), sizes: tuckEndHandle112043Sizes(L, W, H, t, params.measuredEditorStock, params.typedThickness) };
}
