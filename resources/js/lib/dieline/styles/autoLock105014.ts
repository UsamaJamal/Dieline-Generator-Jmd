import type { BoxParams, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect } from '../geometry';
import { dims, hinge } from './parts';

// Pacdora 105014, Manufacture 120.6 × 60.6 × 161.6. All values in mm.
// The separate 0.40 mm exported sheet retains its original construction.
// Root depth is the length of FT2 below the front crease. Slot dimensions
// refer to HT1, which can extend above its shoulder on thicker boards.
const grades = [
    // t, drop, raise, side trim, bottom relief, FT2 depth, slot width, height, radius
    [.20, .30, .20, .5, .4899, 19.80, 24.20, .30, .1],
    [.26, .40, .26, .5, .4899, 19.74, 24.26, .40, .1],
    [.27, .40, .27, .5, .4899, 19.73, 24.27, .40, .1],
    [.32, .50, .32, .5, .4899, 19.68, 24.32, .50, .1],
    [.33, .50, .33, .5, .4899, 19.67, 24.33, .50, .1],
    [.35, .50, .35, .5, .4899, 19.65, 24.35, .50, .1],
    [.42, .65, .42, .5, .4899, 19.58, 24.42, .65, .2],
    [.46, .70, .46, .5, .45826, 19.54, 24.46, .70, .2],
    [.50, .75, .50, .5, .45826, 19.50, 24.50, .75, .2],
    [.55, .55, .55, .5, .45826, 19.30, 25, 1.6, .4],
    [1, 1, 1, 1, .4, 19, 25, 2.5, .6],
    [1.2, 1.2, 1.2, 1, .3, 19, 25, 2.9, .7],
    [1.5, 1.5, 1.5, 1, .86603, 18, 25, 3.5, .9],
    [3, 3, 2, 1, 1.73205, 16, 25.5, 6.5, 1.6],
].map(([t, drop, raise, trim, gap, tabRoot, slotWidth, slotHeight, radius]) =>
    ({ t, drop, raise, trim, gap, tabRoot, slotWidth, slotHeight, radius }));

export function isAutoLock105014(p: BoxParams) {
    if (!p.autoLock105014 || p.style !== 'reverse-tuck' || p.construction !== 'folding' || p.options?.bottom !== 'auto-lock'
        || p.flapSizes || Object.entries(p.options).some(([key, v]) => key !== 'bottom' && v)) return false;
    const { L, W, D } = dims(p);
    return Math.abs(L - 120.6) <= 1e-6 && Math.abs(W - 60.6) <= 1e-6 && Math.abs(D - 161.6) <= 1e-6;
}

export function autoLock105014(p: BoxParams) {
    if (!isAutoLock105014(p)) return;
    const { t } = dims(p);
    const grade = grades.find(g => Math.abs(t - g.t) < 1e-6);
    if (grade || !p.measuredPaperPreset || !/-custom$/.test(p.measuredEditorStock ?? '') || t < .2 || t > 3) return grade;
    // A custom board between two grades: its panels start from the thicker
    // one. autoLockProfile then gives every one of them its own outline.
    return { ...grades.find(g => g.t > t)!, t };
}

function curve(a: Pt, c: Pt, b: Pt, n = 12) {
    return Array.from({ length: n + 1 }, (_, i) => {
        const s = i / n, u = 1 - s;
        return pt(u * u * a.x + 2 * u * s * c.x + s * s * b.x, u * u * a.y + 2 * u * s * c.y + s * s * b.y);
    });
}

// Layout relative to the back left edge and the front top crease, like tuckEndPanels.
export function fitAutoLock105014(panels: Panel[], grade: typeof grades[number]) {
    const { raise, drop, t } = grade;
    const get = (id: string) => panels.find(p => p.id === id)!;
    const front = get('front'), lid = get('top-lid'), tuck = get('top-tuck');
    const mid = 60.3, L = 2 * mid, x = L + 60.6, left = x + mid - 12, right = left + 24;
    const depth = 161.6 - raise;
    const { tabRoot } = grade;
    front.polygon = [
        pt(x, 0), pt(left, 0), pt(left, tabRoot), pt(right, tabRoot), pt(right, 0), pt(x + L, 0),
        pt(x + L, depth), pt(x, depth),
    ];
    panels.push({
        id: 'front-lock-base', name: 'Front Lock Base', parentId: 'front',
        polygon: rect(left, 0, 24, tabRoot), hinge: hinge(pt(left, tabRoot), pt(right, tabRoot)),
        foldAngle: 0, side: 'outside',
    }, {
        id: 'front-lock-tab', name: 'Front Lock Tab', parentId: 'front-lock-base',
        polygon: [pt(left, 0), ...curve(pt(left, -15), pt(left, -20), pt(left + 5, -20)),
            ...curve(pt(right - 5, -20), pt(right, -20), pt(right, -15)), pt(right, 0)],
        hinge: hinge(pt(left, 0), pt(right, 0)), foldAngle: 90, foldStage: [.95, 1], side: 'outside',
    });

    const edge = -raise - 60.6, y = edge + drop;
    const mirror = (ps: Pt[]) => [...ps].reverse().map(p => pt(L - p.x, p.y));
    const shoulder = [...curve(pt(8 - t, edge), pt(8, edge), pt(8, edge + t)), pt(8, y)];
    lid.polygon = [pt(0, -raise), pt(0, edge), ...shoulder,
        ...arcPoints(pt(mid, y), 6, Math.PI, 0, 40), ...mirror(shoulder), pt(L, edge), pt(L, -raise)];
    delete lid.slits;
    const outer = [pt(t, edge), ...curve(pt(t, y - 7), pt(t, y - 15), pt(t + 8, y - 15), 24)];
    const { radius: r, slotWidth, slotHeight } = grade;
    const a = mid - slotWidth / 2, slotTop = y - slotHeight;
    const slot = [
        ...curve(pt(a + r, y), pt(a, y), pt(a, y - r), 6),
        ...curve(pt(a, slotTop + r), pt(a, slotTop), pt(a + r, slotTop), 6),
    ];
    tuck.polygon = [...outer, ...mirror(outer), ...mirror(shoulder).reverse(), ...mirror(slot).reverse(),
        ...slot.reverse(), ...shoulder.reverse()];
    // Two separated scores share a fold axis. Leave the middle open for the locking tab.
    tuck.hinge = hinge(pt(8, y), pt(a + r, y));
    tuck.creases = [hinge(pt(L - a - r, y), pt(L - 8, y))];
}
