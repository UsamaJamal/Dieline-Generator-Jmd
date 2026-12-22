import type { BoxParams, Panel } from '@/types/design';
import { bounds, distance, pt, rect, signedArea, type Segment } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import stocks from '../reference/square-15001001-stocks.json';

// Pacdora 15001001, Manufacture mm. The original E preset has its own
// parametric calibration. The other drawings only apply to these settings.
export function squareStock(params: BoxParams) {
    const id = params.measuredEditorStock;
    if (params.style !== 'square-mailer' || params.unit !== 'mm' || params.construction !== 'folding'
        || !params.measuredPaperPreset || !id || !Object.hasOwn(stocks, id)
        || params.length !== 150 || params.width !== 150 || params.depth !== 50
        || Object.values(params.options ?? {}).some(Boolean)
        || Object.entries(params.flapSizes ?? {}).some(([key, v]) => key !== 'bleed' && v !== undefined)) return;
    const row = stocks[id as keyof typeof stocks];
    if (row.t !== params.thickness) return;
    const rim = row.faces.length === 19;
    const rollW = rim ? Math.abs(row.scores[12][0] - row.scores[14][0]) : 0;
    return { ...row, rollW };
}

// Standard 150010 and square 15001001 share the same 17/19-face ordering.
type Stock = Pick<NonNullable<ReturnType<typeof squareStock>>, 'faces' | 'scores' | 'cut' | 'rollW'>;

// The drawing is already turned through 180°, so the generator's left panels
// appear on the right. Indices refer to the editor's face and score order.
const common: Record<string, [number, number]> = {
    lid: [0, 2], 'lid-dust-left': [1, 3], 'lid-dust-right': [2, 1],
    'lid-front': [3, 0], 'lid-front-ear-left': [4, 5], 'lid-front-ear-right': [5, 4],
    back: [6, 8], 'ear-back-left': [7, 6], 'ear-back-right': [8, 7],
    front: [9, 9], 'ear-front-left': [10, 10], 'ear-front-right': [11, 11],
};

function outline(data: string) {
    const points = svgPathToPolylines(data, { precise: true })[0].pts.filter((p, i, all) => !i || distance(p, all[i - 1]) > 1e-6);
    if (distance(points[0], points.at(-1)!) < 1e-6) points.pop();
    return signedArea(points) < 0 ? points.reverse() : points;
}

// Rebuild the knife from the measured face boundaries. Preserve the panel
// identities, parents and artwork in the existing roll-end construction.
export function squarePanels(panels: Panel[], row: Stock): Panel[] {
    const rim = row.rollW > 0;
    const indices: Record<string, [number, number]> = {
        ...common,
        'side-left-inner': [12, rim ? 12 : 18], 'side-right-inner': [13, rim ? 13 : 19],
        'side-left-roll': [14, 14], 'side-right-roll': [15, 15],
        'side-left': rim ? [16, 19] : [15, 15], 'side-right': rim ? [17, 16] : [16, 12],
    };
    const score = (i: number): Segment => {
        const [x, y, u, v] = row.scores[i];
        const a = pt(x, y), b = pt(u, v);
        return x + y > u + v ? { a, b } : { a: b, b: a };
    };
    return panels.map(panel => {
        if (panel.id === 'base') {
            const polygon = outline(row.faces[rim ? 18 : 14]);
            if (!rim) return { ...panel, polygon, holes: undefined };
            // The base face already includes the notches. A rectangular
            // base and four separate openings keep each tool path unique.
            const { minX, minY, width, height } = bounds([polygon]);
            const holes = svgPathToPolylines(row.cut, { precise: true }).slice(1, 5).map(p => p.pts);
            return { ...panel, polygon: rect(minX, minY, width, height), holes };
        }
        const [face, line] = indices[panel.id];
        const polygon = outline(row.faces[face]);
        if (panel.id !== 'side-left' && panel.id !== 'side-right') return { ...panel, polygon, hinge: score(line) };
        // The three portions of the wall score leave two gaps for either
        // the stock's open clefts or the rounded lock slots.
        const [low, mid, high] = [line, line + 1, line + 2].map(score).sort((a, b) => b.a.y - a.a.y);
        return {
            ...panel, polygon, hinge: { a: low.a, b: high.b },
            hingeGaps: [{ a: low.b, b: mid.a }, { a: mid.b, b: high.a }],
        };
    });
}
