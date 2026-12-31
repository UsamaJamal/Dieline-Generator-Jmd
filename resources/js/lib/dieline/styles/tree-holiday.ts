import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { polygonsToPath, pt, rect, round, union } from '../geometry';
import { buildDielineResult } from '../result';
import { treeHolidayGap } from '../treeHoliday181600';
import { dims, hinge } from './parts';

/**
 * Pacdora 181600 Tree-shaped Holiday Box (public page + free DXF at defaults,
 * 2026-12-23). Two pieces, body and lid. Each piece is two triangular tree
 * panels (pointed top, trapezoidal trunk notch at the base) plus a perimeter
 * band strip whose panel widths are the tree outline segment lengths
 * (slope, bottom leg, trunk side, trunk top, trunk side, bottom leg, slope),
 * with five sloping-edge glue trapezoids on the band's top edge and a tapered
 * glue flap at its left end. The lid tree is 2 mm wider/taller than the body
 * tree so it fits over it; the lid band is shallower (Details: lid height).
 *
 * Manufacture dimensions: L = tree base, W = tree height, D = body band
 * height (Details L1). Pacdora's design area was exactly 715.24 x 628 mm
 * (28.1591 x 24.7244 in) at the default 180 x 200 x 60 mm for every material
 * actually selected (white 210-400/custom, kraft 190/250/350/custom, N-flute
 * at 0.8 mm). Rechecked 2026-12-24: Pacdora DXFs downloaded at N-flute
 * 0.8, white, kraft and art are entity-identical, so cut, crease and the
 * 5 mm bleed do not move with material/thickness at all on this template;
 * only inner/outer size figures change with board thickness.
 *
 * The rules by size (`treeHoliday181600.ts`, and the flaps here) were fitted on 2026-12-30 to Pacdora's own drawings at
 * 91 sizes and boards, 50 to 600 mm; some are kept in fixtures/dielines/knife-181600.json.
 */
export const TREE_181600 = {
    id: 181600,
    size: [180, 200, 60] as const,
    designArea: [715.24, 628] as const,
    /** Lid tree oversize over the body tree, mm (DXF: 182 x 202 over 180 x 200). */
    lidFit: 2,
};

type Piece = {
    part: 'base' | 'lid';
    label: string;
    /** Tree base / height. */
    base: number;
    height: number;
    /** Band height (body L1, lid height). */
    band: number;
    /** Trunk opening (Details L1), its end width (L2) and its height (W1), body values. */
    neck: number;
    trunkWidth: number;
    trunkHeight: number;
    /** Glue flaps on the slopes and legs (Details G1), and round the trunk (G2). */
    slopeFlap: number;
    trunkFlap: number;
    /** Glue flap end angle, degrees. */
    glueAngle: number;
};

function piecePanels(piece: Piece, o: { glue: number; x0: number; yTreeBase: number; gap: number }): Panel[] {
    const { part, label } = piece;
    const prefix = part === 'lid' ? 'lid-' : '';
    const same = { side: 'outside' as const, part };
    const panels: Panel[] = [];
    const B = piece.base;
    const H = piece.height;
    // The lid is the same with 2 more across and 1 more down the trunk.
    const fit = part === 'lid' ? TREE_181600.lidFit : 0;
    const notchTop = piece.trunkWidth + fit;
    const notchOpen = piece.neck + fit;
    const notchDepth = piece.trunkHeight + fit / 2;
    const tree = (x: number): Pt[] => [
        pt(x, o.yTreeBase),
        pt(x + B / 2, o.yTreeBase - H),
        pt(x + B, o.yTreeBase),
        pt(x + (B + notchOpen) / 2, o.yTreeBase),
        // The trunk protrudes below the tree base line (DXF: body trunk
        // 30 mm below the 200 mm slope base, lid 31 below its 202 base).
        pt(x + (B + notchTop) / 2, o.yTreeBase + notchDepth),
        pt(x + (B - notchTop) / 2, o.yTreeBase + notchDepth),
        pt(x + (B - notchOpen) / 2, o.yTreeBase),
    ];
    // Front and back tree panels, side by side as on the DXF sheet
    panels.push({ id: `${prefix}tree-front`, name: `${label} Tree Front`, polygon: tree(o.x0), foldAngle: 0, foldStage: [0, 0.2], ...same });
    panels.push({ id: `${prefix}tree-back`, name: `${label} Tree Back`, polygon: tree(o.x0 + B + o.gap), foldAngle: 0, foldStage: [0, 0.2], ...same });

    // Perimeter band: panel widths are the tree outline segment lengths.
    const slope = Math.hypot(B / 2, H);
    const leg = (B - notchOpen) / 2;
    const trunkSide = Math.hypot((notchTop - notchOpen) / 2, notchDepth);
    // DXF crease positions: slope widths rounded to 0.01 mm, trunk-side
    // widths truncated, so creases land exactly on the DXF positions and
    // the sheet width is the measured 715.24 mm.
    const trunc = (w: number) => Math.floor(w * 100) / 100;
    const round2 = (w: number) => Math.round(w * 100) / 100;
    const widths = [round2(slope), leg, trunc(trunkSide), notchTop, trunc(trunkSide), leg, round2(slope)];
    const names = ['Slope Left', 'Bottom Left', 'Trunk Left', 'Trunk Top', 'Trunk Right', 'Bottom Right', 'Slope Right'];
    // The band's flaps stand one gap below the trunk's end.
    const bandTop = o.yTreeBase + notchDepth + o.gap + Math.max(piece.slopeFlap, piece.trunkFlap);
    const xs: number[] = [o.x0 + o.glue];
    for (const w of widths) xs.push(xs[xs.length - 1] + w);
    // Direction change of the tree outline at each band crease (degrees).
    const outline: Pt[] = [
        pt(B / 2, -H), pt(0, 0), pt((B - notchOpen) / 2, 0),
        pt((B - notchTop) / 2, -notchDepth), pt((B + notchTop) / 2, -notchDepth),
        pt((B + notchOpen) / 2, 0), pt(B, 0), pt(B / 2, -H),
    ];
    const turn = (i: number) => {
        const a = outline[i], b = outline[i + 1], c = outline[i + 2];
        const v1 = Math.atan2(b.y - a.y, b.x - a.x);
        const v2 = Math.atan2(c.y - b.y, c.x - b.x);
        let d = ((v2 - v1) * 180) / Math.PI;
        while (d > 180) d -= 360;
        while (d < -180) d += 360;
        return Math.abs(d);
    };
    // Root the strip at the trunk-top panel and fold outwards both ways.
    const rootIdx = 3;
    for (let i = 0; i < widths.length; i++) {
        const id = `${prefix}band-${i}`;
        const parent = i === rootIdx ? undefined : `${prefix}band-${i < rootIdx ? i + 1 : i - 1}`;
        const hingeX = i < rootIdx ? xs[i + 1] : xs[i];
        panels.push({
            id,
            name: `${label} Band ${names[i]}`,
            polygon: rect(xs[i], bandTop, widths[i], piece.band),
            foldAngle: i === rootIdx ? 0 : turn(i < rootIdx ? i : i - 1),
            foldStage: [0.2, 0.7],
            ...(parent ? { parentId: parent, hinge: hinge(pt(hingeX, bandTop), pt(hingeX, bandTop + piece.band)) } : {}),
            ...same,
        });
    }
    // Tapered glue flap at the left end of the band. Its end angle is the
    // Details side-panel / lid glue-flap angle (15 degrees at default: the
    // DXF taper inset is band * (1 - tan?) -- measured inset 4.02 mm on the
    // 60 mm body band and 4.02 on the 30 mm lid band, i.e. glue * tan(15deg)).
    const inset = Math.min(piece.band / 2 - 0.5, o.glue * Math.tan((piece.glueAngle * Math.PI) / 180));
    panels.push({
        id: `${prefix}glue-flap`,
        name: `${label} Glue Flap`,
        polygon: [pt(xs[0], bandTop), pt(xs[0] - o.glue, bandTop + inset), pt(xs[0] - o.glue, bandTop + piece.band - inset), pt(xs[0], bandTop + piece.band)],
        parentId: `${prefix}band-0`,
        hinge: hinge(pt(xs[0], bandTop), pt(xs[0], bandTop + piece.band)),
        foldAngle: 90,
        foldStage: [0.7, 0.9],
        side: 'inside',
        part,
    });
    // Glue flaps above the band's top edge, mitred where two meet: the slopes at the apex (half its angle) and at the
    // base (half the base angle), the trunk's by its taper. They leave out one flap height of the trunk side below the
    // leg. Pacdora cuts a slit at the crease inside the 2nd and 4th, so that each folds round the trunk's corner.
    const [first, second] = [piece.slopeFlap, piece.trunkFlap];
    const atApex = (first * H) / (B / 2);
    const atBase = (first * (slope + B / 2)) / H;
    const taper = (second * (notchTop - notchOpen)) / 2 / notchDepth;
    const side = (widths[2] * Math.max(0, notchDepth - second)) / notchDepth;
    // Id, band, foot from and to, top from and to, height, number in the name.
    const flaps: [string, number, number, number, number, number, number, string][] = [
        ['0', 0, xs[0], xs[1], xs[0] + atApex, xs[1] - atBase, first, '1'],
        ['1-0', 1, xs[1], xs[2], xs[1] + atBase, xs[2], first, '2 (1/2)'],
        ['1-1', 1, xs[2], xs[2] + side, xs[2], xs[2] + side - taper, second, '2 (2/2)'],
        ['2', 3, xs[3], xs[4], xs[3] + taper, xs[4] - taper, second, '3'],
        ['3-0', 5, xs[5] - side, xs[5], xs[5] - side + taper, xs[5], second, '4 (1/2)'],
        ['3-1', 5, xs[5], xs[6], xs[5], xs[6] - atBase, first, '4 (2/2)'],
        ['4', 6, xs[6], xs[7], xs[6] + atBase, xs[7] - atApex, first, '5'],
    ];
    for (const [id, parent, from, to, topFrom, topTo, height, name] of flaps) {
        panels.push({
            id: `${prefix}slope-flap-${id}`,
            name: `${label} Sloping Glue Flap ${name}`,
            polygon: [pt(from, bandTop), pt(topFrom, bandTop - height), pt(topTo, bandTop - height), pt(to, bandTop)],
            parentId: `${prefix}band-${parent}`,
            hinge: hinge(pt(from, bandTop), pt(to, bandTop)),
            foldAngle: 90,
            foldStage: [0.7, 1],
            ...same,
        });
    }
    return panels;
}

export function generateTreeHoliday(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const bodyBand = f.treeL1;
    const lidBand = f.lidDepth;
    // Sheet layout as on the DXF (flipped to y-down): body trees, body band, lid trees, lid band, one gap between each.
    const gap = treeHolidayGap(L);
    const both = { neck: f.treeNeck, trunkWidth: f.treeL2, trunkHeight: f.treeW1, slopeFlap: f.treeSlopeFlap1, trunkFlap: f.treeSlopeFlap2 };
    const flap = Math.max(f.treeSlopeFlap1, f.treeSlopeFlap2);
    const body = piecePanels(
        { part: 'base', label: 'Body', base: L, height: W, band: bodyBand, glueAngle: f.glueAngle, ...both },
        { glue: f.glue, x0: 0, yTreeBase: W, gap },
    );
    const bodyBandBottom = W + f.treeW1 + gap + flap + bodyBand;
    const lidTreeBase = bodyBandBottom + gap + (W + TREE_181600.lidFit);
    const lid = piecePanels(
        { part: 'lid', label: 'Lid', base: L + TREE_181600.lidFit, height: W + TREE_181600.lidFit, band: lidBand, glueAngle: f.treeLidGlueAngle, ...both },
        { glue: f.glue, x0: 0, yTreeBase: lidTreeBase, gap },
    );
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    const result = buildDielineResult([...body, ...lid], {
        parts: ['base', 'lid'],
        combinedSheet: true,
        bleed: f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // Manufacture creases are fixed across thickness on Pacdora; the
            // inside shrinks and the outside grows with the board.
            inner: size(L - 2 * t, W - 2 * t, D - 2 * t),
            knife: size(L, W, D),
            outer: size(L + TREE_181600.lidFit + 2 * t, W + TREE_181600.lidFit + 2 * t, D + t),
            foldOffset: round(t),
        },
    });
    if (params.measuredPaperPreset && params.flapSizes?.standard) result.dxfBleed = true;
    // Pacdora's bleed outline is a mitred offset of the cut outline (the tree
    // apex bleed comes to a point 12.18 mm past the cut at 5 mm bleed), where
    // the generic offset clips sharp corners. Rebuild it mitred, per piece.
    if (f.bleed > 0) {
        const miter = (polygon: Pt[], d: number): Pt[] => {
            const area2 = polygon.reduce((sum, q, i) => {
                const n = polygon[(i + 1) % polygon.length];
                return sum + q.x * n.y - n.x * q.y;
            }, 0);
            const sign = area2 >= 0 ? 1 : -1;
            const lines = polygon.map((q, i) => {
                const n = polygon[(i + 1) % polygon.length];
                const dx = n.x - q.x;
                const dy = n.y - q.y;
                const len = Math.hypot(dx, dy) || 1;
                // Outward normal for the polygon's winding.
                const nx = (sign * dy) / len;
                const ny = (-sign * dx) / len;
                return { px: q.x + nx * d, py: q.y + ny * d, dx: dx / len, dy: dy / len };
            });
            return lines.map((line, i) => {
                const prev = lines[(i + lines.length - 1) % lines.length];
                const denom = prev.dx * line.dy - prev.dy * line.dx;
                if (Math.abs(denom) < 1e-9) return pt(line.px, line.py);
                const t = ((line.px - prev.px) * line.dy - (line.py - prev.py) * line.dx) / denom;
                return pt(prev.px + prev.dx * t, prev.py + prev.dy * t);
            });
        };
        const outline = union([...body, ...lid].map((panel) => panel.polygon));
        result.bleedPath = polygonsToPath(outline.map((polygon) => miter(polygon, f.bleed)));
    }
    return result;
}
