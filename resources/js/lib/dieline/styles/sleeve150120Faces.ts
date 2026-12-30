import type { Panel, Pt } from '../../../types/design';
import { distance, pointInPolygon, type Segment } from '../geometry';
import { splitFaces } from './buckle156410Faces';

export { splitFaces };

/**
 * Pacdora 150120 "Sleeve Box with Tuck Front" knife tree (knife API `faces`/`folds`/`animation`,
 * 350g white 300 × 200 × 60): face name → saved panel id, parent face, fold angle (degrees) and
 * animation step. One connected tree rooted at the tray base H; the sleeve (TF…TH) hangs off H.
 */
export const SLEEVE_TREE: Record<string, { id: string; name: string; parent?: string; angle: number; step: number }> = {
    H: { id: 'sleeve-h', name: 'Tray base', angle: 0, step: 0 },
    FB: { id: 'sleeve-fb', name: 'Tray front', parent: 'H', angle: 90, step: 0 },
    HB: { id: 'sleeve-hb', name: 'Tray back', parent: 'H', angle: 90, step: 0 },
    L: { id: 'sleeve-l', name: 'Tray left wall', parent: 'H', angle: 90, step: 2 },
    R: { id: 'sleeve-r', name: 'Tray right wall', parent: 'H', angle: 90, step: 2 },
    TF: { id: 'sleeve-tf', name: 'Sleeve bottom', parent: 'H', angle: 0, step: 0 },
    F: { id: 'sleeve-f', name: 'Tray lid', parent: 'FB', angle: 90, step: 5 },
    FBL: { id: 'sleeve-fbl', name: 'Front flap left', parent: 'FB', angle: 90, step: 1 },
    FBR: { id: 'sleeve-fbr', name: 'Front flap right', parent: 'FB', angle: 90, step: 1 },
    HBL: { id: 'sleeve-hbl', name: 'Back flap left', parent: 'HB', angle: 90, step: 1 },
    HBR: { id: 'sleeve-hbr', name: 'Back flap right', parent: 'HB', angle: 90, step: 1 },
    HL: { id: 'sleeve-hl', name: 'Left inner wall', parent: 'L', angle: 179.8, step: 3 },
    HR: { id: 'sleeve-hr', name: 'Right inner wall', parent: 'R', angle: 179.8, step: 3 },
    TFB: { id: 'sleeve-tfb', name: 'Sleeve tuck flap', parent: 'TF', angle: 90.2, step: 2 },
    TFT: { id: 'sleeve-tft', name: 'Sleeve tuck', parent: 'TF', angle: 90, step: 2 },
    FL: { id: 'sleeve-fl', name: 'Lid flap left', parent: 'F', angle: 90.2, step: 4 },
    FR: { id: 'sleeve-fr', name: 'Lid flap right', parent: 'F', angle: 90.2, step: 4 },
    FT: { id: 'sleeve-ft', name: 'Lid front', parent: 'F', angle: 89.8, step: 5 },
    TH: { id: 'sleeve-th', name: 'Sleeve top', parent: 'TFT', angle: 90, step: 2 },
    FTL: { id: 'sleeve-ftl', name: 'Lid front flap left', parent: 'FT', angle: 90.2, step: 4 },
    FTR: { id: 'sleeve-ftr', name: 'Lid front flap right', parent: 'FT', angle: 90.2, step: 4 },
    THT: { id: 'sleeve-tht', name: 'Sleeve glue', parent: 'TH', angle: 89.8, step: 2 },
};
const STEPS = 6;

/** Knife face boxes [x, y, w, h] on the 763 × 584.75 sheet; each material's faces named by nearest centre. */
const KNIFE_BOXES: Record<string, [number, number, number, number]> = {
    H: [121.5, 64.25, 300, 200], FB: [121.5, 264.25, 300, 60], HB: [122, 4.75, 299, 59.5],
    L: [420, 64.25, 61.5, 200], R: [61.5, 64.25, 61.5, 200], TF: [563, 62.5, 200, 203.5],
    F: [123, 324.25, 297, 200.5], FBL: [421, 264.75, 80, 58.75], FBR: [42, 264.75, 80, 58.75],
    HBL: [420.5, 4.75, 80, 59], HBR: [42.5, 4.75, 80, 59], HL: [481.5, 64.25, 61.5, 200],
    HR: [0, 64.25, 61.5, 200], TFB: [563, 0, 200, 62.5], TFT: [563, 266, 200, 63],
    FL: [420, 324.25, 59.5, 200.5], FR: [63.5, 324.25, 59.5, 200.5], FT: [122, 524.75, 299, 60],
    TH: [563, 329, 200, 203.5], FTL: [421, 525.5, 52, 58.25], FTR: [70, 525.5, 52, 58.25], THT: [563, 532.5, 200, 19],
};
const KNIFE_SHEET = { w: 763, h: 584.75 };

const bbox = (poly: Pt[]) => {
    const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

/** Name face loops by their position on the sheet (normalised, so any material's scale lines up). */
export function nameFaces(loops: Pt[][], sheet: { w: number; h: number }): Record<string, Pt[]> {
    const named: Record<string, Pt[]> = {};
    const taken = new Set<string>();
    // Assign greedily by closest centre, largest faces first, so near-equal boxes do not collide.
    const ranked = loops.map((loop) => {
        const b = bbox(loop);
        return { loop, cx: (b.minX + b.maxX) / 2 / sheet.w, cy: (b.minY + b.maxY) / 2 / sheet.h, area: (b.maxX - b.minX) * (b.maxY - b.minY) };
    }).sort((a, z) => z.area - a.area);
    for (const { loop, cx, cy } of ranked) {
        let best = '', bestD = Infinity;
        for (const [name, [x, y, w, h]] of Object.entries(KNIFE_BOXES)) {
            if (taken.has(name)) continue;
            const d = Math.hypot(cx - (x + w / 2) / KNIFE_SHEET.w, cy - (y + h / 2) / KNIFE_SHEET.h);
            if (d < bestD) { best = name; bestD = d; }
        }
        if (best) { named[best] = loop; taken.add(best); }
    }
    return named;
}

const near = (p: Pt, poly: Pt[], tol: number) => {
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const ex = b.x - a.x, ey = b.y - a.y, len2 = ex * ex + ey * ey;
        const u = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / len2)) : 0;
        if (Math.hypot(p.x - a.x - u * ex, p.y - a.y - u * ey) <= tol) return true;
    }
    return false;
};

/** The fold tree Pacdora animates for 150120. Holes go to the face that holds them. */
export function sleevePanels(faces: Record<string, Pt[]>, creases: Segment[], holes: Pt[][] = []): Panel[] {
    const panels: Panel[] = [];
    for (const [face, spec] of Object.entries(SLEEVE_TREE)) {
        const polygon = faces[face];
        if (!polygon) continue;
        const panel: Panel = {
            id: spec.id, name: spec.name, polygon, side: 'outside',
            foldAngle: spec.angle, foldStage: [spec.step / STEPS, (spec.step + 1) / STEPS],
        };
        const inside = holes.filter((hole) => pointInPolygon({ x: hole.reduce((s, p) => s + p.x, 0) / hole.length, y: hole.reduce((s, p) => s + p.y, 0) / hole.length }, polygon));
        if (inside.length) panel.holes = inside;
        const parent = spec.parent && faces[spec.parent];
        if (parent) {
            panel.parentId = SLEEVE_TREE[spec.parent!].id;
            const shared = creases.filter(({ a, b }) => near(a, polygon, .4) && near(b, polygon, .4) && near(a, parent, .4) && near(b, parent, .4));
            if (shared.length) {
                const d = { x: shared[0].b.x - shared[0].a.x, y: shared[0].b.y - shared[0].a.y };
                const along = (p: Pt) => p.x * d.x + p.y * d.y;
                const ends = shared.flatMap((s) => [s.a, s.b]).sort((p, q) => along(p) - along(q));
                panel.hinge = { a: ends[0], b: ends[ends.length - 1] };
            } else {
                let best: [Pt, Pt] | null = null, bestD = Infinity;
                for (const p of polygon) for (const q of parent) {
                    const dd = distance(p, q);
                    if (dd < bestD) { bestD = dd; best = [p, q]; }
                }
                const b = bbox(polygon), pb = bbox(parent);
                const vertical = Math.abs((b.minX + b.maxX) / 2 - (pb.minX + pb.maxX) / 2) > Math.abs((b.minY + b.maxY) / 2 - (pb.minY + pb.maxY) / 2);
                const x = best ? best[0].x : b.minX, y = best ? best[0].y : b.minY;
                panel.hinge = vertical
                    ? { a: { x, y: Math.max(b.minY, pb.minY) }, b: { x, y: Math.min(b.maxY, pb.maxY) } }
                    : { a: { x: Math.max(b.minX, pb.minX), y }, b: { x: Math.min(b.maxX, pb.maxX), y } };
            }
        }
        panels.push(panel);
    }
    return panels;
}

export const SLEEVE_TREE_SIZE = Object.keys(SLEEVE_TREE).length;
