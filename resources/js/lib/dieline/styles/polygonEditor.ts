import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { resized, stretched, type Zone, type Zones } from '../betweenSizes';
import { glueStep, octagonLock, octagonTuck } from '../pacdoraSteps';
import { dims } from './parts';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import { cleanPolygon, polygonToPath, polygonsToPath, pt, segmentToPath, signedArea, toMm, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import hexagon from '../reference/polygon-112700-editor.json';
import octagon from '../reference/polygon-113010-editor.json';

const steps: GradeRule = { glue: 0, by: ['board', 'drop', 'half', 'fine', 'trim', 'thick'] };
const REFERENCE_SIDE = 120.6;
const REFERENCE_HEIGHT = 161.6;
// One half of the last displayed inch digit, in millimetres.
const INCH_ROUND_TRIP_MM = 0.00005 * 25.4 + 1e-8;
// UnitSwitch stores eight decimals in each unit, rounding on both legs.
const STORED_ROUND_TRIP_MM = (25.4 + 1) * 0.5e-8 + 1e-12;

function matchesMeasurement(value: number, mm: number, unit: BoxParams['unit']) {
    return Math.abs(toMm(value, unit) - mm) <= (unit === 'in' ? INCH_ROUND_TRIP_MM : STORED_ROUND_TRIP_MM);
}

// Only the two catalogue presets with one side and one height. Keep the
// original Illustrator measurements for saved and manually edited boxes.
export function polygonProfile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    const sides = p.options?.sides;
    if ((p.hexagon112700SizeMode && p.hexagon112700SizeMode !== 'manufacture')
        || !p.measuredPaperPreset || !stock || stock.startsWith('corrugated-custom-')
        || p.style !== 'polygon' || (sides !== 6 && sides !== 8)
        || p.construction !== 'folding'
        || Object.entries(p.options ?? {}).some(([k, v]) => v && k !== 'sides')
        || Object.entries(p.flapSizes ?? {}).some(([k, v]) => v !== undefined && !['standard', 'bleed'].includes(k))) return;
    // 113010 follows its size; 112700 keeps its one reference size, in millimetres or inches.
    if (sides === 6 && (!matchesMeasurement(p.length, REFERENCE_SIDE, p.unit)
        || !matchesMeasurement(p.width, REFERENCE_SIDE, p.unit)
        || !matchesMeasurement(p.depth, REFERENCE_HEIGHT, p.unit))) return;

    if (sides === 8) return octagonProfile(p, stock);
    const sameCaliper = (mm: number) => matchesMeasurement(p.thickness, mm, p.unit);
    if (stock === 'corrugated-custom') return [hexagon[stock], hexagon['corrugated-custom-1']].find(row => sameCaliper(row.t));
    if (!Object.hasOwn(hexagon, stock)) return;
    const row = hexagon[stock as keyof typeof hexagon];
    if (sameCaliper(row.t)) return row;
}

/** 113010 in its measured boards, between them, and at other sizes. */
function octagonProfile(p: BoxParams, stock: string) {
    const key = stock === 'corrugated-custom' && p.thickness !== 1.5 ? stock + '-' + p.thickness : stock;
    const row = Object.hasOwn(octagon, key) ? octagon[key as keyof typeof octagon] : undefined;
    const { L, W, D, t } = dims(p);
    const own = Math.abs(L - REFERENCE_SIDE) + Math.abs(W - REFERENCE_SIDE) + Math.abs(D - REFERENCE_HEIGHT) < 1e-6;
    const drawing = row && Math.abs(row.t - t) <= 1e-7 ? row : betweenGrades(octagon, stock, t, steps);
    return drawing && (own ? drawing : octagonInSize(drawing, L, D));
}

/** The octagon with other sides than 120.6 mm or another height than 161.6 mm. */
function octagonInSize(row: (typeof octagon)['white-350g'], side: number, D: number) {
    const [ds, dD] = [side - 120.6, D - 161.6];
    const glue = glueStep(2 * side) - 16;
    const tuck = octagonTuck(side) - 15;
    const lock = octagonLock(side) - 8;
    const crease = ds - 2 * lock;
    const slant = ds / Math.SQRT2;
    const lidDeep = ds + 2 * slant;
    const walls: Zone[] = [[1, 15, glue], ...Array.from({ length: 8 }, (_, i): Zone[] => [[20 + 120.6 * i, 72 + 120.6 * i, ds / 2], [81 + 120.6 * i, 131 + 120.6 * i, ds / 2]]).flat()];
    const deep: Zone = [311, 460, dD];
    const lid: Zones = {
        // The lids hang on the fourth wall and spread past it on both sides.
        x: [[-2, -1, glue + 3 * ds - slant - tuck], [286.4, 292, tuck], [300, 370, slant], [379.2, 385, lock], [393, 483, crease], [491.2, 497, lock], [506, 575, slant], [584.2, 589.6, tuck]],
        y: [[8.2, 14, tuck], [22, 90, slant], [100.6, 106.4, lock], [115, 205, crease], [213.2, 219, lock], [230, 297, slant], deep, [475, 545, slant], [553.4, 559.2, lock], [568, 657, crease], [666, 671.8, lock], [682, 750, slant], [758.4, 764.2, tuck]],
    };
    const wall: Zones = { x: walls, y: [[-2, -1, tuck + lidDeep - ds / 2], [250, 299, ds / 2], deep, [474, 522, ds / 2]] };
    const lids = new Set(['top', 'bottom'].flatMap((end) => [end + '-lid', end + '-tuck', end + '-tuck-left', end + '-tuck-right']));
    const folds = oct.filter((name) => name !== 'wall-0');
    const place = (id: string) => (lids.has(id) ? lid : wall);
    const made = resized(row, { faces: (i) => place(oct[i]), scores: (i) => place(folds[i]) }, 0);
    // The releases beside the lid's locks are open cuts of their own.
    const cut = svgPathToPolylines(row.cut, { precise: true }).map(({ pts, closed }) => {
        const path = polygonToPath(pts.map((q) => pt(stretched(q.x, lid.x), stretched(q.y, lid.y))));
        return closed ? path : path.replace(/ Z$/, '');
    }).join(' ');
    return { ...made, cut, h: stretched(row.h, lid.y) };
}

// Source order in the two Manufacture drawings. Preserve the existing
// fold tree and hinge direction, including the mirrored bottom tucks.
const hex = [
    'glue', 'wall-3', 'wall-4', 'wall-5', 'wall-0', 'wall-1',
    'wall-2', 'top-dust-4', 'top-dust-5', 'top-dust-1', 'top-dust-2', 'bottom-dust-4',
    'bottom-dust-5', 'bottom-dust-1', 'bottom-dust-2', 'top-lid', 'top-tuck', 'bottom-lid',
    'bottom-tuck',
];
const oct = [
    'glue', 'wall-5', 'wall-6', 'wall-7', 'wall-0', 'wall-1',
    'wall-2', 'wall-3', 'wall-4', 'top-lid', 'top-tuck-left', 'top-tuck',
    'top-tuck-right', 'bottom-lid', 'bottom-tuck-left', 'bottom-tuck-right', 'bottom-tuck', 'top-dust-5',
    'top-dust-7', 'top-dust-1', 'top-dust-3', 'bottom-dust-5', 'bottom-dust-7', 'bottom-dust-1',
    'bottom-dust-3',
];

type Drawing = NonNullable<ReturnType<typeof polygonProfile>>;

/** Geometry and flap controls share the captured millimetres after an equivalent unit switch. */
export function measuredPolygonParams(p: BoxParams, row: Drawing): BoxParams {
    if (p.options?.sides !== 6 || (p.unit === 'mm' && p.length === REFERENCE_SIDE && p.width === REFERENCE_SIDE
        && p.depth === REFERENCE_HEIGHT && p.thickness === row.t)) return p;
    const bleed = p.flapSizes?.bleed;
    return {
        ...p,
        unit: 'mm',
        length: REFERENCE_SIDE,
        width: REFERENCE_SIDE,
        depth: REFERENCE_HEIGHT,
        thickness: row.t,
        ...(bleed === undefined ? {} : {
            flapSizes: { ...p.flapSizes, bleed: matchesMeasurement(bleed, row.bleedMm, p.unit) ? row.bleedMm : toMm(bleed, p.unit) },
        }),
    };
}

export function measuredPolygon(row: Drawing, panels: Panel[], bleed: number): DielineResult {
    const order = row.faces.length === hex.length ? hex : oct;
    const folds = order.filter(name => name !== 'wall-0');
    const scores = row.scores.map(([x, y, u, v]) => ({ a: pt(x, y), b: pt(u, v) }));
    for (const panel of panels) {
        const path = row.faces[order.indexOf(panel.id)];
        const polygon = cleanPolygon(svgPathToPolylines(path, { precise: true })[0].pts);
        panel.polygon = signedArea(polygon) * signedArea(panel.polygon) < 0 ? polygon.reverse() : polygon;
        const old = panel.hinge;
        if (old) {
            const { a, b } = scores[folds.indexOf(panel.id)];
            const forward = (b.x - a.x) * (old.b.x - old.a.x) + (b.y - a.y) * (old.b.y - old.a.y);
            panel.hinge = forward > 0 ? { a, b } : { a: b, b: a };
            delete panel.hingeGaps;
        }
    }

    // One outer contour precedes the open shoulder cuts. The octagon
    // also cuts its four diagonal dust releases against the lid.
    const slits = svgPathToPolylines(row.cut, { precise: true }).slice(1);
    // On 112700 Art 200 the dust flaps meet both lids with no setback.
    // The perimeter doubles back along each shared edge. A union omits
    // those edges, so release each dust flap with one diagonal cut.
    if (order === hex && row.t === .2) {
        for (const end of ['top', 'bottom']) {
            for (const side of [5, 1]) {
                const dust = panels.find(p => p.id === end + '-dust-' + side)!;
                const towardLid = side === 5 ? 1 : -1;
                const [a, b] = [...dust.polygon].sort((p, q) => towardLid * (q.x - p.x));
                slits.push({ pts: [a, b], closed: false });
            }
        }
    }
    for (const [index, end] of ['top', 'bottom'].entries()) {
        const lid = panels.find(p => p.id === end + '-lid')!;
        lid.slits = slits.filter(c => Number(c.pts[0].y > row.h / 2) === index)
            .flatMap(c => c.pts.slice(1).map((b, i) => ({ a: c.pts[i], b })));
    }
    const measured = bleed === row.bleedMm;
    const sheet = buildDielineResult(panels, { bleed: measured ? 0 : bleed, tidyBleed: true });
    const cutPath = [
        polygonsToPath(union(sheet.panels.map(q => q.polygon))),
        ...slits.map(c => polygonToPath(c.pts).replace(/ Z$/, '')),
    ].join(' ');
    const bleedPath = measured
        ? polygonsToPath(svgPathToPolylines(row.bleed, { precise: true }).map(c => c.pts.map(q => pt(q.x - bleed, q.y - bleed))))
        : sheet.bleedPath;
    return {
        ...sheet, bleed, cutPath, creasePaths: scores.map(segmentToPath),
        bleedPath: bleed ? bleedPath : '', dxfBleed: bleed > 0,
    };
}

/**
 * 112700 size modes (Pacdora, entered 900 x 300 mm, White 300 g t=0.42):
 * Manufacture sheet 5443 x 3466.39, Inner 5446 x 3469.62, Outer
 * 5440.96 x 3465.03. The fields keep the entered numbers; only the
 * manufacture side/depth the generator draws moves. Solving the sheet
 * formula X = 6s - 2 + glue, Y = D + 2*sqrt(3)*s + 2*(tuck - offset)
 * gives Inner s +0.5 / D +1.5 and Outer s -0.34 / D -0.18 at t=0.42.
 * Those offsets are scaled with caliper from that one reading; other
 * calipers are not checked on Pacdora yet.
 */
export function hexagon112700EffectiveParams(p: BoxParams): BoxParams {
    const mode = p.hexagon112700SizeMode;
    if (p.style !== 'polygon' || p.options?.sides !== 6 || !mode || mode === 'manufacture') return p;
    const k = p.unit === 'in' ? 25.4 : 1;
    const t = p.thickness * k;
    const [ds, dD] = mode === 'inside' ? [0.5, 1.5] : [-0.34, -0.18];
    const scale = t / 0.42;
    return {
        ...p,
        length: p.length + (ds * scale) / k,
        width: p.width + (ds * scale) / k,
        depth: p.depth + (dD * scale) / k,
        hexagon112700SizeMode: 'manufacture',
    };
}
