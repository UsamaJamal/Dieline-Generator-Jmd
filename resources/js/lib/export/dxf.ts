import type { DielineResult } from '../../types/design';
import { formatMeasuredDimension } from '../dieline/geometry';
import { svgPathToPolylines } from '../dieline/svgPath';

function value(code: number, data: string | number): string {
    return `${code}\n${data}\n`;
}

/** Export cut and fold geometry as millimetre R12 DXF LINE entities on named layers. */
export function dielineToDxf(result: DielineResult): string {
    const entities: string[] = [];
    const marginMm = 8;
    const W = result.overallSize.width;
    const H = result.overallSize.height;
    const dimOffset = 15;
    
    // Add cut lines
    for (const polyline of svgPathToPolylines(result.cutPath)) {
        const count = polyline.closed ? polyline.pts.length : polyline.pts.length - 1;
        for (let i = 0; i < count; i++) {
            const a = polyline.pts[i];
            const b = polyline.pts[(i + 1) % polyline.pts.length];
            if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
            entities.push(
                value(0, 'LINE') +
                    value(8, 'CUT') +
                    value(10, (a.x - marginMm).toFixed(4)) +
                    value(20, (H - a.y - marginMm).toFixed(4)) +
                    value(30, '0') +
                    value(11, (b.x - marginMm).toFixed(4)) +
                    value(21, (H - b.y - marginMm).toFixed(4)) +
                    value(31, '0')
            );
        }
    }
    
    // Add fold lines
    [...result.creasePaths, ...(result.solidCreasePaths ?? [])].forEach((path) => {
        for (const polyline of svgPathToPolylines(path)) {
            const count = polyline.closed ? polyline.pts.length : polyline.pts.length - 1;
            for (let i = 0; i < count; i++) {
                const a = polyline.pts[i];
                const b = polyline.pts[(i + 1) % polyline.pts.length];
                if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
                entities.push(
                    value(0, 'LINE') +
                        value(8, 'FOLD') +
                        value(10, (a.x - marginMm).toFixed(4)) +
                        value(20, (H - a.y - marginMm).toFixed(4)) +
                        value(30, '0') +
                        value(11, (b.x - marginMm).toFixed(4)) +
                        value(21, (H - b.y - marginMm).toFixed(4)) +
                        value(31, '0')
                );
            }
        }
    });
    
    // Optional print geometry: never mark the bleed as cut or scored.
    if (result.dxfBleed && result.bleedPath) {
        for (const { pts, closed } of svgPathToPolylines(result.bleedPath)) {
            for (let i = 0; i < (closed ? pts.length : pts.length - 1); i++) {
                const a = pts[i], b = pts[(i + 1) % pts.length];
                if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
                entities.push(value(0, 'LINE') + value(8, 'BLEED') +
                    value(10, (a.x - marginMm).toFixed(4)) + value(20, (H - a.y - marginMm).toFixed(4)) + value(30, 0) +
                    value(11, (b.x - marginMm).toFixed(4)) + value(21, (H - b.y - marginMm).toFixed(4)) + value(31, 0));
            }
        }
    }

    // Width dimension lines
    entities.push(value(0, 'LINE') + value(8, 'DIMENSIONS') + value(10, (-marginMm).toFixed(4)) + value(20, (-marginMm - 2).toFixed(4)) + value(30, '0') + value(11, (-marginMm).toFixed(4)) + value(21, (-marginMm - dimOffset).toFixed(4)) + value(31, '0'));
    entities.push(value(0, 'LINE') + value(8, 'DIMENSIONS') + value(10, (W - marginMm).toFixed(4)) + value(20, (-marginMm - 2).toFixed(4)) + value(30, '0') + value(11, (W - marginMm).toFixed(4)) + value(21, (-marginMm - dimOffset).toFixed(4)) + value(31, '0'));
    entities.push(value(0, 'LINE') + value(8, 'DIMENSIONS') + value(10, (-marginMm).toFixed(4)) + value(20, (-marginMm - dimOffset).toFixed(4)) + value(30, '0') + value(11, (W - marginMm).toFixed(4)) + value(21, (-marginMm - dimOffset).toFixed(4)) + value(31, '0'));
    
    // Width text
    entities.push(value(0, 'TEXT') + value(8, 'DIMENSIONS') + value(10, (W/2 - marginMm).toFixed(4)) + value(20, (-marginMm - dimOffset - 4).toFixed(4)) + value(40, '2.5') + value(1, formatMeasuredDimension(W)) + value(72, '1') + value(11, (W/2 - marginMm).toFixed(4)) + value(21, (-marginMm - dimOffset - 4).toFixed(4)));
    
    // Height dimension lines
    entities.push(value(0, 'LINE') + value(8, 'DIMENSIONS') + value(10, (W - marginMm + 2).toFixed(4)) + value(20, (-marginMm).toFixed(4)) + value(30, '0') + value(11, (W - marginMm + dimOffset).toFixed(4)) + value(21, (-marginMm).toFixed(4)) + value(31, '0'));
    entities.push(value(0, 'LINE') + value(8, 'DIMENSIONS') + value(10, (W - marginMm + 2).toFixed(4)) + value(20, (H - marginMm).toFixed(4)) + value(30, '0') + value(11, (W - marginMm + dimOffset).toFixed(4)) + value(21, (H - marginMm).toFixed(4)) + value(31, '0'));
    entities.push(value(0, 'LINE') + value(8, 'DIMENSIONS') + value(10, (W - marginMm + dimOffset).toFixed(4)) + value(20, (-marginMm).toFixed(4)) + value(30, '0') + value(11, (W - marginMm + dimOffset).toFixed(4)) + value(21, (H - marginMm).toFixed(4)) + value(31, '0'));
    
    // Height text
    entities.push(value(0, 'TEXT') + value(8, 'DIMENSIONS') + value(10, (W - marginMm + dimOffset + 2).toFixed(4)) + value(20, (H/2 - marginMm).toFixed(4)) + value(40, '2.5') + value(1, formatMeasuredDimension(H)) + value(72, '0') + value(11, (W - marginMm + dimOffset + 2).toFixed(4)) + value(21, (H/2 - marginMm).toFixed(4)));

    return [
        value(0, 'SECTION') + value(2, 'HEADER') + value(9, '$ACADVER') + value(1, 'AC1009') + value(9, '$INSUNITS') + value(70, '4') + value(0, 'ENDSEC'),
        value(0, 'SECTION') + value(2, 'TABLES') + value(0, 'TABLE') + value(2, 'LAYER') + value(70, result.dxfBleed && result.bleedPath ? '4' : '3') +
            value(0, 'LAYER') + value(2, 'CUT') + value(70, '0') + value(62, '1') + value(6, 'CONTINUOUS') +
            value(0, 'LAYER') + value(2, 'FOLD') + value(70, '0') + value(62, '4') + value(6, 'CONTINUOUS') +
            (result.dxfBleed && result.bleedPath ? value(0, 'LAYER') + value(2, 'BLEED') + value(70, '0') + value(62, '3') + value(6, 'CONTINUOUS') : '') +
            value(0, 'LAYER') + value(2, 'DIMENSIONS') + value(70, '0') + value(62, '7') + value(6, 'CONTINUOUS') +
            value(0, 'ENDTAB') + value(0, 'ENDSEC'),
        value(0, 'SECTION') + value(2, 'ENTITIES') + entities.join('') + value(0, 'ENDSEC'),
        value(0, 'EOF'),
    ].join('');
}
