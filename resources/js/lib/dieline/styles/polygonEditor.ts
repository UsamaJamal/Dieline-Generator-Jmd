import type { BoxParams, DielineResult, Panel } from '@/types/design';
import { cleanPolygon, polygonToPath, polygonsToPath, pt, segmentToPath, signedArea, union } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import hexagon from '../reference/polygon-112700-editor.json';
import octagon from '../reference/polygon-113010-editor.json';

// Only the two catalogue presets with one side and one height. Keep the
// original Illustrator measurements for saved and manually edited boxes.
export function polygonProfile(p: BoxParams) {
    const stock = p.measuredEditorStock;
    const sides = p.options?.sides;
    if (!p.measuredPaperPreset || !stock || stock.startsWith('corrugated-custom-')
        || p.style !== 'polygon' || (sides !== 6 && sides !== 8) || p.unit !== 'mm'
        || p.construction !== 'folding' || p.length !== 120.6 || p.width !== 120.6 || p.depth !== 161.6
        || Object.entries(p.options ?? {}).some(([k, v]) => v && k !== 'sides')
        || Object.entries(p.flapSizes ?? {}).some(([k, v]) => v !== undefined && !['standard', 'bleed'].includes(k))) return;
    const profiles = sides === 6 ? hexagon : octagon;
    const key = stock === 'corrugated-custom' && p.thickness !== 1.5 ? stock + '-' + p.thickness : stock;
    if (!Object.hasOwn(profiles, key)) return;
    const row = profiles[key as keyof typeof profiles];
    if (Math.abs(row.t - p.thickness) <= 1e-7) return row;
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
