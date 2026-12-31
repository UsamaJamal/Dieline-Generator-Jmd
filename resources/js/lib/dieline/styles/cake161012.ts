import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, offset, polygonsToPath, pt, rect, round, segmentToPath, signedArea } from '../geometry';
import { SAFE_MM } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { dims } from './parts';

export function cake161012Details(width: number, height: number) {
    return {
        W1: Math.round(width / 3), TW1: Math.min(37.5, Math.round(0.35 * width)),
        lidHeight: Math.round(0.75 * height), spacing: 20, trayFold: 10, lidFold: 15,
    };
}

/** Two independent roll-over blanks. Work in local distances from the
 * centre panel so a longer floor does not stretch the lock or radii. */
function blank(part: 'tray' | 'lid', cx: number, cy: number, length: number, width: number,
    wall: number, fold: number, ear: number, radius: number, t: number) {
    const a = length / 2, b = width / 2;
    const inner = 2 * wall - t;
    const reach = inner + fold;
    const slope = fold * Math.tan(12 * Math.PI / 180);
    const panels: Panel[] = [];
    const slits: string[] = [];
    const panel = (name: string, polygon: Pt[], parent?: string, start?: Pt, end?: Pt) => {
        panels.push({
            id: part + name, name: part + name, part, side: 'outside',
            polygon: signedArea(polygon) < 0 ? polygon.reverse() : polygon,
            foldAngle: parent === undefined ? 0 : 90,
            ...(parent !== undefined && start && end ? { parentId: part + parent, hinge: { a: start, b: end } } : {}),
        });
    };
    panel('', rect(cx - a, cy - b, length, width));
    // Walk a quadrant from the end of the top fold-in to the end of
    // the side fold-in. Reflect the same tool geometry at all corners.
    const r = Math.min(radius, (wall - t) / 2, ear);
    const tool = [
        `M${-3*t} ${reach} L${-3*t} ${inner} L${-t} ${inner} L${-t} ${wall}`,
        `A${t} ${t} 0 0 1 0 ${wall-t} L${ear-r} ${wall-t}`,
        `A${r} ${r} 0 0 0 ${ear} ${wall-t-r} L${ear} ${r} A${r} ${r} 0 0 0 ${ear-r} 0`,
        `L${inner} 0 L${inner} ${-2*t} L${reach} ${-2*t-fold}`,
    ].join(' ');
    const cornerPoints = (arcSegments: number) => {
        const pts = svgPathToPolylines(tool, { arcSegments })[0].pts;
        pts[0].x -= slope;
        return pts;
    };
    const quarter = cornerPoints(720);
    const outline = cornerPoints(48);
    const rim: Pt[] = [];
    const print: Pt[] = [];
    for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
        const xy = (x: number, y: number) => pt(cx + sx * (a + x), cy + sy * (b + y));
        const corner = quarter.map(p => xy(p.x, p.y));
        rim.push(...(sx === sy ? corner.reverse() : corner));
        const edge = outline.map(p => xy(p.x, p.y));
        print.push(...(sx === sy ? edge.reverse() : edge));
        const name = sy < 0 ? '-top' : '-bottom';
        const tab = outline.slice(outline.findIndex(p => p.x >= 0), -3);
        panel(name + (sx < 0 ? '-left' : '-right'), [xy(0, 0), ...tab.map(p => xy(p.x, p.y))],
            name, xy(0, 0), xy(0, wall - t));
        const slit = [xy(ear - r, 0), xy(0, 0), xy(-2 * t, -2 * t)];
        slits.push(slit.map(({ x, y }, i) => (i ? 'L' : 'M') + round(x, 6) + ' ' + round(y, 6)).join(' '));
    }
    for (const sign of [-1, 1]) {
        const y = (x: number, v: number) => pt(cx + x, cy + sign * (b + v));
        const x = (v: number, z: number) => pt(cx + sign * (a + v), cy + z);
        const top = sign < 0 ? '-top' : '-bottom', side = sign < 0 ? '-left' : '-right';
        const h = a - t, j = a - 3 * t, k = b - 2 * t;
        panel(top, [y(-a, 0), y(a, 0), y(a, wall - t), y(h, wall), y(-h, wall), y(-a, wall - t)],
            '', y(-a, 0), y(a, 0));
        panel(top + '-inner', [y(-h, wall), y(h, wall), y(h, inner), y(-h, inner)],
            top, y(-h, wall), y(h, wall));
        panel(top + '-lock', [y(-j, inner), y(j, inner), y(j - slope, reach), y(-j + slope, reach)],
            top + '-inner', y(-j, inner), y(j, inner));
        panel(side, [x(0, -b), x(wall, -b), x(wall, b), x(0, b)], '', x(0, -b), x(0, b));
        panel(side + '-inner', [x(wall, -b), x(inner, -b), x(inner, b), x(wall, b)],
            side, x(wall, -b), x(wall, b));
        panel(side + '-lock', [x(inner, -k), x(reach, -k + fold), x(reach, k - fold), x(inner, k)],
            side + '-inner', x(inner, -k), x(inner, k));
    }
    return { panels, rim, print, slits };
}

export function generateCake161012(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const { W1, TW1, trayFold, lidFold, lidHeight, spacing } = cake161012Details(W, D);
    const trayArm = 2 * D + trayFold - t;
    // The official face F is 107 × 106 at 102 × 101. Its two extra
    // 2 mm margins belong to the centre, not to the 15 mm locks.
    const lidArm = 2 * lidHeight + lidFold - t;
    const trayWidth = L + 2 * trayArm, lidWidth = L + 5 + 2 * lidArm;
    const cy = Math.max(W + 2 * trayArm, W + 5 + 2 * lidArm) / 2;
    const pieces = [
        blank('tray', trayWidth / 2, cy, L, W, D, trayFold, W1, 4, t),
        blank('lid', trayWidth + spacing + lidWidth / 2, cy, L + 5, W + 5, lidHeight, lidFold, TW1, 3, t),
    ];
    const panels = pieces.flatMap(p => p.panels);
    const rims = pieces.map(p => p.rim);
    const box = bounds(rims);
    const creasePaths = panels.flatMap(p => p.hinge ? [segmentToPath(p.hinge)] : []);
    return {
        panels, parts: ['tray', 'lid'], combinedSheet: true, bleed: 3, dxfBleed: true,
        cutPath: [...rims.map(rim => rim.map(({ x, y }, i) =>
            (i ? 'L' : 'M') + round(x, 6) + ' ' + round(y, 6)).join(' ') + ' Z'), ...pieces.flatMap(p => p.slits)].join(' '),
        creasePaths, bleedPath: polygonsToPath(offset(pieces.map(p => p.print), 3)),
        safePath: polygonsToPath(offset(panels.map(p => p.polygon), -SAFE_MM)),
        overallSize: { width: round(box.width, 6), height: round(box.height, 6) },
        ...(L === 102 && W === 101 && D === 25 && t === 0.5 ? { sizes: {
            knife: { length: L, width: W, depth: D }, inner: { length: 99.4, width: 99.4, depth: 24.4 },
            outer: { length: 102.4, width: 101.4, depth: 25.4 }, foldOffset: 0.5,
        } } : {}),
    };
}
