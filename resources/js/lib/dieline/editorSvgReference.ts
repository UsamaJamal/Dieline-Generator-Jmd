// Test-only reference. Use a separate SVG parser and an independent DXF serializer.
import { SVGPathData as Svg } from 'svg-pathdata';
import type { Pt } from '@/types/design';

const chordError = .0005;
export type Path = { points: Pt[]; closed: boolean };

export function sampleSvg(path: string) {
    const paths: Path[] = [];
    for (const c of new Svg(path).toAbs().annotateArcs().commands) {
        if (c.type === Svg.MOVE_TO) {
            paths.push({ points: [{ x: c.x, y: c.y }], closed: false });
            continue;
        }
        const part = paths.at(-1)!;
        const a = part.points.at(-1)!;
        if (c.type === Svg.CLOSE_PATH) {
            part.closed = true;
            continue;
        }
        if (c.type === Svg.ARC) {
            if (c.xRot || c.phi1 == null || c.phi2 == null || c.cX == null || c.cY == null)
                throw new Error('Expected an axis-aligned Pacdora arc');
            const sweep = (c.phi2 - c.phi1) * Math.PI / 180;
            const steps = Math.ceil(Math.abs(sweep) * Math.sqrt(Math.max(c.rX, c.rY) / (8 * chordError)));
            for (let i = 1; i < steps; i++) {
                const theta = c.phi1 * Math.PI / 180 + sweep * i / steps;
                part.points.push({ x: c.cX + c.rX * Math.cos(theta), y: c.cY + c.rY * Math.sin(theta) });
            }
        } else if (c.type === Svg.QUAD_TO) {
            // A quadratic's deviation from its chord is bounded by
            // |A − 2B + C| / (4 n²) on n equal parameter intervals.
            const bend = Math.hypot(a.x - 2 * c.x1 + c.x, a.y - 2 * c.y1 + c.y);
            const steps = Math.ceil(Math.sqrt(bend / (4 * chordError)));
            for (let i = 1; i < steps; i++) {
                const t = i / steps, s = 1 - t;
                part.points.push({
                    x: s * s * a.x + 2 * s * t * c.x1 + t * t * c.x,
                    y: s * s * a.y + 2 * s * t * c.y1 + t * t * c.y,
                });
            }
        } else if (c.type !== Svg.LINE_TO) throw new Error('Unsupported editor command ' + c.type);
        part.points.push({ x: c.x, y: c.y });
    }
    return paths;
}

// SVG has y down. The editor bleed SVG also adds a margin to both axes.
// The comparator aligns the cut origin once for all layers.
function polyline(layer: string, path: Path, shift = 0) {
    const vertices = path.points.flatMap(p => [10, p.x - shift, 20, shift - p.y]);
    return [0, 'LWPOLYLINE', 8, layer, 90, path.points.length, 70, Number(path.closed), ...vertices];
}

export function editorDxf(cuts: Path[], scores: number[][], bleed: Path[], shift: number) {
    return [
        0, 'SECTION', 2, 'HEADER', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES',
        ...cuts.flatMap(path => polyline('CUT', path)),
        ...scores.flatMap(([x, y, x2, y2]) => [0, 'LINE', 8, 'FOLD', 10, x, 20, -y, 11, x2, 21, -y2]),
        ...bleed.flatMap(path => polyline('BLEED', path, shift)), 0, 'ENDSEC', 0, 'EOF', '',
    ].join('\n');
}

/** Maximum distance from a sampled outline to the edges of a closed polygon, in mm. */
export function maxGap(points: Pt[], polygon: Pt[]) {
    let max = 0;
    for (const p of points) {
        let min = Infinity, a = polygon.at(-1)!;
        for (const b of polygon) {
            const dx = b.x - a.x, dy = b.y - a.y;
            const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
            min = Math.min(min, (p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2);
            a = b;
        }
        max = Math.max(max, min);
    }
    return Math.sqrt(max);
}
