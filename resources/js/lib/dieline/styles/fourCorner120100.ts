import type { BoxParams, DielineResult, Pt } from '../../../types/design';
import { arcPoints, polygonToPath, pt, roundPt, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { dims } from './parts';
import { generateFourCornerTray } from './folding-extra';
import { fourCorner120100Grade, isFourCorner120100, tray120100 } from './fourCorner120100Profile';

export const FOUR_CORNER_120100_E15 = 'pacdora-120100-manufacture-e15-180x120x50';

export function generateEditorFourCorner(params: BoxParams): DielineResult {
    if (!isFourCorner120100(params)) return generateFourCornerTray(params);
    const { L, W, D } = dims(params);
    if (L === 305 && W === 202 && D === 61) {
        const grade = fourCorner120100Grade(params)!;
        const sheet = editorTray(grade, { length: L, width: W, depth: D });
        // The dimension runs to the right wall. Thin tabs extend beyond it.
        if (grade.extra) sheet.editorWidth = L + 2 * D + grade.extra;
        return sheet;
    }
    if (params.measuredEditorStock !== 'corrugated-e') return editorTray(fourCorner120100Grade(params)!);
    return generateMeasuredFourCorner120100({ ...params, ...tray120100 }, {
        profile: FOUR_CORNER_120100_E15, material: params.measuredEditorStock, sizeMode: 'manufacture',
    }) ?? generateFourCornerTray(params);
}

export function generateMeasuredFourCorner120100(
    params: BoxParams,
    selection: { profile?: string; material?: string; sizeMode?: string },
): DielineResult | undefined {
    if (selection.profile !== FOUR_CORNER_120100_E15 || selection.material !== 'corrugated-e' || selection.sizeMode !== 'manufacture' ||
        params.style !== 'four-corner-tray' || params.unit !== 'mm' || params.construction !== 'folding' ||
        params.length !== 180 || params.width !== 120 || params.depth !== 50 || params.thickness !== 1.5 ||
        Object.keys(params.options ?? {}).length || Object.keys(params.flapSizes ?? {}).length) return undefined;

    const { length: L, width: W, depth: D, thickness: t } = params;
    const R = 5, thumb = 7.5, b = 5, a = (3 * Math.PI) / 180, m = Math.tan(a);
    const rise = 1 / Math.cos(a), angle = Math.PI / 2 - a;
    const width = L + 2 * D, height = W + 2 * D, xMid = width / 2, yMid = height / 2;
    const slot = pt(L + D, D), topShoulder = slot.x - t, sideRoot = slot.y + t;
    const c1 = pt(width - R, (D + t) * m + R * (rise - m));
    const c2 = pt(width - R, D - t * rise - D * m - R * (rise - m));

    const symmetric = (rightTop: Pt[], bottomNotch: Pt[], topNotch: Pt[]): Pt[] => {
        const y = (p: Pt) => pt(p.x, height - p.y), x = (p: Pt) => pt(width - p.x, p.y);
        const rightBottom = rightTop.map(y).reverse();
        return [...rightTop, ...rightBottom, ...bottomNotch, ...rightBottom.map(x).reverse(), ...rightTop.map(x).reverse(), ...topNotch];
    };
    const tabEdge = [
        pt(topShoulder, 0),
        ...arcPoints(c1, R, -angle, 0, 48),
        ...arcPoints(c2, R, 0, angle, 48),
    ];
    const thumbBottom = arcPoints(pt(xMid, height), thumb, 0, -Math.PI, 96);
    const thumbTop = arcPoints(pt(xMid, 0), thumb, Math.PI, 0, 96);
    const cutPath = polygonToPath(symmetric([
        pt(xMid + thumb, 0), ...tabEdge,
        ...arcPoints(slot, t, -Math.PI / 2 - a, -3 * Math.PI / 2, 80),
        pt(width, sideRoot + D * m), pt(width, yMid),
    ], thumbBottom, thumbTop));

    const radial = (c: Pt, r: number, angle: number) => pt(c.x + r * Math.cos(angle), c.y + r * Math.sin(angle));
    const q = (a: Pt, h: Pt, c: Pt, t: number) => {
        const u = 1 - t;
        return pt(u * u * a.x + 2 * t * u * h.x + t * t * c.x, u * u * a.y + 2 * t * u * h.y + t * t * c.y);
    };
    const quad = (p0: Pt, hold: Pt, p2: Pt, end = 1): Pt[] => Array.from({length: 49}, (_, i) => q(p0,hold,p2,end*i/48));
    const roundQ = (centre: Pt, radius: number, s: number, e: number) => {
        const rControl = radius / Math.cos((e - s) / 2);
        return [radial(centre, radius, s), radial(centre, rControl, (s + e) / 2), radial(centre, radius, e)] as const;
    };
    const rr = R + b, rb = thumb - b;
    const outer = roundQ(c2, rr, angle / 2, angle);
    const intercept = (x: number) => sideRoot + (x - slot.x) * m - b * rise;
    // Clip the lower outer flare to the side-wall's independently offset top edge.
    let min = 0, max = 1;
    for (let i = 0; i < 48; i++) {
        const v = (min + max) / 2, p = q(...outer, v);
        if (p.y < intercept(p.x)) min = v; else max = v;
    }
    const bleedTop = [
        pt(xMid + rb, -b), pt(topShoulder + b * (rise - 1) / m, -b),
        ...quad(...roundQ(c1, rr, -angle, -angle / 2)),
        ...quad(...roundQ(c1, rr, -angle / 2, 0)),
        ...quad(...roundQ(c2, rr, 0, angle / 2)), ...quad(...outer, (min + max) / 2),
        pt(width + b, intercept(width + b)), pt(width + b, yMid),
    ];
    // The native artwork uses two tangent quadratics on the top left thumb
    // quadrant and one quadrant quadratic on the other three sides.
    const topNotch = [
        ...quad(...roundQ(pt(xMid, 0), rb, Math.PI, 3*Math.PI/4)),
        ...quad(...roundQ(pt(xMid, 0), rb, 3*Math.PI/4, Math.PI/2)),
        ...quad(pt(xMid, rb), pt(xMid+rb, rb), pt(xMid+rb, 0)),
    ];
    const bottomNotch = [
        ...quad(pt(xMid+rb, height), pt(xMid+rb, height-rb), pt(xMid, height-rb)),
        ...quad(pt(xMid, height-rb), pt(xMid-rb, height-rb), pt(xMid-rb, height)),
    ];
    const bleedPath = polygonToPath(symmetric(bleedTop, bottomNotch, topNotch));
    const result = generateFourCornerTray({ ...params, flapSizes: { foldOffset: t, slotRadius: t, bleed: b } });
    if (isFourCorner120100(params)) {
        // Split the rounded slot at the exact wall hinge so the 3D panels
        // meet on both sides of the score. Mirror the same tab at each corner.
        const tab = [...tabEdge, ...arcPoints(slot, t, -Math.PI / 2 - a, -Math.PI, 40)];
        const floorCorner = arcPoints(slot, t, -Math.PI, -3 * Math.PI / 2, 40);
        const panels = result.panels.map(panel => {
            if (panel.id === 'base') return { ...panel, polygon: symmetric(floorCorner, [], []).map(q => roundPt(q)) };
            if (panel.id === 'back' || panel.id === 'front') {
                const notch = panel.id === 'back' ? thumbTop : [...thumbBottom].reverse();
                return { ...panel, polygon: [...panel.polygon.slice(0, 2), ...notch.map(q => roundPt(q)), ...panel.polygon.slice(-2)] };
            }
            if (!panel.id.startsWith('tab-')) return panel;
            const left = panel.id.endsWith('-left'), front = panel.id.startsWith('tab-front-');
            return { ...panel, polygon: tab.map(q => roundPt(pt(left ? width - q.x : q.x, front ? height - q.y : q.y))) };
        });
        return { ...result, panels, cutPath, bleedPath, dxfBleed: true };
    }
    return { ...result, cutPath, bleedPath, dxfBleed: true };
}

// Pacdora splits the front and back into three faces along the two
// diagonals. Keep one wall and both scores in the local representation.
function editorTray(grade: NonNullable<ReturnType<typeof fourCorner120100Grade>>,
    size: Pick<BoxParams, 'length' | 'width' | 'depth'> = tray120100): DielineResult {
    const { length: L, width: W, depth: D } = size;
    const { offset, radius: r, extra, bleedMm: b } = grade;
    const width = L + 2 * (D + extra), height = W + 2 * D;
    const a = 3 * Math.PI / 180, m = Math.tan(a), rise = 1 / Math.cos(a);
    const theta = Math.PI / 2 - a, R = 5;
    // A thin board may have tabs that project beyond the side walls. The
    // slot circle intersects both hinges, splitting it across three faces.
    const x = width - extra - D, tab = x - offset, slot = pt(tab + r, D);
    const split = -Math.PI - Math.acos(Math.max(0, 1 - offset / r));
    const base = arcPoints(slot, r, -Math.PI, split, 48);
    // A wider fold offset leaves a straight land between the end of
    // the slot and the side crease, e.g. 0.5 mm on 3 mm B-flute.
    if (offset > r) base.push(pt(x, D + r));
    const side = offset < r ? arcPoints(slot, r, split, -1.5 * Math.PI, 32) : [pt(x, D + r)];
    const tip = pt(x + D, D + r + (x + D - Math.max(x, slot.x)) * m);
    const left = (p: Pt) => pt(width - p.x, p.y);
    const front = (p: Pt) => pt(p.x, height - p.y);
    const pair = (points: Pt[], mirror: (p: Pt) => Pt) => [...points, ...points.map(mirror).reverse()];
    const end = tab + grade.tab;
    const ear = [
        pt(tab, 0),
        ...arcPoints(pt(end - R, grade.tab * m + R * (rise - m)), R, -theta, 0, 48),
        ...arcPoints(pt(end - R, D - r * rise - (end - slot.x) * m - R * (rise - m)), R, 0, theta, 48),
        ...arcPoints(slot, r, -Math.PI / 2 - a, -Math.PI, 48),
    ];
    const top = [pt(width - tab, D), pt(width - tab, 0),
        ...arcPoints(pt(width / 2, 0), 7.5, Math.PI, 0, 96), pt(tab, 0), pt(tab, D)];
    const right = pair([...side, tip], front);
    const floor = pair(pair(base, front), left);
    const panels = generateFourCornerTray({
        ...size, unit: 'mm', style: 'four-corner-tray', construction: 'folding', thickness: grade.t,
    }).panels.map(panel => {
        if (panel.id === 'base') return { ...panel, polygon: floor };
        const mirror = (p: Pt) => panel.id.includes('front') ? front(p) : p;
        if (panel.id === 'front' || panel.id === 'back') {
            const polygon = top.map(mirror);
            const fold = pt(tab - D, 0);
            return {
                ...panel, polygon, hinge: { a: polygon[0], b: polygon.at(-1)! },
                solidCreases: [{ a: polygon[0], b: mirror(left(fold)) }, { a: polygon.at(-1)!, b: mirror(fold) }],
            };
        }
        const orient = (p: Pt) => mirror(panel.id.endsWith('left') ? left(p) : p);
        const wall = panel.id === 'left' || panel.id === 'right';
        const polygon = (wall ? right : ear).map(orient);
        const a = polygon[0], z = polygon.at(-1)!;
        return { ...panel, polygon, hinge: wall ? { a, b: z } : { a: z, b: a } };
    });
    const sheet = buildDielineResult(panels, { bleed: 0 });
    const outline = svgPathToPolylines(grade.bleed, { precise: true })[0].pts;
    return { ...sheet, bleed: b, dxfBleed: true, bleedPath: polygonToPath(translate(outline, -b, -b)) };
}
