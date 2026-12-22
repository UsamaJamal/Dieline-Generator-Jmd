import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel, Pt } from '../../types/design';
import { buildFoldTree, type FoldNode, nodeFoldAngleDeg, panelFoldProgress } from '../three/foldTree';
import { layerFade } from '../three/layers';
import { bounds } from './geometry';
import { handleBoxPanels } from './styles/handle';
import { generateDieline, panelLetters } from './index';

/**
 * Reference: Pacdora "tuck end box, auto bottom (snap lock)", dieline 102010
 * (https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-boxes-auto-bottome-snap-lock-dieline-102010).
 * The product `snap-lock-bottom-box` must keep this geometry and this closing order; these numbers
 * were read off that dieline (120 × 60 × 160 mm) and are kept as ratios of the box's size.
 *
 *   bottom ("1-2-3"): every flap reaches W/2 + tab (tab ≈ 0.265 W) past the wall
 *     · back flap: full width, with a notch about W wide and tab deep at its tip
 *     · front flap: 45° shoulders up to W/2, then a centred tab about W wide, tab deep
 *     · side flaps: straight on one side, 45° on the other up to W/2, then a leaning tab
 *   top: the shared tuck end top (styles/tuck.ts): lid with relief slits, tuck, dust flaps
 *   closing: tube → back (notch) → side flaps over it → front flap, tab and all, over everything
 *            (its tab riding in on the back flap) → lock: the tab tucks in under the back flap's
 *            notch edge and lies flat inside it → top dust flaps → lid. Closed, the bottom is one flat face (no flap left tilted).
 *   (read off Pacdora's 3D open/close animation frame by frame; opening is the reverse)
 */
const params: BoxParams = {
    style: 'reverse-tuck',
    length: 100,
    width: 60,
    depth: 140,
    thickness: 0.4,
    unit: 'mm',
    construction: 'folding',
    options: { bottom: 'snap-lock' },
};
const result = generateDieline(params);
const { panels } = result;
const get = (id: string): Panel => {
    const p = panels.find((q) => q.id === id);
    expect(p, id).toBeDefined();
    return p!;
};
const W = params.width;
const tab = W * 0.265;

/** x extent of a polygon along the horizontal line at y (outermost crossings). */
function spanAt(poly: Pt[], y: number): number {
    const xs: number[] = [];
    poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
    });
    return xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
}
/** Straight segments of an SVG path made of M / L / Z commands. */
function pathSegments(d: string): { a: Pt; b: Pt }[] {
    const segs: { a: Pt; b: Pt }[] = [];
    for (const sub of d.split('M').filter((s) => s.trim())) {
        const nums = sub.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
        const pts: Pt[] = [];
        for (let i = 0; i + 1 < nums.length; i += 2) pts.push({ x: nums[i], y: nums[i + 1] });
        const closed = /Z/.test(sub);
        for (let i = 0; i + 1 < pts.length; i++) segs.push({ a: pts[i], b: pts[i + 1] });
        if (closed && pts.length > 2) segs.push({ a: pts[pts.length - 1], b: pts[0] });
    }
    return segs;
}
/** Number of separate pieces of board a horizontal line at y crosses. */
const piecesAt = (poly: Pt[], y: number) => {
    let n = 0;
    poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        if ((a.y - y) * (b.y - y) < 0) n++;
    });
    return n / 2;
};

describe('snap-lock bottom box matches Pacdora 102010', () => {
    const crease = get('bottom-back').hinge!.a.y;

    it('has the four 1-2-3 bottom flaps, all W/2 + tab deep', () => {
        // The front flap reaches W/2 + tab with its tab.
        const flaps: Record<string, Pt[][]> = {
            'bottom-side-1': [get('bottom-side-1').polygon],
            'bottom-side-2': [get('bottom-side-2').polygon],
            'bottom-back': [get('bottom-back').polygon],
            'bottom-front': [get('bottom-front').polygon, get('bottom-front-tab').polygon],
        };
        for (const [id, polys] of Object.entries(flaps)) {
            expect(bounds(polys).maxY - crease, id).toBeCloseTo(W / 2 + tab, 0);
        }
        for (const id of [...Object.keys(flaps), 'bottom-front-tab']) expect(get(id).holes?.length ?? 0, id).toBe(0);
    });

    it('back flap: full width, notched at the tip about W wide', () => {
        const back = get('bottom-back').polygon;
        const L = params.length;
        expect(spanAt(back, crease + W / 4)).toBeGreaterThan(L - 2);
        // In the notch the flap is two prongs, and the gap between them is about W wide.
        const y = crease + W / 2 + tab / 2;
        expect(piecesAt(back, y)).toBe(2);
        expect(spanAt(back, y)).toBeGreaterThan(L - 2);
    });

    it('front flap: 45° shoulders up to W/2, then a centred tab about W wide', () => {
        const front = get('bottom-front').polygon;
        const L = params.length;
        // 45°: the flap narrows by 2 mm for every mm out.
        const w1 = spanAt(front, crease + 5);
        const w2 = spanAt(front, crease + 15);
        expect(w1 - w2).toBeCloseTo(20, 0);
        expect(spanAt(front, crease + W / 2 - 1)).toBeCloseTo(L - W + 2, 0);
        const tabWidth = spanAt(get('bottom-front-tab').polygon, crease + W / 2 + tab / 2);
        expect(tabWidth).toBeGreaterThan(Math.min(W, L) * 0.6);
        expect(tabWidth).toBeLessThan(L * 0.7);
    });

    it('front tab: one piece of board with the flap, no crease, cut or safe line across the join', () => {
        const t = get('bottom-front-tab');
        expect(t.parentId).toBe('bottom-front');
        expect(t.hingeKind).toBe('bend');
        expect(t.bendSpan).toBeUndefined();
        expect(t.foldAngle).toBe(0);
        // To the customer it is part of the front flap: same colour, letter and selection.
        expect(t.faceOf).toBe('bottom-front');
        expect(panelLetters(panels).has('bottom-front-tab')).toBe(false);
        const y = t.hinge!.a.y;
        const [x0, x1] = [Math.min(t.hinge!.a.x, t.hinge!.b.x), Math.max(t.hinge!.a.x, t.hinge!.b.x)];
        // Any line drawn along the join (or the safe zone's inset either side of it) inside the tab's width.
        const across = (d: string, ys: number[]) =>
            pathSegments(d).filter(
                (s) => ys.some((yy) => Math.abs(s.a.y - yy) < 0.01 && Math.abs(s.b.y - yy) < 0.01) && Math.max(s.a.x, s.b.x) > x0 + 1 && Math.min(s.a.x, s.b.x) < x1 - 1,
            );
        expect(across(result.creasePaths.join(' '), [y])).toEqual([]);
        expect(across(result.cutPath, [y])).toEqual([]);
        expect(across(result.safePath, [y - 3, y, y + 3])).toEqual([]);
    });

    it('side flaps: one 45° edge up to W/2, then a tab', () => {
        for (const id of ['bottom-side-1', 'bottom-side-2']) {
            const side = get(id).polygon;
            const w1 = spanAt(side, crease + 5);
            const w2 = spanAt(side, crease + 15);
            expect(w1 - w2, id).toBeCloseTo(10, 0);
            expect(spanAt(side, crease + W / 2 + tab / 2), id).toBeGreaterThan(W * 0.4);
        }
    });

    it('closes in the Pacdora order', () => {
        // Each panel's fold window as the 3D view runs it (its own foldStage, or the shared tuck stages).
        const stages = new Map<string, [number, number]>();
        const walk = (n: FoldNode) => {
            stages.set(n.panel.id, n.stage);
            n.children.forEach(walk);
        };
        buildFoldTree(panels).forEach(walk);
        const start = (id: string) => stages.get(id)![0];
        const end = (id: string) => stages.get(id)![1];
        // The tube is fully formed before the bottom starts to close (the front wall stays put).
        const tube = Math.max(...['side-1', 'back', 'side-2', 'glue'].map(end));
        expect(tube).toBeLessThanOrEqual(start('bottom-back'));
        // Back (notch) first, then both side flaps together, then the front (tab).
        expect(end('bottom-back')).toBeLessThanOrEqual(end('bottom-side-1'));
        expect(start('bottom-back')).toBeLessThan(start('bottom-side-1'));
        expect(start('bottom-side-1')).toBe(start('bottom-side-2'));
        expect(start('bottom-side-1')).toBeLessThan(start('bottom-front'));
        expect(end('bottom-side-1')).toBeLessThanOrEqual(end('bottom-front'));
        // The lock follows right on the front flap shutting.
        expect(end('bottom-front-tab') - end('bottom-front')).toBeLessThan(0.1);
        expect(start('bottom-front')).toBeLessThan(start('top-dust-1'));
        expect(start('top-dust-1')).toBeLessThan(start('top-lid'));
    });

    it('stacks the closed bottom the Pacdora way: back innermost, side flaps on it, front flap outside, its tab locked under the back flap', () => {
        // Higher layer = further into the box.
        const layer = (id: string) => get(id).stackLayer!;
        expect(layer('bottom-back')).toBeGreaterThan(layer('bottom-side-1'));
        expect(layer('bottom-side-1')).toBe(layer('bottom-side-2'));
        expect(layer('bottom-side-1')).toBeGreaterThan(layer('bottom-front'));
        expect(layer('bottom-front-tab')).toBeGreaterThan(layer('bottom-back'));
    });

    it('locks properly: all four bottom flaps overshoot past 90° in sequence, then snap back flush together', () => {
        const nodes = new Map<string, FoldNode>();
        const walk = (n: FoldNode) => {
            nodes.set(n.panel.id, n);
            n.children.forEach(walk);
        };
        buildFoldTree(panels).forEach(walk);
        const back = nodes.get('bottom-back')!;
        const side = nodes.get('bottom-side-1')!;
        const front = nodes.get('bottom-front')!;
        const tab = nodes.get('bottom-front-tab')!;
        const tucked = (u: number) => layerFade(panelFoldProgress(tab, u), tab.panel.stackFade);

        // 25%: tube formed, bottom still open.
        expect(nodeFoldAngleDeg(back, 0.25)).toBeCloseTo(0, 1);
        // 37.5%: back flap folded inward to 120° while sides and front stay open.
        expect(nodeFoldAngleDeg(back, 0.375)).toBeCloseTo(120, 1);
        expect(nodeFoldAngleDeg(side, 0.375)).toBeCloseTo(0, 1);
        // 50%: side flaps folded inward to 120° over back while front stays open.
        expect(nodeFoldAngleDeg(side, 0.5)).toBeCloseTo(120, 1);
        expect(nodeFoldAngleDeg(front, 0.5)).toBeCloseTo(0, 1);
        // 62.5%: front flap reaches 120° as one flat piece with its tab (no separate tab flip or jump).
        expect(nodeFoldAngleDeg(front, 0.625)).toBeCloseTo(120, 1);
        expect(nodeFoldAngleDeg(tab, 0.625)).toBe(0);
        expect(tucked(0.625)).toBe(0);
        // 67%: all four snap back outward together (mid-lock around ~109°).
        for (const n of [back, side, front]) {
            const a = nodeFoldAngleDeg(n, 0.67);
            expect(a).toBeGreaterThan(100);
            expect(a).toBeLessThan(118);
        }
        // 75%–100%: all four settle flush at 90° with the tab tucked inside bottom-back.
        for (const n of [back, side, front]) expect(nodeFoldAngleDeg(n, 0.75)).toBeCloseTo(90, 1);
        expect(nodeFoldAngleDeg(tab, 1)).toBe(0);
        expect(tucked(1)).toBe(1);
    });

    it('closes flat: no bottom flap is left tilted, so the closed bottom is one flat face', () => {
        // Pacdora's closed bottom shows no flap edges or envelope lines: every flap lies in the
        // bottom's plane and only the board thickness (stackLayer) separates them.
        const nodes = new Map<string, FoldNode>();
        const walk = (n: FoldNode) => {
            nodes.set(n.panel.id, n);
            n.children.forEach(walk);
        };
        buildFoldTree(panels).forEach(walk);
        for (const id of ['bottom-back', 'bottom-side-1', 'bottom-side-2', 'bottom-front', 'bottom-front-tab']) {
            expect(get(id).foldBiasDeg ?? 0, id).toBe(0);
            expect(nodeFoldAngleDeg(nodes.get(id)!, 1), id).toBe(get(id).foldAngle);
        }
    });

    it('the handle and gable cartons with a snap-lock bottom close it the same way', () => {
        const ids = ['bottom-back', 'bottom-side-1', 'bottom-side-2', 'bottom-front', 'bottom-front-tab'];
        // Each box fits the bottom into its own slot of the slider (the tuck end carton after its
        // tube, the others into theirs), so the order and pace compare relative to that slot.
        const motion = (all: Panel[], id: string) => {
            const flaps = ids.map((i) => all.find((q) => q.id === i)!);
            const from = Math.min(...flaps.map((f) => f.foldStage![0]));
            const to = Math.max(...flaps.map((f) => f.foldStage![1]));
            const p = all.find((q) => q.id === id)!;
            const at = (v: number) => Math.round(((v - from) / (to - from)) * 1000) / 1000;
            return [[at(p.foldStage![0]), at(p.foldStage![1])], p.stackLayer, p.stackFade, p.foldCurve];
        };
        for (const style of ['carry-handle', 'gable'] as const) {
            const box = { ...params, style, length: 150, width: 90, depth: 120 };
            const other = style === 'gable' ? generateDieline(box).panels : handleBoxPanels(box, style);
            for (const id of ids) expect(motion(other, id), `${style} ${id}`).toEqual(motion(panels, id));
        }
    });

    // The two catalogue routes have dedicated constructions. Neither has
    // bottom-side-1 or bottom-front-tab, even with a stale bottom option.
    it('keeps the 121082 tray and 151120 front tab on their own closure stages', () => {
        const stages = (style: 'carry-handle' | 'flip-top') => {
            const sheet = generateDieline({ ...params, style, length: 150, width: 90, depth: 120 });
            expect(sheet.panels.some(p => p.id === 'bottom-front-tab')).toBe(false);
            return (id: string) => {
                const stage = sheet.panels.find(p => p.id === id)?.foldStage;
                expect(stage, style + ' ' + id).toBeDefined();
                expect(stage![0]).toBeLessThan(stage![1]);
                return stage!;
            };
        };
        const tray = stages('carry-handle');
        expect(tray('back-ear-left')[1]).toBeLessThanOrEqual(tray('back')[0]);
        expect(tray('back')[1]).toBeLessThanOrEqual(tray('handle-back')[0]);
        const flip = stages('flip-top');
        expect(flip('back')[1]).toBeCloseTo(flip('lid-front-tab')[0]);
        expect(flip('lid-front-tab')[1]).toBeCloseTo(flip('lid')[0]);
    });
});
