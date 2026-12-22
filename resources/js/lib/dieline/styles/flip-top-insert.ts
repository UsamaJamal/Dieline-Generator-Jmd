import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { linerPanel } from '../flapSpecs';
import { arcPoints, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { flipTopGiftSizes, rollEndPanels, withRollEndPrintMargin } from './mailer';
import insert150170 from '../reference/flip-insert-150170-editor.json';
import { dims, fillet, hinge } from './parts';
import { measuredFlipInsert150170 } from './flipInsert150170Editor';
import { flipInsert150170Samples, isFlipInsert150170, isFlipInsert150170E } from './flipInsert150170Profile';

/** When each piece of the insert folds, as on Pacdora's 3D slider: the box's walls go before it, its lid after. */
export const INSERT_STAGES = {
    flaps: [0.39, 0.49] as [number, number],
    over: [0.43, 0.63] as [number, number],
    settle: [0.63, 0.66] as [number, number],
    doors: [0.66, 0.78] as [number, number],
};
const STAGES = INSERT_STAGES;

/** The mailer's walls in its own fold, and here: front and back with their corner flaps, the sides, both rolled over. */
const WALLS: [number, number][] = [[0, 0], [0.14, 0.05], [0.2, 0.09], [0.3, 0.17]];
/** The lid's side flaps and its front flap's together, then the lid, then its front flap. */
const LID: Record<string, [number, number]> = {
    'lid-dust-left': [0.78, 0.84],
    'lid-dust-right': [0.78, 0.84],
    'lid-front-ear-left': [0.78, 0.84],
    'lid-front-ear-right': [0.78, 0.84],
    lid: [0.84, 0.96],
    'lid-front': [0.94, 1],
};

function boxStages(panels: Panel[]): Panel[] {
    // One side is rolled over after the other where they would meet.
    const done = panels.find((p) => p.id === 'side-right-inner')!.foldStage![1];
    const walls: [number, number][] = [...WALLS, [done, 0.39]];
    const at = (p: number) => {
        const i = Math.max(1, walls.findIndex(([from]) => p <= from));
        const [[a, x], [b, y]] = [walls[i - 1], walls[i]];
        return x + ((p - a) / (b - a)) * (y - x);
    };
    return panels.map((p) => (p.foldStage ? { ...p, foldStage: LID[p.id] ?? (p.foldStage.map(at) as [number, number]) } : p));
}

const smooth = (u: number) => u * u * (3 - 2 * u);

/**
 * Flip top box with a rectangular insert (Pacdora 150170, from its 313 × 202 × 62 mm sheet in 1.5 mm E-flute:
 * 574 × 850 mm flat): the flip top gift box's cut, its lid at the top of the sheet, and at the foot an insert
 * joined to the front wall. That folds over into the box, flaps down, and the two doors cut in it are pushed
 * in: each door's wall and the strips at its ends go down side by side, so that the ledge between them stays level.
 */
export function flipTopInsertPanels(params: BoxParams): Panel[] {
    const sizes = flipTopGiftSizes(params);
    const stock = params.measuredEditorStock;
    if (stock && isFlipInsert150170(params) && flipInsert150170Samples[stock].faces.length === 29) sizes.rollW = 0;
    const { Lbase: L, Wbase: W, front } = sizes;
    const f = resolveFlaps(params);
    const s = linerPanel(params);
    const y0 = W + front;
    const y1 = y0 + s.height;
    const [x0, x1] = [(L - s.length) / 2, (L + s.length) / 2];
    const { t } = dims(params);
    const same = { side: 'outside' as const };

    /** A flap `s.deep` out from a crease, its sides slanted in and its corners round. */
    const flap = (a: Pt, b: Pt, out: Pt, angle: number): Pt[] => {
        const slant = Math.tan((angle * Math.PI) / 180);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
        const at = (u: number, v: number) => pt(a.x + ux * u + out.x * v, a.y + uy * u + out.y * v);
        const sharp = [at(0, 0), at(s.deep * slant, s.deep), at(len - s.deep * slant, s.deep), at(len, 0)];
        const steps = sizes.measuredInsert ? 24 : 8;
        return fillet(fillet(sharp, 2, f.linerRadius, steps), 1, f.linerRadius, steps);
    };

    const mid = L / 2;
    const tall = f.linerHeight + 2 * f.linerStrip;
    const [top, foot] = [(y0 + y1 - tall) / 2, (y0 + y1 + tall) / 2];
    const [rowA, rowB] = [top + f.linerStrip, foot - f.linerStrip];
    const thumbs = [-1, 1].map((up) =>
        arcPoints(pt(0, 0), 1, up < 0 ? -Math.PI : 0, up < 0 ? 0 : Math.PI, sizes.measuredInsert ? 48 : 16)
            .map((q) => pt(mid + f.linerThumb * q.x, (up < 0 ? top : foot) + f.linerThumbDepth * q.y)),
    );

    const panels = boxStages(rollEndPanels(sizes));

    // The hole the doors leave: across their walls, narrower in the rows of the end strips.
    const [doorL, doorR] = [mid - f.linerLength / 2, mid + f.linerLength / 2];
    const [endL, endR] = [mid - f.linerStripLength / 2, mid + f.linerStripLength / 2];
    const outline = [pt(endL, top), pt(endR, top), pt(endR, rowA), pt(doorR, rowA), pt(doorR, rowB), pt(endR, rowB), pt(endR, foot), pt(endL, foot), pt(endL, rowB), pt(doorL, rowB), pt(doorL, rowA), pt(endL, rowA)];
    const hole = [pt(endL, top), ...thumbs[0], ...outline.slice(1, 7), ...thumbs[1], ...outline.slice(7)];

    // Folded over, the back flap would scrape the back wall: it is held in further until the insert lies in the box.
    const tuck = Math.max(0, (s.height ** 2 + s.deep ** 2 - (W - 1) ** 2) / (2 * s.height * s.deep));
    const held = 90 + (Math.asin(Math.min(0.9, tuck)) * 180) / Math.PI + 2;
    const flapAt = (p: number) => smooth((p - STAGES.flaps[0]) / (STAGES.settle[1] - STAGES.flaps[0]));

    panels.push(
        { id: 'insert', name: 'Insert', polygon: rect(x0, y0, s.length, s.height), holes: [hole], hinge: hinge(pt(x0, y0), pt(x1, y0)), parentId: 'front', foldAngle: 90, foldStage: STAGES.over, ...same },
        { id: 'insert-left', name: 'Insert Left Flap', polygon: flap(pt(x0, y0 + t), pt(x0, y1), pt(-1, 0), f.linerAngle), hinge: hinge(pt(x0, y0 + t), pt(x0, y1)), parentId: 'insert', foldAngle: 90, foldStage: STAGES.flaps, ...same },
        { id: 'insert-right', name: 'Insert Right Flap', polygon: flap(pt(x1, y0 + t), pt(x1, y1), pt(1, 0), f.linerAngle), hinge: hinge(pt(x1, y0 + t), pt(x1, y1)), parentId: 'insert', foldAngle: 90, foldStage: STAGES.flaps, ...same },
        {
            id: 'insert-back',
            name: 'Insert Back Flap',
            polygon: flap(pt(x0, y1), pt(x1, y1), pt(0, 1), f.linerEndAngle),
            hinge: hinge(pt(x0, y1), pt(x1, y1)),
            parentId: 'insert',
            foldAngle: 90,
            foldStage: [STAGES.flaps[0], STAGES.settle[1]],
            foldCurve: [{ at: flapAt(STAGES.flaps[1]), angle: held }, { at: flapAt(STAGES.settle[0]), angle: held }, { at: 1, angle: 90 }],
            ...same,
        },
    );
    for (const [name, sx, door, end] of [['left', 1, doorL, endL], ['right', -1, doorR, endR]] as const) {
        const Name = name === 'left' ? 'Left' : 'Right';
        const [doorEdge, endEdge] = [door + sx * f.linerWall, end + sx * f.linerWall];
        // The middle of each end strip is bare where the doors meet, as the thumb holes are the insert's.
        panels.push(
            { id: `door-${name}`, name: `${Name} Door Wall`, polygon: [pt(door, rowA), pt(doorEdge, rowA), pt(doorEdge, rowB), pt(door, rowB)], hinge: hinge(pt(door, rowA), pt(door, rowB)), parentId: 'insert', foldAngle: 90, foldStage: STAGES.doors, ...same },
            {
                id: `ledge-${name}`,
                name: `${Name} Door Ledge`,
                polygon: [pt(doorEdge, rowA), pt(endEdge, rowA), pt(endEdge, top), pt(mid, top), pt(mid, foot), pt(endEdge, foot), pt(endEdge, rowB), pt(doorEdge, rowB)],
                hinge: hinge(pt(doorEdge, rowA), pt(doorEdge, rowB)),
                parentId: `door-${name}`,
                foldAngle: -90,
                foldStage: STAGES.doors,
                // The end strips are joined to it, and come down with it.
                creases: [{ a: pt(endEdge, top), b: pt(endEdge, rowA) }, { a: pt(endEdge, rowB), b: pt(endEdge, foot) }],
                ...same,
            },
        );
        for (const [where, a, b] of [['top', top, rowA], ['foot', rowB, foot]] as const) {
            panels.push({
                id: `strip-${name}-${where}`,
                name: `${Name} Door End Strip`,
                polygon: [pt(end, a), pt(endEdge, a), pt(endEdge, b), pt(end, b)],
                hinge: hinge(pt(end, a), pt(end, b)),
                parentId: 'insert',
                foldAngle: 90,
                foldStage: STAGES.doors,
                ...same,
            });
        }
    }
    return panels;
}

/** Laid out as Pacdora's sheet: the lid at the top, then the back wall, the base, the front wall and the insert. */
export function generateFlipTopInsert(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const panels = flipTopInsertPanels(params);
    const bleed = resolveFlaps(params).bleed;
    const sizes = {
        // At E 1.5 this gives 298 × 200 × 60 inside and 314 × 204.5 × 63 outside.
        inner: { length: round(L - 10 * t), width: round(W - (4 / 3) * t), depth: round(D - (4 / 3) * t) },
        knife: { length: round(L), width: round(W), depth: round(D) },
        outer: { length: round(L + (2 / 3) * t), width: round(W + (5 / 3) * t), depth: round(D + (2 / 3) * t) },
        foldOffset: round(flipTopGiftSizes(params).rollW),
    };
    const stock = params.measuredEditorStock;
    if (stock && stock !== 'corrugated-e' && isFlipInsert150170(params)) {
        return measuredFlipInsert150170(panels, flipInsert150170Samples[stock], bleed, sizes);
    }
    const sheet = buildDielineResult(panels, {
        foldPlane: 'center',
        bleed, sizes,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        // The doors hang on the edges of the hole they leave.
        fillsHole: (p) => /^(door|ledge|strip)-/.test(p.id),
        creaseHoleEdges: panels.filter((p) => /^(door|strip)-/.test(p.id)).map((p) => p.hinge!),
    });
    if (!isFlipInsert150170E(params)) return sheet;
    return withRollEndPrintMargin(sheet, insert150170['corrugated-e']);
}
