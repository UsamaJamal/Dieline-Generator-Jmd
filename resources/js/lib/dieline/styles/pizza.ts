import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import measured from '../reference/default-156216-editor.json';
import margins from '../reference/pizza-156216-bleeds.json';
import { svgPathToPolylines } from '../svgPath';
import { arcPoints, polygonsToPath, pt, rect, segmentToPath } from '../geometry';
import { pizzaBoard } from '../pizzaBoard';
import { buildDielineResult } from '../result';
import { slot } from './options';
import { dims, hinge } from './parts';

/**
 * Pizza box laid out like Pacdora's (model 156216, 265 × 267 × 47 mm, E-flute). Length runs down the
 * sheet, width across it, all three crease to crease. The base carries a double front wall (a rim,
 * then a lip whose two tabs lock into slots in the base) and two side walls with a wing at each end.
 * Behind its back wall hangs the lid, with a tuck flap on each side and one in front.
 *
 *            [ lip   ]
 *   [wing |  [ front ]  | wing]
 *   [side |  [ base  ]  | side]
 *   [wing |  [ back  ]  | wing]
 *   (flap |  [ lid   ]  | flap)
 *            ( flap  )
 *
 * Panel ids are older than these names: 'lid' is the base, 'base' the lid (saved colours go by them).
 */
const PIZZA = {
    tabEase: 0.5,
    flapSlope: Math.tan((20 * Math.PI) / 180),
    flapCorner: 15,
    notch: 9,
    thumb: 7.5,
    grip: 10,
} as const;

/**
 * A tuck flap of the lid, as points (along its crease, away from it): ends sloping in 20°, round
 * corners and a shallow recess `recess` wide in the middle of its free edge.
 */
function tuckFlap(length: number, reach: number, recess: number, notch?: number): [number, number][] {
    const r = notch === undefined ? Math.min(PIZZA.flapCorner, reach / 3) : PIZZA.flapCorner;
    const rad = (deg: number) => (deg * Math.PI) / 180;
    const start = reach * PIZZA.flapSlope + r * Math.tan(rad(35));
    const corner = arcPoints(pt(start, reach - r), r, rad(160), rad(90), 12).map((q): [number, number] => [q.x, q.y]);
    const depth = notch ?? Math.min(PIZZA.notch, reach * 0.2);
    const inner = Math.min(recess, length - 2 * start - depth - 4);
    const half: [number, number][] = [
        [0, 0],
        ...corner,
        ...(inner > 2 * depth ? ([[length / 2 - inner / 2 - depth / 2, reach], [length / 2 - inner / 2, reach - depth]] as [number, number][]) : []),
    ];
    return [...half, ...half.map(([s, d]): [number, number] => [length - s, d]).reverse()];
}

/**
 * The lid's front flap, `reach` long on a lid `length` long. It folds in a little past square and
 * waits there, then keeps pointing down as the lid comes over, so that it goes in behind the front
 * wall and not through it.
 */
function frontFlapFold(reach: number, length: number): Pick<Panel, 'foldStage' | 'foldAngle' | 'foldCurve' | 'foldCurveEase'> {
    const ease = (from: number, to: number, p: number) => {
        const t = Math.max(0, Math.min(1, (p - from) / (to - from)));
        return t * t * (3 - 2 * t);
    };
    const shut = 92;
    const over = Math.min(60, (Math.asin(Math.min(1, reach / length)) * 180) / Math.PI + 10);
    const at = (p: number) => (p <= 5 / 7 ? (shut + over) * ease(4 / 7, 5 / 7, p) : shut + Math.min(over, 90 * (1 - ease(6 / 7, 1, p))));
    const steps = 60;
    const curve = Array.from({ length: steps + 1 }, (_, i) => 4 / 7 + (3 / 7) * (i / steps)).map((p) => ({ at: ease(4 / 7, 1, p), angle: at(p) }));
    return { foldStage: [4 / 7, 1], foldAngle: shut, foldCurve: curve.slice(1, -1), foldCurveEase: 'linear' };
}

function editorMargin(params: BoxParams) {
    const stock = params.pizzaStock;
    if (!params.measuredPaperPreset || !stock || pizzaBoard(params).flapReach === undefined) return undefined;
    if (stock === 'corrugated-e') return measured;
    const profile = margins[stock as keyof typeof margins];
    return profile?.t === params.thickness ? profile : undefined;
}

export function pizzaPanels(params: BoxParams): Panel[] {
    const { L, W, D: H } = dims(params);
    const { wallDeduction, lidShort, rim, ease, half, lipExtra, lipShort, lipInset, wingSlant, sideRecess, notch, bevel, taper, flapReach: measuredFlap } = pizzaBoard(params);
    const paper = rim === 0;
    // On thicker flutes the front wings sit behind the narrow rim. Lock the front
    // before bringing up the sides so the lip never swings through a standing wing.
    const frontFirst = measuredFlap !== undefined && !paper && rim <= ease;
    const stage = (index: number): [number, number] => {
        const start = frontFirst && index < 4 ? (index + 2) % 4 : index;
        return [start / 7, (start + 1) / 7];
    };
    const slotH = rim;
    const mid = W / 2;

    // The slots in the base: a fifth of the width each, as far apart as they are long.
    const slotW = Math.max(6, Math.round(W / 5));
    const slotMids = [mid - slotW, mid + slotW];

    // Front wall, rim and lip, with a round finger hole on the rim.
    const wallTop = -H;
    const rimTop = wallTop - rim;
    const tabEnd = rimTop - (H + lipExtra);
    const lipEnd = rimTop - (H - lipShort);
    const gripR = Math.min(PIZZA.grip, H * 0.4, W * 0.15);
    // Use finer chords around the finger hole on measured paper sheets.
    const gripSteps = paper && editorMargin(params) ? 48 : 24;
    const gripAt = pt(mid, wallTop - rim / 2);
    const a0 = Math.asin(rim / 2 / gripR);
    const gripX = gripR * Math.cos(a0);
    const tabs = slotMids.flatMap((x) => {
        const foot = slotW / 2 - PIZZA.tabEase;
        return [pt(x - foot, lipEnd), pt(x - foot + taper, tabEnd), pt(x + foot - taper, tabEnd), pt(x + foot, lipEnd)];
    });
    // The lip stands at the rim's inner edge and leans until its tabs go down the middle of the slots.
    const reach = H + lipExtra;
    const lean = Math.atan((rim - slotH / 2) / H);
    const deg = (v: number) => (v * 180) / Math.PI;
    const overSlot = rim - reach * Math.sin(lean);
    // For B/C/A hold the strip upright while the lip turns down. Then lower it
    // with the tabs vertical over the slots, ending half way across their depth.
    const frames = frontFirst ? [{ at: 0.5, rim: 0, lip: 180 }] : [60, 70, 80].map((angle, i) => {
        const left = rim * Math.sin((angle * Math.PI) / 180);
        return { at: 0.5 + i / 6, rim: angle, lip: 180 - deg(Math.asin((overSlot - left) / reach)) - angle };
    });
    const rimPart = (id: string, polygon: Pt[], a: Pt, b: Pt): Panel => ({
        id,
        name: 'Front Rim',
        polygon,
        hinge: hinge(a, b),
        parentId: 'lid-band',
        foldAngle: 90,
        foldStage: stage(3),
        foldCurve: frames.map((f) => ({ at: f.at, angle: f.rim })),
        side: 'outside',
    });

    // The wings at the front leave the middle slot's width between them, those at the back end with the back wall.
    const sideH = Math.max(H - wallDeduction, 4);
    const wingTop = ease - (W - slotW) / 2;
    const slantTop = wingTop < wallTop ? (wingSlant * Math.min(1, (wallTop - wingTop) / 20)) : 0;
    const frontWing = [
        pt(0, ease),
        pt(-sideH, ease),
        pt(-sideH, wingTop),
        pt(-half - slantTop, wingTop),
        ...(wingTop < wallTop ? [pt(-half, wallTop)] : []),
        pt(-half, 0),
    ];
    const backEnd = Math.min(L + H, L - ease + W / 2 - 1);
    const backWing = [pt(0, L - ease), pt(-half, L), pt(-half, backEnd), pt(-sideH, backEnd), pt(-sideH, L - ease)];

    // The lid, shorter than the base by the double front wall.
    const top = L + H;
    const lidEnd = top + L - lidShort;
    const sideLength = lidEnd - top - ease;
    const frontLength = W - 2 * ease;
    // A deep box's flaps stop where they would narrow to half their crease.
    const flapReach = (length: number) => measuredFlap ?? Math.min(sideH, length / 4 / PIZZA.flapSlope);
    const frontFlap = tuckFlap(frontLength, flapReach(frontLength), sideRecess ?? Math.round(frontLength / 3), notch);
    const sideFlap = tuckFlap(sideLength, flapReach(sideLength), sideRecess ?? Math.round(L / 3), notch);
    const thumbR = Math.min(PIZZA.thumb, W * 0.1, flapReach(frontLength) * 0.4);
    const bumpHeight = measuredFlap === undefined ? ease : wallDeduction;
    const bumps = slotMids.map((x) => [pt(x - slotW / 2, top), pt(x - slotW / 2 + 0.5, top - bumpHeight), pt(x + slotW / 2 - 0.5, top - bumpHeight), pt(x + slotW / 2, top)]);
    const bumpGaps = slotMids.map((x) => hinge(pt(x - slotW / 2, top), pt(x + slotW / 2, top)));

    const locks = slotMids.map(x => [
        pt(x - slotW / 2, 0), pt(x - slotW / 2 + 0.5, ease),
        pt(x + slotW / 2 - 0.5, ease), pt(x + slotW / 2, 0),
    ]);
    const lockGaps = locks.map(q => hinge(q[0], q[3]));
    const mirror = (poly: Pt[]) => poly.map((q) => pt(W - q.x, q.y)).reverse();
    const sides = (['left', 'right'] as const).flatMap((side): Panel[] => {
        const right = side === 'right';
        const name = right ? 'Right' : 'Left';
        const poly = (p: Pt[]) => (right ? mirror(p) : p);
        const seg = (a: Pt, b: Pt) => (right ? hinge(pt(W - b.x, b.y), pt(W - a.x, a.y)) : hinge(a, b));
        const wall = `lid-${side}`;
        return [
            {
                id: wall,
                name: `${name} Wall`,
                polygon: poly(rect(-sideH, ease, sideH, L - 2 * ease)),
                hinge: seg(pt(0, ease), pt(0, L - ease)),
                parentId: 'lid',
                foldAngle: 90,
                foldStage: stage(1),
                side: 'outside',
            },
            {
                id: `${wall}-top`,
                name: `${name} Front Wing`,
                polygon: poly(frontWing),
                hinge: seg(pt(-sideH, ease), pt(0, ease)),
                parentId: wall,
                foldAngle: 90,
                foldStage: stage(0),
                side: 'inside',
            },
            {
                id: `${wall}-bottom`,
                name: `${name} Back Wing`,
                polygon: poly(backWing),
                hinge: seg(pt(-sideH, L - ease), pt(0, L - ease)),
                parentId: wall,
                foldAngle: 90,
                foldStage: stage(0),
                side: 'inside',
            },
            {
                id: side,
                name: `Lid ${name} Flap`,
                polygon: poly(sideFlap.map(([s, d]) => pt(ease - d, top + ease + s))),
                hinge: seg(pt(ease, top + ease), pt(ease, lidEnd)),
                parentId: 'base',
                foldAngle: 90,
                foldStage: [4 / 7, 5 / 7],
                side: 'outside',
            },
        ];
    });

    return [
        {
            id: 'base',
            name: 'Lid',
            polygon: [
                pt(-half, top),
                ...bumps.flat(),
                pt(W + half, top),
                pt(W - ease, top + ease),
                pt(W - ease, lidEnd),
                // The thumb tab, cut out of the front flap.
                ...arcPoints(pt(mid, lidEnd), thumbR, 0, Math.PI, 24),
                pt(ease, lidEnd),
                pt(ease, top + ease),
            ],
            hinge: hinge(pt(-half, top), pt(W + half, top)),
            hingeGaps: bumpGaps,
            parentId: 'back',
            foldAngle: 90,
            foldStage: [6 / 7, 1],
            side: 'outside',
        },
        {
            id: 'back',
            name: 'Back',
            polygon: [pt(-half, L), pt(W + half, L), pt(W + half, top), ...[...bumps].reverse().flatMap((b) => [...b].reverse()), pt(-half, top)],
            hinge: hinge(pt(-half, L), pt(W + half, L)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [5 / 7, 6 / 7],
            side: 'outside',
        },
        {
            id: 'lid',
            name: 'Base',
            polygon: [pt(-half, 0), ...(paper ? locks.flat() : []), pt(W + half, 0), pt(W, ease), pt(W, L - ease), pt(W + half, L), pt(-half, L), pt(0, L - ease), pt(0, ease)],
            holes: paper ? undefined : slotMids.map((x) => slot(x, slotH / 2, slotW, slotH)),
            foldAngle: 0,
            side: 'outside',
        },
        {
            id: 'lid-band',
            name: 'Front',
            polygon: [pt(-half, 0), pt(-half, wallTop), ...arcPoints(gripAt, gripR, Math.PI - a0, a0, gripSteps), pt(W + half, wallTop), pt(W + half, 0), ...(paper ? locks.flat().reverse() : [])],
            ...(paper ? { hingeGaps: lockGaps } : {}),
            hinge: hinge(pt(-half, 0), pt(W + half, 0)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: stage(2),
            side: 'outside',
        },
        // Paper folds straight over at the front. Corrugated stock has a separate
        // double-crease rim split into two faces by the finger hole.
        ...(paper ? [] : [rimPart(
            'lid-rim',
            [pt(-half, wallTop), pt(lipInset, rimTop), ...arcPoints(gripAt, gripR, Math.PI + a0, Math.PI - a0, 6)],
            pt(-half, wallTop),
            pt(mid - gripX, wallTop),
        ),
        {
            ...rimPart('lid-rim-right', [...arcPoints(gripAt, gripR, a0, -a0, 6), pt(W - lipInset, rimTop), pt(W + half, wallTop)], pt(mid + gripX, wallTop), pt(W + half, wallTop)),
            faceOf: 'lid-rim',
        }]),
        {
            id: 'lid-lip',
            name: 'Front Locking Lip',
            polygon: [
                ...(paper ? [pt(-half, rimTop), pt(lipInset, rimTop - bevel)] : [pt(lipInset, rimTop)]),
                pt(lipInset, lipEnd), ...tabs, pt(W - lipInset, lipEnd),
                ...(paper ? [pt(W - lipInset, rimTop - bevel), pt(W + half, rimTop)] : [pt(W - lipInset, rimTop)]),
                ...arcPoints(gripAt, gripR, -a0, -Math.PI + a0, gripSteps),
            ],
            hinge: hinge(pt(paper ? -half : lipInset, rimTop), pt(W - (paper ? -half : lipInset), rimTop)),
            hingeGaps: [hinge(pt(mid - gripX, rimTop), pt(mid + gripX, rimTop))],
            parentId: paper ? 'lid-band' : 'lid-rim',
            // A single paper fold returns on the free side of the wall, clear of
            // the floor until the tabs come to rest against its front cut.
            foldAngle: paper ? -180 : 90 + deg(lean),
            foldStage: stage(3),
            foldCurve: paper ? undefined : frames.map((f) => ({ at: f.at, angle: f.lip })),
            side: 'inside',
        },
        ...sides,
        {
            id: 'front',
            name: 'Lid Front Flap',
            polygon: [
                ...frontFlap.map(([s, d]) => pt(ease + s, lidEnd + d)),
                ...arcPoints(pt(mid, lidEnd), thumbR, 0, Math.PI, 24),
            ],
            hinge: hinge(pt(ease, lidEnd), pt(W - ease, lidEnd)),
            hingeGaps: [hinge(pt(mid - thumbR, lidEnd), pt(mid + thumbR, lidEnd))],
            parentId: 'base',
            ...frontFlapFold(flapReach(frontLength), L - lidShort),
            stackLayer: 2,
            side: 'outside',
        },
    ];
}

/** On the editor's paper front the three scores extend past the clefts by
 * the difference between the grip diameter and its chord at half the bevel.
 * Leave the shared knife outline independent of this print registration. */
function paperFront(sheet: DielineResult, bevel: number) {
    const front = sheet.panels.find(p => p.id === 'lid-band')!;
    const { a, b } = front.hinge!;
    const offset = 2 * (PIZZA.grip - Math.sqrt(PIZZA.grip ** 2 - (bevel / 2) ** 2));
    front.polygon = front.polygon.map(p => {
        if (p.x === a.x) return p;
        const dx = p.x === b.x || p.y >= a.y ? offset : offset / 2;
        return pt(p.x + dx, p.y);
    });
    sheet.creasePaths = sheet.creasePaths.map(path => {
        const [u, v] = svgPathToPolylines(path)[0].pts;
        if (u.y !== a.y || v.y !== a.y) return path;
        return segmentToPath({ a: pt(u.x + offset, u.y), b: pt(v.x + offset, v.y) });
    });
}

export function generatePizzaBox(params: BoxParams): DielineResult {
    const sheet = buildDielineResult(pizzaPanels(params), { bleed: 5 });
    const margin = editorMargin(params);
    if (margin) {
        const { bevel } = pizzaBoard(params);
        if (bevel) paperFront(sheet, bevel);
        // The editor uses quadratic joins on this 5 mm print outline.
        // Offsetting the circular knife arcs differs by up to 0.041 mm.
        sheet.bleedPath = polygonsToPath(svgPathToPolylines(margin.bleed, { precise: true })
            .map(path => path.pts.map(p => pt(p.x - margin.bleedMm, p.y - margin.bleedMm))));
        sheet.dxfBleed = true;
    }
    return sheet;
}
