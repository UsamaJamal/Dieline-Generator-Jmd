import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { polygonToPath, polygonsToPath, pt, rect, round, roundPt, segmentToPath, type Segment } from '../geometry';
import { offsetOutline } from '../outlineOffset';
import { SAFE_MM } from '../result';
import { dims, hinge } from './parts';
import { askedBoard } from '../drawnBoard';
import { heartLidSheet } from './tuckLid110090Rules';

/**
 * Pacdora 110090 "Tuck-end (lid)" — a heart-tab gift carton, NOT the 110900 tuck-lid
 * (same URL slug, different template ID, size and shape; identity is slug + ID).
 *
 * Reference evidence (2026-12-23, public page, no login): factory 164 × 164 × 270 mm
 * Manufacture, white-350g t=0.5. The free DXF download at those defaults contains two
 * one net (x 30…710.5, y 63…592 in DXF coordinates; sheet x = DXF x − 30,
 * sheet y = 448 − DXF y); cut bounds are 680.5 × 529 mm, exactly the editor
 * Design area 26.7913 × 20.8268 in. Wall row: glue 25 tapered 15°, panels
 * 164/164/164/163.5 (last wall trimmed 0.5), height 270. Top: lid flaps 82 deep
 * (0.5 relief at the root) + true heart tabs 62 deep on panels 1/3 — diagonal
 * sides from a 41-wide base to r21 lobes centred ±20, dip 47.403 below the base —
 * with a 3 × 40 centre slit; trapezoidal tuck flaps 103 deep on panels 2/4, shoulder
 * 81 wide at 82 deep, two r4-cornered tip lobes split by a 2-wide slit running from
 * the tip through the 82-deep tip crease to 52 deep. Bottom closure 115 deep:
 * panel 1 a notched rectangle (55-wide, 33-deep, r8 notch), panel 3 a tapered
 * flap (diagonal sides from the root corners to a 54.5-wide waist at 82 deep,
 * r8 bottom corners) tucking into panel 1's notch, and mirrored diagonal
 * trapezoids (76.5 deep) on panels 2/4. Creases: top hinges full width,
 * bottom hinges inset 0.4, verticals stopping 0.2 short of the bottom, heart and
 * tuck-tip hinges split by their slits. All read point-by-point from the DXF.
 * Fixture: resources/js/fixtures/dielines/tuck-lid-110090-164x164x270-white-350g-0.5mm-reference.dxf
 *
 * Inner ≈ manufacture − (1.2t, 1.2t, 3.2t), Outer ≈ manufacture + 0.8t (fitted to the
 * editor Info values at t=0.27…0.55; see docs note). Picker swept 2026-12-23:
 * white 210–400g + Custom on; kraft 120g greyed, 190/250/350g + Custom on
 * (0.26/0.33/0.46; an earlier 200/300/400 report was wrong); art 200/350g +
 * Custom on (0.2/0.32); corrugated N/F/E/B/C/BE + Custom on (1/1.2/1.5/3/4/4,
 * Custom 1.5 in 0.8–4), A and every multiwall greyed.
 */
export const TUCK_LID_110090_REFERENCE = {
    id: 110090,
    size: [164, 164, 270] as const,
    designArea: { width: 680.5, height: 529 },
    /** Editor Info at factory size, mm, by board thickness. */
    info: [
        { t: 0.27, inner: 163.70, outer: 164.24, outerDepth: 270.24, cutIn: 152.4319, creaseIn: 103.2409 },
        { t: 0.35, inner: 163.58, outer: 164.29, outerDepth: 270.30, cutIn: 152.4772, creaseIn: 103.2283 },
        { t: 0.42, inner: 163.48, outer: 164.33, outerDepth: 270.34, cutIn: 152.5169, creaseIn: 103.2173 },
        { t: 0.5, inner: 163.40, outer: 164.40, outerDepth: 270.40, cutIn: 152.5634, creaseIn: 103.2047 },
        { t: 0.55, inner: 163.34, outer: 164.40, outerDepth: 270.40, cutIn: 152.5909, creaseIn: 103.1969 },
    ],
} as const;

/**
 * The whole sheet is Pacdora's at every size and board: see tuckLid110090Rules.ts for the rules and where they were read.
 * The flap sizes are ours (Pacdora has no Details for this box): left alone they are Pacdora's own.
 */
export function generateTuckLid110090(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const sheet = heartLidSheet(L, W, D, t, f, askedBoard(params));
    const top = -Math.min(...sheet.outline.map((p) => p.y));
    const move = (polygon: Pt[]) => polygon.map((p) => roundPt(pt(p.x, p.y + top)));
    const line = (s: Segment): Segment => ({ a: roundPt(pt(s.a.x, s.a.y + top)), b: roundPt(pt(s.b.x, s.b.y + top)) });
    const { x, wallEnd, inset } = sheet;
    const ids = ['back', 'side-1', 'front', 'side-2'], names = ['Back', 'Side 1', 'Front', 'Side 2'];
    // Front is the root; the tube wraps back → side-1 → front → side-2, with the glue flap on the back.
    const parents = ['side-1', 'front', undefined, 'front'], hinges = [x[1], x[2], 0, x[3]];
    const window = params.options?.window ? [rect(x[2] + L * 0.25, D * 0.3, L * 0.5, D * 0.35)] : [];
    const upright = (at: number): Segment => ({ a: pt(at, 0), b: pt(at, wallEnd) });
    const topFold = (i: number): Segment => ({ a: pt(x[i], 0), b: pt(x[i + 1], 0) });
    const bottomFold = (i: number): Segment => ({ a: pt(x[i] + inset, D), b: pt(x[i + 1] - (i < 3 ? inset : 0), D) });
    const joined = (s: Segment) => { const l = line(s); return hinge(l.a, l.b); };

    const panels: Panel[] = ids.map((id, i) => ({
        id, name: names[i], polygon: move(rect(x[i], 0, x[i + 1] - x[i], D)),
        ...(parents[i] ? { parentId: parents[i], hinge: joined(upright(hinges[i])) } : {}),
        foldAngle: parents[i] ? 90 : 0, foldStage: [0, 0.3], side: 'outside',
        ...(id === 'front' && window.length ? { holes: window.map(move) } : {}),
    }));
    panels.push({ id: 'glue', name: 'Glue Flap', polygon: move(sheet.glue), hinge: joined(upright(x[0])), parentId: 'back', foldAngle: 90, foldStage: [0.05, 0.35], side: 'inside' });
    ids.forEach((id, i) => {
        if (i % 2) {
            const tuck = sheet.tucks[(i - 1) / 2];
            panels.push({
                id: `tuck-${id}`, name: `Tuck Flap ${i === 1 ? 1 : 2}`, polygon: move(tuck.outline), hinge: joined(topFold(i)),
                creases: tuck.folds.map(line), parentId: id, foldAngle: 90, foldStage: [0.4, 0.65], side: 'outside',
            });
            return;
        }
        const lid = sheet.lids[i / 2];
        panels.push({ id: `lid-${id}`, name: `Heart Lid ${i / 2 + 1}`, polygon: move(lid.face), hinge: joined(topFold(i)), parentId: id, foldAngle: 90, foldStage: [0.55, 0.8], side: 'outside' });
        panels.push({
            id: `heart-${id}`, name: `Heart Tab ${i / 2 + 1}`, polygon: move(lid.heart), hinge: joined(lid.fold), hingeGaps: [line(lid.cut)],
            parentId: `lid-${id}`,
            // Pacdora closed 3D (verified 2026-12-23): the lid flaps shut flat and the heart tabs fold UP upright at the
            // centre hinge, interlocked as one merged heart above the flat top. Negative because the heart already
            // points inward once its lid is shut; +90 would dive it inside the box.
            foldAngle: -90, foldStage: [0.8, 1], side: 'outside',
            // No stack lift: both hearts' inside caps meet in the centre plane and their boards extend outward, back to
            // back, so each side shows that heart's OUTSIDE face and the merged silhouette stays centred.
            stackLayer: 0,
        });
    });
    ids.forEach((id, i) => panels.push({
        id: `bottom-${id}`, name: `Bottom Flap ${i + 1}`, polygon: move(sheet.bottoms[i]), hinge: joined(bottomFold(i)),
        parentId: id, foldAngle: 90, foldStage: [0.3, 0.55], side: 'outside',
    }));

    const creases: Segment[] = [
        { a: pt(x[0], 0), b: pt(x[4], 0) }, ...[0, 1, 2, 3].map((i) => upright(x[i])), ...[0, 1, 2, 3].map(bottomFold),
        ...sheet.lids.flatMap(({ fold, cut }) => [{ a: fold.a, b: cut.a }, { a: cut.b, b: fold.b }]), ...sheet.tucks.flatMap((tuck) => tuck.folds),
    ].map(line);
    const outline = move(sheet.outline);
    // Glue is not printed: the bleed starts at the back wall.
    const printed = [...outline.slice(1, -1), ...move([pt(x[0], D)])];
    return {
        panels, bleed: f.bleed, dxfBleed: f.bleed > 0,
        cutPath: [outline, ...sheet.lids.map(({ slot }) => move(slot)), ...window.map(move)].map(polygonToPath).join(' '),
        creasePaths: creases.map(segmentToPath),
        bleedPath: f.bleed > 0 ? polygonsToPath(offsetOutline(printed, f.bleed)) : '',
        safePath: polygonsToPath(panels.flatMap((p) => offsetOutline(p.polygon, -SAFE_MM))),
        // A shoulder wider than a narrow last wall stands out past it.
        overallSize: { width: round(Math.max(...outline.map((p) => p.x))), height: round(Math.max(...outline.map((p) => p.y))) },
        sizes: {
            inner: { length: L - 1.2 * t, width: W - 1.2 * t, depth: D - 3.2 * t },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 0.8 * t, width: W + 0.8 * t, depth: D + 0.8 * t },
            foldOffset: t,
        },
    };
}
