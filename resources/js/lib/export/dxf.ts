import type { BoxParams, DielineResult } from '../../types/design';
import { boardThickness } from '../dieline/boxKind';
import { formatMeasuredDimension, toMm } from '../dieline/geometry';
import { fefco0427EffectiveParams } from '../dieline/mailerFlaps';
import { hasOverallSize } from '../dieline/size';
import { svgPathToPolylines } from '../dieline/svgPath';
import { resolveDimensions, type ExportDimensionsOptions } from './dimensions';
import { pieceBoxes } from './pieces';
import { isPresentation0300, presentation0300DxfEntities } from './presentation0300';

function value(code: number, data: string | number): string {
    return `${code}\n${data}\n`;
}

/** Export cut and fold geometry as millimetre R12 DXF LINE entities on named layers. */
export function dielineToDxf(result: DielineResult, params?: BoxParams | null, options?: ExportDimensionsOptions): string {
    // FEFCO 0300 (160010): AC1024 cuts/bleeds/folds with SPLINE quadratics.
    if (isPresentation0300(result, params)) return presentation0300DxfEntities(result);
    const entities: string[] = [];
    const marginMm = 8;
    const W = result.overallSize.width;
    const H = result.overallSize.height;
    const dimOffset = 15;
    const showDimensions = resolveDimensions(options);
    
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
    // Flip Top Magnetic's six-piece sheet only sets dxfBleed on the local
    // preview / measured-core paths, so its bleed silently dropped from
    // the DXF in every other state; the sheet's own bleed outline (the
    // one the SVG exports) belongs on the BLEED layer regardless.
    const rigidMagneticSheet = !!result.parts?.includes('base-board') && !!result.parts?.includes('lid-board');
    const includeBleed = !!(result.bleedPath && (result.dxfBleed || rigidMagneticSheet));
    if (includeBleed) {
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

    // Per-piece name and flat size above each cut-apart piece (0300
    // base/lid, Drawer sleeve/tray, Flip Top's six pieces), on the
    // DIMENSIONS layer so it never reads back as die geometry.
    for (const piece of showDimensions ? pieceBoxes(result) : []) {
        const label = `${piece.name.replace(/·/g, '-')} ${formatMeasuredDimension(piece.width).replace(/ mm$/, '')} x ${formatMeasuredDimension(piece.height)}`;
        const cx = piece.x + piece.width / 2 - marginMm;
        const cy = H - (piece.y - 4) - marginMm;
        entities.push(value(0, 'TEXT') + value(8, 'DIMENSIONS') + value(10, cx.toFixed(4)) + value(20, cy.toFixed(4)) + value(40, '3.2') + value(1, label) + value(72, '1') + value(11, cx.toFixed(4)) + value(21, cy.toFixed(4)));
    }

    // Overall sheet dimensions only where the whole layout is one die.
    // Loose-piece boxes (hasOverallSize false, e.g. Flip Top Magnetic
    // 361011's six pieces) hide these arrows in the SVG/AI downloads;
    // the DXF must not write the invented combined-sheet size either.
    // Per-piece labels above stay. Params can be null in ExportMenu while
    // a result exists; the six-piece sheet detection above still applies,
    // so the invented overall size cannot return through that path either.
    if (showDimensions && (params ? hasOverallSize(params) : !rigidMagneticSheet)) {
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

    // Drawer 128020 reinterprets the entered size per mode and its
    // geometry moves with board thickness; SVG/AI/PDF all label the
    // mode + caliper, so the DXF dimensions must too or the file
    // cannot be told apart across modes/stocks (filename is blind).
    if (params?.drawer128020) {
        const mode = params.drawer128020SizeMode === 'inside' ? 'Inside'
            : params.drawer128020SizeMode === 'outer' ? 'Outer' : 'Manufacture';
        const size = [params.length, params.width, params.depth]
            .map((v) => formatMeasuredDimension(toMm(v, params.unit)).replace(/ mm$/, ''));
        const label = `${mode} L ${size[0]} x W ${size[1]} x H ${size[2]} mm T ${formatMeasuredDimension(toMm(boardThickness(params), params.unit))}`;
        const cx = W / 2 - marginMm;
        const cy = -marginMm - dimOffset - 10;
        entities.push(value(0, 'TEXT') + value(8, 'DIMENSIONS') + value(10, cx.toFixed(4)) + value(20, cy.toFixed(4)) + value(40, '2.5') + value(1, label) + value(72, '1') + value(11, cx.toFixed(4)) + value(21, cy.toFixed(4)));
    }

    // FEFCO 0427 (150011) Inner/Outer modes reinterpret the entered
    // size; SVG/AI/PDF label the derived Manufacture size + caliper,
    // so the DXF dimensions must too or Inner/Outer files cannot be
    // told apart from Manufacture ones (filename is blind). Internal
    // export consistency only: Pacdora DXF content is not checked.
    if (params?.options?.fefco0427) {
        const p = fefco0427EffectiveParams(params);
        const size = [p.length, p.width, p.depth]
            .map((v) => formatMeasuredDimension(toMm(v, p.unit)).replace(/ mm$/, ''));
        const label = `Manufacture L ${size[0]} x W ${size[1]} x H ${size[2]} mm T ${formatMeasuredDimension(toMm(boardThickness(p), p.unit))}`;
        const cx = W / 2 - marginMm;
        const cy = -marginMm - dimOffset - 10;
        entities.push(value(0, 'TEXT') + value(8, 'DIMENSIONS') + value(10, cx.toFixed(4)) + value(20, cy.toFixed(4)) + value(40, '2.5') + value(1, label) + value(72, '1') + value(11, cx.toFixed(4)) + value(21, cy.toFixed(4)));
    }

    // Square Cosmetics Jar 10001038 is entered in Manufacture size
    // (50 x 50 x 45); SVG/AI/PDF all label it Manufacture + caliper,
    // so the DXF dimensions must too or the file cannot be told apart
    // across boards (filename is blind). Internal export consistency
    // only: Pacdora DXF content is not checked.
    if (params?.options?.cosmeticsJar) {
        const size = [params.length, params.width, params.depth]
            .map((v) => formatMeasuredDimension(toMm(v, params.unit)).replace(/ mm$/, ''));
        const label = `Manufacture L ${size[0]} x W ${size[1]} x H ${size[2]} mm T ${formatMeasuredDimension(toMm(boardThickness(params), params.unit))}`;
        const cx = W / 2 - marginMm;
        const cy = -marginMm - dimOffset - 10;
        entities.push(value(0, 'TEXT') + value(8, 'DIMENSIONS') + value(10, cx.toFixed(4)) + value(20, cy.toFixed(4)) + value(40, '2.5') + value(1, label) + value(72, '1') + value(11, cx.toFixed(4)) + value(21, cy.toFixed(4)));
    }
    }

    return [
        value(0, 'SECTION') + value(2, 'HEADER') + value(9, '$ACADVER') + value(1, 'AC1009') + value(9, '$INSUNITS') + value(70, '4') + value(0, 'ENDSEC'),
        value(0, 'SECTION') + value(2, 'TABLES') + value(0, 'TABLE') + value(2, 'LAYER') + value(70, String((includeBleed ? 3 : 2) + (showDimensions ? 1 : 0))) +
            value(0, 'LAYER') + value(2, 'CUT') + value(70, '0') + value(62, '1') + value(6, 'CONTINUOUS') +
            value(0, 'LAYER') + value(2, 'FOLD') + value(70, '0') + value(62, '4') + value(6, 'CONTINUOUS') +
            (includeBleed ? value(0, 'LAYER') + value(2, 'BLEED') + value(70, '0') + value(62, '3') + value(6, 'CONTINUOUS') : '') +
            // No DIMENSIONS layer at all when dims are off (0300 precedent).
            (showDimensions ? value(0, 'LAYER') + value(2, 'DIMENSIONS') + value(70, '0') + value(62, '7') + value(6, 'CONTINUOUS') : '') +
            value(0, 'ENDTAB') + value(0, 'ENDSEC'),
        value(0, 'SECTION') + value(2, 'ENTITIES') + entities.join('') + value(0, 'ENDSEC'),
        value(0, 'EOF'),
    ].join('');
}
