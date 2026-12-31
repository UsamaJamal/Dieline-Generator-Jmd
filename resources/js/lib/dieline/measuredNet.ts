import type { Panel, Pt } from '../../types/design';
import { bounds, offset, polygonsToPath } from './geometry';
import { SAFE_MM } from './result';
import { svgPathToPolylines } from './svgPath';

/** Normalized millimetre data. Cut and bleed use separate top-left origins. */
export type MeasuredNet = {
    cut: string;
    holes: string[];
    bleed: string;
    /** Optional precomputed safe outline from these same measured faces. */
    safe?: string;
    faces: Record<string, string>;
    folds: (string | number)[][];
};

export function netSegments(net: MeasuredNet) {
    return net.folds.map(([key, x, y, u, v]) => ({
        key: String(key), a: { x: Number(x), y: Number(y) }, b: { x: Number(u), y: Number(v) },
    }));
}

export function facePolygon(path: string): Pt[] {
    return svgPathToPolylines(path, { precise: true })[0].pts;
}

// The DXF writer consumes straight edges. Flatten curves once, preserving
// move commands and open knife slits instead of closing every subpath.
export function measuredPath(path: string, dx = 0, dy = 0): string {
    const fmt = (v: number) => Number(v.toFixed(6));
    return svgPathToPolylines(path, { precise: true, arcSegments: 720 }).map(({ pts, closed }) =>
        pts.map(({ x, y }, i) => (i ? 'L' : 'M') + fmt(x + dx) + ' ' + fmt(y + dy)).join(' ') + (closed ? ' Z' : '')
    ).join(' ');
}

export function measuredLayers(net: MeasuredNet, panels: Panel[], bleed: number) {
    const cutPath = measuredPath([net.cut, ...net.holes].join(' '));
    const box = bounds(svgPathToPolylines(cutPath).map(line => line.pts));
    return {
        panels, cutPath, bleed, dxfBleed: true,
        overallSize: { width: box.width, height: box.height },
        creasePaths: netSegments(net).map(({ a, b }) => `M${a.x} ${a.y} L${b.x} ${b.y}`),
        bleedPath: measuredPath(net.bleed, -bleed, -bleed),
        safePath: net.safe ?? polygonsToPath(offset(panels.map(p => p.polygon), -SAFE_MM)),
    };
}
