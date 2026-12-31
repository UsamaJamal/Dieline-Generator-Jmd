import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { polygonsToPath, pt } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { resolveFlaps } from '../flaps';
import { is0409EditorE, measured0409Corrugated, measured0409Paper, measured0409Stock, needs0409LateWrap } from './fefco0409-profile';

const names = ['left', 'base', 'right', 'cover', 'end'] as const;

function curve(center: Pt, rx: number, ry: number, start: number, end: number): Pt[] {
    return Array.from({ length: 33 }, (_, i) => {
        const angle = start + (end - start) * i / 32;
        return pt(center.x + rx * Math.cos(angle), center.y + ry * Math.sin(angle));
    });
}

/** FEFCO 0409. The fold junctions follow the cuts and creases in the 305 × 202 × 62 DXF. */
export function generateFefco0409(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const l = Math.max(20, L - 2 * t), w = Math.max(10, W), d = Math.max(5, D);
    const sizes = resolveFlaps(params);
    const measured = measured0409Stock(params);
    const paper = measured ? undefined : measured0409Paper(params);
    const corrugated = measured || paper ? undefined : measured0409Corrugated(params);
    // The right wall is the nominal spine. The first wall and overlapping
    // cover absorb stock allowance without shifting that crease-to-crease gap.
    // Paper take-up steps down to the 0.05 mm grid (every paper stock at
    // the catalogue size: 0.2->0.1, 0.27->0.15, 0.42->0.25, 0.55->0.35,
    // 0.8->0.5); corrugated rounds to the 0.5 mm grid. Named A/AB/F
    // captures override their stock below.
    const defaultTakeUp = t < 1
        ? params.measuredPaperPreset || params.measuredEditorStock || paper
            ? Math.floor((2 * t / 3) * 20 + 1e-9) / 20
            : Math.round((2 * t / 3) * 10) / 10
        : Math.round((2 * t / 3) * 2) / 2;
    const measuredTakeUp = measured === '151010-a5' ? 3 : measured === '151010-ab7' ? 5 : undefined;
    const takeUp = Math.min(d / 4, measuredTakeUp ?? paper?.takeUp ?? corrugated?.takeUp ?? defaultTakeUp);
    const reliefRadius = corrugated?.reliefRadius ?? Math.min(t, Math.max(1.5, t / 2));
    // The two .80 mm captures recess the broad flap below the corner tips.
    // Its measured bleed has matching narrow tapered returns.
    const baseTipExtra = paper?.baseTipExtra ?? corrugated?.baseTipExtra ?? (t < 1 ? Math.max(0, t - takeUp) : 0);
    const xs = [0, d - takeUp, d + w - takeUp, 2 * d + w - takeUp, 2 * d + 2 * w + t - takeUp, 3 * d + 2 * w + t - takeUp];
    const first = sizes.foldOffset, second = sizes.fefcoSecondLayerOffset;
    const endStep = Math.max(0, second - first);
    const notchHalf = Math.min(sizes.fefcoThumbDepth, l / 2);
    const notchY = Math.max(notchHalf, Math.min(l - notchHalf, sizes.fefcoThumbOffset));
    const notchInset = Math.min(sizes.fefcoThumbRadius, d * 0.5);
    const panels: Panel[] = [];

    for (let i = 0; i < names.length; i++) {
        const id = names[i], x0 = xs[i], x1 = xs[i + 1];
        const short = i % 2 === 0;
        const offset = i >= 3 ? second : first;
        const shoulder = Math.min(first, reliefRadius, (x1 - x0) / 4);
        const chamfer = Math.min(first, 3, (x1 - x0) / 4);
        const root = i === 4 ? endStep : short ? 0 : offset;

        const flapDepth = short ? sizes.cornerFlap : i === 3 ? sizes.lidDepth : sizes.cornerFlap - first + baseTipExtra;
        const depth = Math.max(1, flapDepth);
        const radius = Math.min(corrugated?.cornerRadius ?? sizes.fefcoCornerRadius, depth / 3, (x1 - x0) / 6);
        const leftInset = i === 4 ? endStep : 0;
        const rightInset = i >= 3 ? endStep : 0;
        const row = (bottom: boolean, x: number, outward: number) => pt(x, bottom ? l + outward : -outward);

        const wallEdge = (bottom: boolean) => {
            const p = (x: number, y: number) => row(bottom, x, y);
            if (short) return [p(x0, leftInset), p(x1, rightInset)];
            // The broad flap has square tips. Its wall closes the rounded relief
            // up to the shorter crease between the two vertical cut edges.
            const end = (x: number, direction: number) => {
                const seam = direction === 1 ? leftInset : rightInset;
                if (shoulder === 0) return [p(x, seam), p(x, root)];
                const arcEnd = Math.min(root, seam + shoulder);
                const centre = p(x, arcEnd);
                const arc = curve(centre, shoulder, arcEnd - seam,
                    bottom ? -Math.PI / 2 : Math.PI / 2, direction === 1 ? 0 : bottom ? -Math.PI : Math.PI);
                return [p(x, seam), ...arc, p(x + direction * shoulder, root)];
            };
            return [...end(x0, 1), ...end(x1, -1).reverse()];
        };
        const top = wallEdge(false), bottom = wallEdge(true);
        const notch = i === 4 && notchHalf && notchInset
            ? curve(pt(x1, notchY), notchInset, notchHalf, -Math.PI / 2, -3 * Math.PI / 2)
            : [];
        const parentId = i === 1 ? undefined : i === 0 || i === 2 ? 'base' : names[i - 1];
        const hingeX = i === 0 ? x1 : x0;
        const wallSeam = i === 4 ? endStep : 0;
        panels.push({
            id, name: id === 'end' ? 'End panel' : id,
            polygon: [...top, ...notch, ...bottom.reverse()].filter((v, index, points) =>
                !index || Math.hypot(v.x - points[index - 1].x, v.y - points[index - 1].y) > 0.0001),
            side: 'outside', foldAngle: parentId ? 90 : 0,
            ...(parentId ? { parentId, hinge: hinge(pt(hingeX, -wallSeam), pt(hingeX, l + wallSeam)), foldStage: [.2, .7] } : {}),
        });

        for (const isBottom of [false, true]) {
            const p = (x: number, y: number) => row(isBottom, x, y);
            const free = root + depth;
            let outline: Pt[];
            let crease: [Pt, Pt];
            if (short) {
                const angle = sizes.fefcoCornerAngle * Math.PI / 180;
                const taperedEdge = (x: number, y: number, direction: number) => {
                    const fillet = curve(pt(x, y + radius), radius, radius, -Math.PI / 2, -angle);
                    const tangent = fillet[fillet.length - 1];
                    const tip = Math.min((x1 - x0) * .48, tangent.x - x + (free - tangent.y) * Math.tan(angle));
                    return [...fillet.map((v) => p(x + direction * (v.x - x), v.y)), p(x + direction * tip, free)];
                };
                const left = i === 0
                    ? [p(x0, leftInset), p(x0 + chamfer, root + chamfer), p(x0 + chamfer, free)]
                    : taperedEdge(x0, leftInset, 1);
                const right = i === 4
                    ? [p(x1, rightInset), p(x1 - chamfer, root + chamfer), p(x1 - chamfer, free)]
                    : taperedEdge(x1, rightInset, -1);
                outline = [...left, ...right.reverse()];
                crease = [p(x0, leftInset), p(x1, rightInset)];
            } else {
                const a = p(x0 + shoulder, root), b = p(x1 - shoulder, root);
                outline = [a, p(a.x, free), p(b.x, free), b];
                crease = [a, b];
            }
            panels.push({
                id: `${id}-${isBottom ? 'bottom' : 'top'}-flap`, name: `${id} ${isBottom ? 'bottom' : 'top'} flap`,
                polygon: outline.filter((v, index) => !index || v.x !== outline[index - 1].x || v.y !== outline[index - 1].y),
                parentId: id, hinge: hinge(...crease), foldAngle: 90, foldStage: [0, .3], side: 'outside',
            });
        }
    }
    // Folding the overlap with the cover clips the first wall on thinner grades.
    const editorE = is0409EditorE(params);
    if (editorE || needs0409LateWrap(params)) {
        panels.find(p => p.id === 'end')!.foldStage = [.7, .92];
    } else if (!measured && !paper && !corrugated && t < 1 && d * 2 >= w) {
        panels.find(p => p.id === 'end')!.foldStage = [.7, .85];
    }
    // Pacdora 151010 shows no safe line in any state checked (2026-12-31).
    const result = { ...buildDielineResult(panels, { bleed: 0 }), safePath: '' };
    const bleed = sizes.bleed;
    if (!bleed) return editorE ? { ...result, bleedPath: '' } : result;

    // The DXF bridges the narrow relief slots across the first three flaps.
    // Build that print boundary explicitly so editing the thumb cut cannot
    // change the bleed around an unrelated flap through polygon union.
    const originY = result.panels.find((p) => p.id === 'left')!.polygon[0].y;
    const right = xs[5];
    const shoulder = (i: number) => Math.min(first, reliefRadius, (xs[i + 1] - xs[i]) / 4);
    const outerChamfer = (i: number) => Math.min(first, 3, (xs[i + 1] - xs[i]) / 4);
    const leftX = outerChamfer(0) - bleed, rightX = right - outerChamfer(4) + bleed;
    const stepIn = Math.max(xs[2], xs[3] + shoulder(3) - bleed);
    const stepOut = Math.max(stepIn, Math.min(xs[4] + d / 2, xs[4] - shoulder(3) + bleed));
    const chamfer = bleed * (Math.SQRT2 - 1);
    const innerDepth = Math.max(sizes.cornerFlap, first + 1) + bleed;
    const lidDepth = second + sizes.lidDepth + bleed;
    const endDepth = endStep + sizes.cornerFlap + bleed;
    const edge = (bottom: boolean) => {
        const p = (x: number, y: number) => pt(x, originY + (bottom ? l + y : -y));
        // Native AB7, BC7 and Custom7 have tapered bleed returns at four slots.
        // AB and BC/custom have different depths; leave other cases unchanged.
        const nativeReliefDrop = measured === '151010-ab7' ? 8.21745 : corrugated?.bleedReliefDrop;
        const hasReliefReturns = nativeReliefDrop !== undefined;
        const reliefDrop = nativeReliefDrop ?? 0, reliefDiagonal = reliefDrop * Math.tan(Math.PI / 60);
        const leftSlot = xs[1] + shoulder(1) - bleed;
        const middleSlot = xs[2] - shoulder(1) + bleed;
        return [
            p(-bleed, chamfer), p(leftX, outerChamfer(0) + chamfer), p(leftX, innerDepth),
            ...(baseTipExtra > 0 ? [
                p(xs[1] + shoulder(1) - bleed, innerDepth), p(xs[1] + shoulder(1) - bleed, innerDepth + baseTipExtra),
                p(xs[2] - shoulder(1) + bleed, innerDepth + baseTipExtra), p(xs[2] - shoulder(1) + bleed, innerDepth),
            ] : []),
            // Recessed base tip: the bleed step sits just outside the base
            // flap edges (measured offsets at the catalogue size), so it
            // moves with the panels instead of fixed coordinates.
            ...(paper?.baseTipExtra === -0.2 ? [
                p(xs[1] + shoulder(1) - 0.08983, innerDepth),
                p(xs[1] + shoulder(1) - 0.07935, innerDepth + baseTipExtra),
                p(xs[2] - shoulder(1) + 0.07939, innerDepth + baseTipExtra),
                p(xs[2] - shoulder(1) + 0.08986, innerDepth),
            ] : []),
            ...(hasReliefReturns ? [
                p(leftSlot - reliefDiagonal, innerDepth), p(leftSlot, innerDepth - reliefDrop), p(leftSlot, innerDepth),
                p(middleSlot, innerDepth), p(middleSlot, innerDepth - reliefDrop), p(middleSlot + reliefDiagonal, innerDepth),
                p(stepIn - reliefDiagonal, innerDepth), p(stepIn, innerDepth - reliefDrop),
            ] : [p(stepIn, innerDepth)]),
            p(stepIn, lidDepth), p(stepOut, lidDepth),
            ...(hasReliefReturns ? [p(stepOut, endDepth - reliefDrop), p(stepOut + reliefDiagonal, endDepth)] : [p(stepOut, endDepth)]),
            p(rightX, endDepth),
            p(rightX, endStep + outerChamfer(4) + chamfer), p(right + bleed, endStep + chamfer),
        ];
    };
    const half = Math.max(0, notchHalf - bleed);
    const inset = Math.max(0, notchInset - bleed);
    const cy = originY + notchY;
    const notchBleed = half && inset ? [
        pt(right + bleed, cy - half), pt(right, cy - half),
        ...Array.from({ length: 33 }, (_, i) => {
            const t = i / 32;
            const u = i <= 16 ? 2 * t : 2 * (1 - t);
            return pt(right - inset * (2 * u - u * u), cy + Math.sign(t - .5) * half * (1 - u * u));
        }),
        pt(right + bleed, cy + half),
    ] : [];
    return { ...result, bleed, dxfBleed: true, bleedPath: polygonsToPath([[...edge(false), ...notchBleed, ...edge(true).reverse()]]) };
}
