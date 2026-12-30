import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, polygonsToPath, pt, rect, segmentsToPath, type Segment } from '../geometry';
import { buildDielineResult } from '../result';
import { dims } from './parts';

const seg = (x0: number, y0: number, x1: number, y1: number): Segment => ({ a: pt(x0, y0), b: pt(x1, y1) });
const DEG = Math.PI / 180;
const RELIEF_RADIUS = 1.15;
// The tab-side cut meets the relief 0.432061° off vertical in the DXF.
const RELIEF_ANGLE = 0.432061;
const relief = (x: number, y: number, start: number, end: number): Pt[] =>
    arcPoints(pt(x, y), RELIEF_RADIUS, start * DEG, end * DEG, 24);

/** 310370 inserts/dividers: exact DXF geometry at 200.6x200.6x40.6, t=0.5 (683.2x501.4).
 *  Per-material overall from Pacdora readings (see test). */
export function generateInserts310370(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const flap = Math.max(8, D * 20 / 40.6);
    const wall = D - 1;
    const cx0 = L + D + 0.2, cx1 = cx0 + L - 1;
    const cy0 = flap + wall, cy1 = cy0 + W + 0.5;
    const baseW = 3 * L + 2 * D + 0.2, baseH = cy1 + D - 0.5 + W;
    const X0 = 3 * L + 2 * D, Y0 = 2 * W + 2 * D + flap;
    let targetW: number, targetH: number;
    // Pacdora anchors at 200.6x200.6x40.6 (X0=683, Y0=502.4): t=0.2 (Art 200 /
    // custom art) is 682.9x502.7 = (X0-0.1)x(Y0+0.3), while t=0.26 (Kraft 190)
    // is 683.35x501.64 = (X0+0.35)x(Y0-0.76) and every t>=0.26 reading follows
    // the formula below. No Pacdora reading exists between 0.2 and 0.26 (custom
    // art range 0.2-0.5 can land there), so assume a straight-line interpolation
    // between those two anchors, meeting the t>=0.26 formula exactly at 0.26;
    // t<0.2 is clamped to the t=0.2 anchor. This only feeds dx/dy (last strip
    // width / strip height): cut/crease topology is unchanged per material.
    if (t < 0.26) {
        const u = Math.min(1, Math.max(0, (t - 0.2) / 0.06));
        targetW = X0 - 0.1 + 0.45 * u; targetH = Y0 + 0.3 - 1.06 * u;
    }
    else if (t <= 0.55) { targetW = Math.round((X0 + 0.5 - 0.6 * t) * 20) / 20; targetH = Y0 - 0.5 - t; }
    else if (t < 1.35) { targetW = X0 + 0.5; targetH = Y0 - 1 - t; }
    else { targetW = X0 + 0.5 + (t - 1.5) / 3; targetH = Y0 + 1 - 3 * t; }
    const dx = targetW - baseW, dy = targetH - baseH;
    // The strip absorbs dy in its height, never by moving stripTop: the DXF
    // junction (tab bottom -> stripTop gap 3.5, relief start 1.2 below the tab
    // bottom, relief centre stripTop-1.15, bottom flap height D-0.5) stays
    // exact at every thickness. Moving stripTop by dy (E -2.5, B -7) pushed
    // the reliefs above the fixed tab bottoms and self-intersected the outline.
    // Which panel Pacdora itself shrinks for E/B is not checked; this allocation
    // restores the DXF cuts and keeps every overall size exact.
    const stripTop = cy1 + D - 0.5, stripH = W + dy, totalW = targetW, totalH = targetH;
    const stripW = [L - 0.3, D, L, D + 0.5, L + dx];
    const sx1 = cx0 - wall, sx0 = sx1 - flap, sx2 = cx1 + wall, sx3 = sx2 + flap;
    const tabW = Math.min(37, L * 37 / 200.6);
    const panels: Panel[] = []; const stripX: number[] = []; let x = 0;
    stripW.forEach((w, i) => { stripX.push(x); panels.push({ id: `strip-${i + 1}`, name: `Divider panel ${i + 1}`, polygon: rect(x, stripTop, w, stripH), ...(i > 0 ? { parentId: `strip-${i}`, hinge: seg(x, stripTop, x, totalH), foldAngle: 90 } : { foldAngle: 0 }), side: 'outside' }); x += w; });
    const r = Math.min(L, W) * 60 / 200.6, ccx = 100 * L / 200.6, ccy = stripTop + stripH / 2;
    // Keep the exported chord error below 0.01 mm, including on resized inserts.
    const circleSteps = Math.max(16, 4 * Math.ceil(Math.PI / (4 * Math.acos(1 - 0.009 / r))));
    const circle = arcPoints(pt(ccx, ccy), r, 0, 2 * Math.PI, circleSteps).slice(0, -1);
    panels[0].holes = [circle];
    const hx = (cx0 + cx1) / 2, hy = (cy0 + cy1) / 2;
    const kx = L / 200.6, ky = W / 200.6;
    const H = (ox: number, oy: number) => pt(hx + ox * kx, hy + oy * ky);
    const hexCut = [H(-29.682, -17.1369), H(0, -34.2739), H(29.682, -17.1369), H(29.682, 17.1369), H(0, 34.2739), H(-29.682, 17.1369)];
    const hexFoldPts = [H(-69.782, -40), H(-0.5, -80), H(0, -80), H(69.282, -40), H(69.282, 40), H(0, 80), H(-69.282, 40), H(-69.282, -40)];
    // Spoke order follows hexCut vertices TL,T,TR,BR,B,BL (DXF cuts 38-43).
    const spokeEnds = [hexFoldPts[0], hexFoldPts[2], hexFoldPts[3], hexFoldPts[4], hexFoldPts[5], hexFoldPts[6]];
    panels.push(
        { id: 'centre', name: 'Centre panel', polygon: rect(cx0, cy0, cx1 - cx0, cy1 - cy0), foldAngle: 0, side: 'outside', holes: [hexCut] },
        { id: 'wall-left', name: 'Left wall', polygon: rect(sx1, cy0, wall, cy1 - cy0), parentId: 'centre', hinge: seg(cx0, cy1, cx0, cy0), foldAngle: 90, side: 'outside' },
        { id: 'wall-right', name: 'Right wall', polygon: rect(cx1, cy0, wall, cy1 - cy0), parentId: 'centre', hinge: seg(cx1, cy0, cx1, cy1), foldAngle: 90, side: 'outside' },
        { id: 'endflap-left', name: 'Left end flap', polygon: [pt(sx1, cy0), pt(sx0, cy0 + flap), pt(sx0, cy1 - flap), pt(sx1, cy1)], parentId: 'wall-left', hinge: seg(sx1, cy1, sx1, cy0), foldAngle: 90, side: 'outside' },
        { id: 'endflap-right', name: 'Right end flap', polygon: [pt(sx2, cy0), pt(sx3, cy0 + flap), pt(sx3, cy1 - flap), pt(sx2, cy1)], parentId: 'wall-right', hinge: seg(sx2, cy0, sx2, cy1), foldAngle: 90, side: 'outside' },
        { id: 'flap-top-main', name: 'Top flap', polygon: rect(cx0 + 0.5, flap, cx1 - cx0 - 1, wall), parentId: 'centre', hinge: seg(cx0, cy0, cx1, cy0), foldAngle: 90, side: 'outside' },
        { id: 'flap-top-end', name: 'Top end flap', polygon: [pt(cx0 + 0.5, flap), pt(cx0 + 0.5 + flap, 0), pt(cx1 - 0.5 - flap, 0), pt(cx1 - 0.5, flap)], parentId: 'flap-top-main', hinge: seg(cx0 + 0.5, flap, cx1 - 0.5, flap), foldAngle: 90, side: 'outside' },
        { id: 'flap-bottom', name: 'Bottom flap', polygon: rect(cx0, cy1, cx1 - cx0, stripTop - cy1), parentId: 'centre', hinge: seg(cx1, cy1, cx0, cy1), foldAngle: 90, side: 'outside' },
    );
    const tabRows = [{ ty: cy0 - 36.1, th: 32.6 }, { ty: cy1 + 3.5, th: 33.1 }];
    tabRows.forEach(({ ty, th }, row) => {
        panels.push(
            { id: `tab-left-${row}`, name: 'Locking tab', polygon: rect(cx0 - 40, ty, tabW, th), parentId: 'wall-left', foldAngle: 0, side: 'outside' },
            { id: `tab-right-${row}`, name: 'Locking tab', polygon: rect(cx1 + 3, ty, tabW, th), parentId: 'wall-right', foldAngle: 0, side: 'outside' },
        );
    });
    const folds: Segment[] = [
        ...stripX.slice(1).map((fx) => seg(fx, stripTop, fx, totalH)),
        seg(cx0, cy1, cx1, cy1), seg(cx1 - 0.5, cy1 + 2.1856, cx1 - 0.5, stripTop - 2.1856),
        seg(cx0, stripTop, cx1, stripTop), seg(cx0 + 0.5, stripTop - 2.1856, cx0 + 0.5, cy1 + 2.1856),
        seg(cx0, cy0, cx0, cy1), seg(cx1, cy1, cx1, cy0), seg(sx1, cy0, sx1, cy1), seg(sx2, cy1, sx2, cy0),
        seg(cx1 - 0.5, flap, cx1 - 0.5, cy0 - 2.1856), seg(cx0, cy0, cx1, cy0),
        seg(cx0 + 0.5, cy0 - 2.1856, cx0 + 0.5, flap), seg(cx0 + 0.5, flap, cx1 - 0.5, flap),
        seg(hexFoldPts[0].x, hexFoldPts[0].y, hexFoldPts[1].x, hexFoldPts[1].y),
        seg(hexFoldPts[2].x, hexFoldPts[2].y, hexFoldPts[3].x, hexFoldPts[3].y),
        seg(hexFoldPts[3].x, hexFoldPts[3].y, hexFoldPts[4].x, hexFoldPts[4].y),
        seg(hexFoldPts[4].x, hexFoldPts[4].y, hexFoldPts[5].x, hexFoldPts[5].y),
        seg(hexFoldPts[5].x, hexFoldPts[5].y, hexFoldPts[6].x, hexFoldPts[6].y),
        seg(hexFoldPts[6].x, hexFoldPts[6].y, hexFoldPts[7].x, hexFoldPts[7].y),
    ];
    // Travel clockwise around the outline in SVG coordinates. Each relief
    // bows into the centre panel, so both left and right cuts clear the tab.
    const outline: Pt[] = [
        pt(cx0 + 0.5, flap), pt(cx0 + 0.5 + flap, 0), pt(cx1 - 0.5 - flap, 0), pt(cx1 - 0.5, flap),
        pt(cx1 + 3, flap + 3.5), pt(cx1 + 40, flap + 3.5), pt(cx1 + 40, cy0 - 3.5), pt(cx1 + 3, cy0 - 3.5),
        ...relief(cx1, cy0 - RELIEF_RADIUS, -90 - RELIEF_ANGLE, -270),
        pt(sx2, cy0), pt(sx3, cy0 + flap), pt(sx3, cy1 - flap), pt(sx2, cy1), pt(cx1, cy1),
        ...relief(cx1, cy1 + RELIEF_RADIUS, -90, -270 + RELIEF_ANGLE).slice(1), pt(cx1 + 3, cy1 + 3.5), pt(cx1 + 40, cy1 + 3.5),
        pt(cx1 + 40, cy1 + 36.6), pt(cx1 + 3, cy1 + 36.6),
        ...relief(cx1, stripTop - RELIEF_RADIUS, -90 - RELIEF_ANGLE, -270), pt(totalW, stripTop), pt(totalW, totalH), pt(0, totalH), pt(0, stripTop),
        ...relief(cx0, stripTop - RELIEF_RADIUS, 90, -90 + RELIEF_ANGLE), pt(cx0 - 3, cy1 + 36.6),
        pt(cx0 - 40, cy1 + 36.6), pt(cx0 - 40, cy1 + 3.5), pt(cx0 - 3, cy1 + 3.5),
        ...relief(cx0, cy1 + RELIEF_RADIUS, 90 - RELIEF_ANGLE, -90), pt(sx1, cy1),
        pt(sx0, cy1 - flap), pt(sx0, cy0 + flap), pt(sx1, cy0), pt(cx0, cy0),
        ...relief(cx0, cy0 - RELIEF_RADIUS, 90, -90 + RELIEF_ANGLE).slice(1), pt(cx0 - 3, cy0 - 3.5),
        pt(cx0 - 40, cy0 - 3.5), pt(cx0 - 40, flap + 3.5), pt(cx0 - 3, flap + 3.5),
    ];
    const contours = polygonsToPath([outline, circle, hexCut]);
    const spokes = hexCut.map((a, i) => ({ a, b: spokeEnds[i] }));
    const out = buildDielineResult(panels, { bleed: f.bleed, foldPlane: 'center' });
    const b = f.bleed;
    // Bleed is the DXF 3 mm offset of the cut outline, written from the cut
    // geometry itself (diag = 3/sqrt(2) is the diagonal offset component).
    // Never scale the whole polygon to the overall size: at B-flute that pulled
    // the strip-top bleed edge above the cut. Only the strip's right/bottom
    // bleed edges move, with totalW/totalH; the strip-top bleed edge stays at
    // stripTop-3 and every upper point is thickness-independent.
    const diag = 3 / Math.SQRT2;
    const bleedPts: Pt[] = [
        pt(cx0 + 0.5 - diag, flap - diag), pt(cx0 + 0.5 + flap - 2 * diag + 3, -3),
        pt(cx1 - 0.5 - flap + 2 * diag - 3, -3), pt(cx1 - 0.5 + diag, flap - diag),
        pt(cx1 + 2 * diag, flap + 0.5), pt(cx1 + 43, flap + 0.5),
        pt(cx1 + 43, 43 - wall + cy0 - 2 * diag), pt(sx3 + 3, sx3 + 3 - (sx2 - cy0 + 2 * diag)),
        pt(sx3 + 3, cy1 - flap + 2 * diag - 3), pt(cx1 + 43, sx3 + cy1 - flap + 2 * diag - (cx1 + 43)),
        pt(cx1 + 43, stripTop - 3), pt(totalW + 3, stripTop - 3),
        pt(totalW + 3, totalH + 3), pt(-3, totalH + 3), pt(-3, stripTop - 3),
        pt(cx0 - 43, stripTop - 3), pt(cx0 - 43, (cx0 - 43) - (sx0 - cy1 + flap - 2 * diag)),
        pt(sx0 - 3, cy1 - flap + 2 * diag - 3), pt(sx0 - 3, cy0 + flap - 2 * diag + 3),
        pt(cx0 - 43, (sx0 + cy0 + flap - 2 * diag) - (cx0 - 43)),
        pt(cx0 - 43, flap + 0.5), pt(cx0 - 2 * diag, flap + 0.5),
    ];
    return { ...out, cutPath: `${contours} ${segmentsToPath(spokes)}`, creasePaths: folds.map((l) => segmentsToPath([l])),
        bleedPath: b === 0 ? '' : polygonsToPath([bleedPts]), dxfBleed: true, overallSize: { width: totalW, height: totalH } };
}
