import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { jointTrim } from '../boardKind';
import { resolveFlaps, type Flaps } from '../flaps';
import { arcPoints, cleanPolygon, pt, rect, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { autoLockSizes, isTuckBySize } from './isTuckBySize';
import { bottomPanels } from './options';
import { snapBackOpenPanels } from './snap-back-open';
import { squareBoxPanels } from './square-box';
import { autoLockGlueFlap, dims, hinge } from './parts';
import { guideTuckInsertion, withTiming } from './tuck';

/**
 * The snap lock box (Pacdora 102010) and the auto lock box (105014) in any size but the catalogue's own, whose drawing
 * was measured. Their flaps step with the box as those of 103010 and 10001001 do (flapSpecs.ts, pacdoraSteps.ts): the
 * sheets were compared at the sizes in reference/custom-size.json.
 */

/** A curve from `a` to `b` that turns at `c`, the way 105014 rounds its corners. */
function bend(a: Pt, c: Pt, b: Pt, n = 12): Pt[] {
    return Array.from({ length: n + 1 }, (_, i) => {
        const [s, u] = [i / n, 1 - i / n];
        return pt(u * u * a.x + 2 * u * s * c.x + s * s * b.x, u * u * a.y + 2 * u * s * c.y + s * s * b.y);
    });
}

/** `r` off each corner of a rectangle. */
function softRect(x0: number, y0: number, x1: number, y1: number, r: number): Pt[] {
    return [
        ...bend(pt(x0, y0 + r), pt(x0, y0), pt(x0 + r, y0)), ...bend(pt(x1 - r, y0), pt(x1, y0), pt(x1, y0 + r)),
        ...bend(pt(x1, y1 - r), pt(x1, y1), pt(x1 - r, y1)), ...bend(pt(x0 + r, y1), pt(x0, y1), pt(x0, y1 - r)),
    ];
}

function autoLockPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f: Flaps = resolveFlaps(params);
    const own = autoLockSizes(params);
    const front = L + W;
    const side2 = front + L;
    const o = Math.min(t, 2);
    const trim = jointTrim(t);
    // The top and the walls of a tuck end box; its bottom makes room for the auto lock.
    const panels = squareBoxPanels({ ...params, style: 'square-box', flapSizes: { ...params.flapSizes, dustOffset: undefined } }).filter((p) => !p.id.startsWith('bottom-'));
    const get = (id: string) => panels.find((p) => p.id === id)!;
    const foot = (id: string, x0: number, x1: number, top: number) => {
        const wall = get(id);
        wall.polygon = cleanPolygon([...wall.polygon].filter((q) => q.y < D / 2).sort((a, b) => a.x - b.x).concat([pt(x1, D), pt(x0, D)]));
        if (wall.hinge) wall.hinge = hinge(pt(wall.hinge.a.x, top), pt(wall.hinge.a.x, D));
    };
    foot('back', 0, L, 0);
    foot('side-1', L, front, o);
    foot('side-2', side2, side2 + W - trim, o);

    const left = front + (L - own.tab) / 2;
    const right = left + own.tab;
    const deep = o + own.root;
    get('front').polygon = [pt(front, o), pt(left, o), pt(left, deep), pt(right, deep), pt(right, o), pt(side2, o), pt(side2, D), pt(front, D)];
    const round = Math.min(10, L / 8, D / 8);
    get('front').holes = [softRect(front + L / 4, D / 2 - D / 4, front + (3 * L) / 4, D / 2 + D / 4, round)];
    get('front').slits = [hinge(pt(left, o), pt(left, deep)), hinge(pt(right, o), pt(right, deep))];
    const corner = Math.min(5, own.tab / 4);
    panels.push(
        { id: 'front-lock-base', name: 'Front Lock Base', parentId: 'front', polygon: rect(left, o, own.tab, own.root), hinge: hinge(pt(left, deep), pt(right, deep)), foldAngle: 0, side: 'outside' },
        {
            id: 'front-lock-tab', name: 'Front Lock Tab', parentId: 'front-lock-base',
            polygon: [pt(left, o), ...bend(pt(left, o - own.reach + corner), pt(left, o - own.reach), pt(left + corner, o - own.reach)), ...bend(pt(right - corner, o - own.reach), pt(right, o - own.reach), pt(right, o - own.reach + corner)), pt(right, o)],
            hinge: hinge(pt(left, o), pt(right, o)), foldAngle: 90, foldStage: [0.95, 1], side: 'outside',
        },
    );

    get('glue').polygon = autoLockGlueFlap(f.glue, D - o, f.glueAngle, { steps: 20 }).map((q) => pt(q.x, q.y + o));

    // The slot the tab goes into lies on the tuck's crease, with room for a thumb on the lid's side.
    const crease = -W + f.lockOffset;
    const [a, b, r, top] = [(L - own.slotWidth) / 2, (L + own.slotWidth) / 2, own.slotRadius, crease - own.slotHeight];
    const slot = [...bend(pt(a + r, crease), pt(a, crease), pt(a, crease - r), 6), ...bend(pt(a, top + r), pt(a, top), pt(a + r, top), 6), ...bend(pt(b - r, top), pt(b, top), pt(b, top + r), 6), ...bend(pt(b, crease - r), pt(b, crease), pt(b - r, crease), 6)];
    const thumb = arcPoints(pt(L / 2, crease), own.thumb, Math.PI, 0, 40);
    const along = (id: string, extra: Pt[]) => {
        const p = get(id);
        const line = signedArea(p.polygon) < 0 ? [...p.polygon].reverse() : p.polygon;
        // The crease's two ends follow each other in the outline: what stands between them goes there.
        const at = line.findIndex((q, i) => {
            const next = line[(i + 1) % line.length];
            return Math.abs(q.y - crease) < 0.002 && Math.abs(next.y - crease) < 0.002 && Math.abs(q.x - next.x) > L / 2;
        });
        const forward = line[at].x < L / 2;
        p.polygon = [...line.slice(0, at + 1), ...(forward ? extra : [...extra].reverse()), ...line.slice(at + 1)];
    };
    along('top-lid', thumb);
    along('top-tuck', slot);
    const tuck = get('top-tuck');
    // The creases run on along the slot's lip to the thumb cut.
    tuck.hinge = hinge(pt(f.lock, crease), pt(L / 2 - own.thumb, crease));
    tuck.creases = [hinge(pt(L / 2 + own.thumb, crease), pt(L - f.lock, crease))];

    const shape = { gap: f.autoGap, hook: f.autoHook, hookRadius: f.autoRadius, step: f.autoStep, lean: f.autoAngle, tabRadius: f.autoTabRadius, tabEdge: f.autoTabGap, sideLean: f.autoSideAngle, notch: f.autoRelief };
    const bottom = bottomPanels('auto-lock', { back: 0, side1: L, front, side2 }, L, W, D, t, 'front', W - trim, undefined, undefined, shape);
    return [...panels.map((p) => ({ ...p, foldStage: undefined })), ...bottom].map(withTiming('auto-lock', false));
}

export function generateTuckBySize(params: BoxParams): DielineResult | undefined {
    const kind = isTuckBySize(params);
    if (!kind) return;
    const f = resolveFlaps(params);
    const panels = kind === 102010 ? snapBackOpenPanels({ ...params, style: 'snap-back-open' }, 'back') : autoLockPanels(params);
    guideTuckInsertion(panels, dims(params).W);
    return buildDielineResult(panels, { bleed: f.bleed });
}
