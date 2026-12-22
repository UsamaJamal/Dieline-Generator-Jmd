import editor from '../reference/flip-covers-151070-editor.json';
import { svgPathToPolylines } from '../svgPath';
import nativeBleed from '../reference/bleed-151070-5mm.json';
import { flipTopBleed } from './flipTopBleed';
import { fitFlipCover151070 } from './flipCover151070';
import { flipCoverProfile, flipCoverRim } from '../flipCoverBoard';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import reference from '../reference/flip-cover-151070.json';
import { buildDielineResult } from '../result';
import { resolveFlaps } from '../flaps';
import { dims, hinge } from './parts';
import { offset, polygonsToPath } from '../geometry';

type ReferencePoint = { x: number; y: number };
type ReferenceEntity = {
    type: 'LINE' | 'ARC' | 'SPLINE';
    layer: 'cuts' | 'folds' | 'bleeds';
    vertices?: ReferencePoint[];
    center?: ReferencePoint;
    radius?: number;
    startAngle?: number;
    endAngle?: number;
    controlPoints?: ReferencePoint[];
};

/**
 * Local insertion model for the measured 151070. The lid stops one
 * caliper behind the inner wall, level with the ends of the dust flaps.
 * Left at a square angle to the lid, the tuck sweeps through that wall.
 * Guide its tip between the wall and the dust flaps as the lid seats.
 */
function guideFlipCoverTuck(panels: Panel[], lid: number, tuck: number, height: number, board: number) {
    const flap = (id: string) => panels.find(panel => panel.id === id)!;
    const reserve = board * .8; // use at most 80% of the available caliper gap
    if (Math.hypot(lid, tuck) - lid <= reserve) return;
    const [start, end] = flap('lid').foldStage!;
    const from = start + .7 * (end - start);
    const tip: number[] = [], wall: number[] = [];
    const deg = 180 / Math.PI;
    for (let i = 0; i <= 96; i++) {
        const progress = from + i / 96 * (1 - from);
        const u = (progress - start) / (end - start);
        const angle = Math.PI / 2 * (1 - u * u * (3 - 2 * u));
        const shortfall = lid * (1 - Math.cos(angle));
        // Half the remaining lid angle points from the moving hinge to
        // its seated position. Folding further would snag the dust flaps.
        const limit = Math.asin(Math.min(1, (shortfall + reserve) / tuck));
        tip.push(deg * Math.max(0, angle - Math.max(angle / 2, limit)));
        // Thin papers need a fraction of a millimetre more room. Give
        // the front wall that much travel and keep the rim horizontal.
        const shift = Math.max(0, tuck * Math.sin(angle / 2) - shortfall - reserve);
        wall.push(deg * Math.asin(shift / height));
    }
    flap('tuck').foldBiasCurve = { from, offsets: tip };
    if (wall.some(value => value > 0)) {
        flap('front').foldBiasCurve = { from, offsets: wall.map(value => -value) };
        flap('front-tuck').foldBiasCurve = { from, offsets: wall };
    }
}

/** Dieline and foldable panels for the flip-cover sheet, based on the supplied 151070 DXF. */
export function generateFlipCover(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const { tuck, cornerFlap: corner, slot: slotWidth, lockSpacing: slotPitch, bleed } = f;
    const safeL = Math.max(20, L), safeW = Math.max(20, W), safeD = Math.max(5, D);
    const xs = [30, 40, 50, 97.5, 99, 100.5, 102, 112, 161.5, 221.5, 281.5, 341.5, 391, 401, 402.5, 404, 405.5, 453, 463, 473];
    const mid = 70.5 + safeL / 2;
    const wall = Math.max(1, f.innerWall - t);
    const left = 70.5, right = left + safeL;
    const ys = [65, 118.5, 123.5, 175.5, 177, 180.5, 182, 192, 366.858, 381, 382.5, 384, 430, 433, 632, 648, 658];
    // What Pacdora moves with the board (the reference sheet is its 1.5 mm one): the front rim and the lock slots
    // are as deep as `flipCoverRim`, the lid is shorter than the base by the rim and a board, the front's inner wall
    // is 1.5 mm taller than the walls (2 mm over a 1.5 mm board), and the side walls' front corner flaps reach the foot of the sheet.
    const own = (key: string) => (params.flapSizes as Record<string, number | undefined> | undefined)?.[key] !== undefined;
    // Measured 151070 profiles, mm. Paper reliefs are in 0.05 mm steps,
    // while the inner fold inset uses 0.1 mm and the tongue taper 0.25 mm.
    const paper = t < .8;
    const step = (n: number) => Math.round(t * n + 1e-8) / n;
    const offsetX = paper && !own('foldOffset') ? step(20) : f.foldOffset;
    const rimInset = paper && !own('foldOffset') ? step(10) : f.foldOffset;
    const tabDepth = t <= .2 ? 1.5 : paper ? 2.25 : t < 1.5 ? 3 : t === 1.5 ? 3.75 : t >= 2.5 ? 2 + t * 1.5 : undefined;
    const tabTaper = Math.min(slotWidth / 3, Math.max(.25, step(4)));
    const rimBase = Math.min(5, safeD * 0.2);
    const rimWidth = rimBase * (flipCoverRim(t) / 5);
    const rimMore = rimWidth - rimBase;
    const innerMore = t > 1.5 ? 0.5 : 0;
    const lidGap = 6.5 + rimMore + (t - 1.5);
    const baseY = (own('cornerFlap') ? corner - f.mailerInnerSetback : corner - (own('mailerInnerSetback') ? f.mailerInnerSetback : 1.5) + rimMore + innerMore);
    const topY = baseY + safeW, backY = topY + safeD;
    const tuckBaseY = backY + safeW - lidGap, tipY = tuckBaseY + tuck;
    const shoulderRise = Math.min(safeW / 4, f.dust * Math.tan(f.dustAngle * Math.PI / 180) / Math.SQRT2);
    const slotDepth = f.mailerSlotWidth;
    const yp = [0, Math.max(0, baseY - safeD - rimWidth), Math.max(1, baseY - safeD), baseY,
        baseY + (paper && !own('mailerInnerSetback') ? offsetX : f.mailerInnerSetback), baseY + Math.max(slotDepth, f.mailerInnerSetback + 0.01), baseY + Math.max(lidGap, slotDepth + 0.02), baseY + Math.max(lidGap, slotDepth + 0.02) + f.wingRadius,
        topY - shoulderRise, topY, topY + f.dustRadius, topY + f.tuckGap, backY - (paper && !own('foldOffset') ? step(40) * 2 : 2 * f.foldOffset), backY,
        tuckBaseY, tipY - f.tuckRadius, tipY];
    const xp = [left-wall-f.dust, left-wall-f.wingRadius, left-wall, left-f.dustGap, left-f.dustRadius, left,
        left+offsetX, left+offsetX+f.tuckRadius,
        mid - slotPitch / 2 - slotWidth / 2, mid - slotPitch / 2 + slotWidth / 2,
        mid + slotPitch / 2 - slotWidth / 2, mid + slotPitch / 2 + slotWidth / 2,
        right-offsetX-f.tuckRadius, right-offsetX, right,
        right+f.dustRadius, right+f.dustGap, right+wall, right+wall+f.wingRadius, right+wall+f.dust];
    const interpolate = (v: number, from: number[], to: number[]) => {
        if (v <= from[0]) return to[0] + v - from[0];
        for (let i = 1; i < from.length; i++) {
            if (v <= from[i]) return to[i - 1] + ((v - from[i - 1]) / (from[i] - from[i - 1])) * (to[i] - to[i - 1]);
        }
        return to[to.length - 1] + v - from[from.length - 1];
    };
    const originX = left - wall - f.dust;
    const point = (p: ReferencePoint): Pt => {
        let x = interpolate(p.x, xs, xp);
        let y = interpolate(p.y, ys, yp);
        // The DXF's two 3.75 mm locking tongues have independent height
        // and taper. They must meet the actual slot edges, even on thin stock.
        if (p.y <= 118.5 && p.x >= 102 && p.x <= 401) {
            if (p.x === 102) x = left + rimInset;
            if (p.x === 401) x = right - rimInset;
            if (p.y === 68.75 && tabDepth !== undefined) y = Math.min(yp[1], tabDepth);
            if (p.y === 65) {
                if (p.x === 163 || p.x === 283) x = xp[p.x === 163 ? 8 : 10] + tabTaper;
                if (p.x === 220 || p.x === 340) x = xp[p.x === 220 ? 9 : 11] - tabTaper;
            }
        }
        return { x: x - originX, y: tipY - y };
    };
    const poly = (...coords: [number, number][]) => coords.map(([x, y]) => point({ x, y }));
    const p = (x: number, y: number) => point({ x, y });
    const profile = flipCoverProfile(params);
    const referenceE = params.flapSizes?.standard && Math.abs(t - 1.5) < 1e-6
        && Math.abs(L - 302) + Math.abs(W - 205.5) + Math.abs(D - 52) < 1e-6
        && !Object.entries(params.flapSizes).some(([k,v]) => k !== 'standard' && k !== 'bleed' && v !== undefined);
    // Manufacture 302 × 205.5 × 52, E 1.5 mm. The visible editor slider
    // separates seven movements and splits the fourth at the halfway point.
    // Other grades of this fresh preset use the same assembly sequence.
    const sequenced = params.flipCoverSequence151070 && !!(profile || referenceE);
    const stage = (id: string): [number, number] => {
        if (sequenced) {
            if (['front-left', 'front-right', 'back-left', 'back-right'].includes(id)) return [0, 1/7];
            if (id === 'left' || id === 'right') return [1/7, 2/7];
            if (id === 'front' || id === 'back') return [2/7, 3/7];
            if (id === 'front-tuck') return [3/7, .5];
            if (id === 'front-inner') return [.5, 4/7];
            if (id === 'left-dust' || id === 'right-dust') return [4/7, 5/7];
            if (id === 'tuck') return [5/7, 6/7];
            return [6/7, 1];
        }
        // Follow the proven roll-end mailer / flip-top assembly order: lock the
        // corner returns while the front and back walls are still accessible,
        // raise the side walls after them, then finish the nested front wall.
        // The lid stays upright while the tray forms and closes over it last.
        if (id === 'back') return [0.10, 0.36];
        // A short return can leave no inner panel below the rim. Keep that
        // rim flat until the wings have turned through 90° (.38–.53).
        // The front still reaches its original pose at the halfway mark.
        if (yp[1] === 0 && (id === 'front' || id === 'front-tuck')) return [.455, .5];
        if (id === 'front') return [0.26, 0.5];
        if (id === 'back-left' || id === 'back-right') return [0.05, 0.20];
        // Rotate the long returns about upright side-wall hinges.
        if (id === 'front-left' || id === 'front-right') return [0.38, 0.53];
        if (id === 'left' || id === 'right') return [0.20, 0.38];
        if (id === 'left-dust' || id === 'right-dust') return [0.12, 0.30];
        if (id === 'front-tuck') return [0.13, 0.26];
        if (id === 'front-inner') return [0, 0.13];
        if (id === 'lid') return [0.58, 0.75];
        return [0.65, 1];
    };
    const panel = (id: string, name: string, polygon: Pt[], parentId?: string, h?: [Pt, Pt], angle = 90): Panel => ({
        id, name, polygon, side: 'outside', foldAngle: parentId ? angle : 0,
        ...(parentId && h ? { parentId, hinge: hinge(h[0], h[1]), foldStage: stage(id) } : {}),
    });
    const panels: Panel[] = [
        { ...panel('base', 'Base', poly([100.5,381],[402.5,381],[402.5,175.5],[100.5,175.5])),
          holes: [poly([161.5,175.5],[221.5,175.5],[221.5,180.5],[161.5,180.5]), poly([281.5,175.5],[341.5,175.5],[341.5,180.5],[281.5,180.5])] },
        panel('back', 'Back wall', poly([100.5,381],[402.5,381],[401,433],[102,433]), 'base', [p(100.5,381),p(402.5,381)]),
        panel('lid', 'Lid', poly([102,433],[401,433],[402.5,632],[100.5,632]), 'back', [p(102,433),p(401,433)]),
        { ...panel('tuck', 'Tuck flap', poly([100.5,632],[402.5,632],[401,648],[391,658],[112,658],[102,648]), 'lid', [p(100.5,632),p(402.5,632)]), foldFollow: sequenced ? undefined : 'tuck' },
        panel('front', 'Front wall', poly([100.5,175.5],[402.5,175.5],[402.5,123.5],[100.5,123.5]), 'base', [p(100.5,175.5),p(402.5,175.5)]),
        panel('front-tuck', 'Front rim', poly([100.5,123.5],[402.5,123.5],[401,118.5],[102,118.5]), 'front', [p(100.5,123.5),p(402.5,123.5)]),
        panel('front-inner', 'Front inner wall', poly([102,118.5],[401,118.5],[401,68.75],[102,68.75]), 'front-tuck', [p(102,118.5),p(401,118.5)]),
        panel('left', 'Left wall', poly([100.5,381],[50,381],[50,182],[100.5,175.5]), 'base', [p(100.5,381),p(100.5,175.5)]),
        panel('right', 'Right wall', poly([402.5,381],[453,381],[453,182],[402.5,175.5]), 'base', [p(402.5,175.5),p(402.5,381)]),
        panel('left-dust', 'Left side flap', poly([50,381],[30,366.858],[30,192],[40,182],[50,182]), 'left', [p(50,381),p(50,182)], 180),
        panel('right-dust', 'Right side flap', poly([453,381],[473,366.858],[473,192],[463,182],[453,182]), 'right', [p(453,182),p(453,381)], 180),
        panel('back-left', 'Back corner flap left', poly([102,430],[50,430],[50,384],[100.5,384]), 'back', [p(102,430),p(102,382.5)]),
        panel('back-right', 'Back corner flap right', poly([401,430],[453,430],[453,384],[402.5,384]), 'back', [p(401,382.5),p(401,430)]),
        // These long side returns fold back onto the inside of their side walls.
        // A 90° turn laid them across the tray floor and made the open box look splayed.
        panel('front-left', 'Front corner flap left', poly([99,177],[50,177],[50,65],[99,65]), 'left', [p(50,177),p(99,177)], 180),
        panel('front-right', 'Front corner flap right', poly([404,177],[453,177],[453,65],[404,65]), 'right', [p(404,177),p(453,177)], 180),
    ];
    // 151070 FL1/FR1 rest under the lid. FLB/FRB sit between the two front walls.
    if (profile || referenceE) {
        for (const panel of panels) {
            if (['left-dust', 'right-dust', 'front-left', 'front-right'].includes(panel.id)) panel.foldAngle = 90;
        }
    }
    if (sequenced) guideFlipCoverTuck(panels, safeW - lidGap, tuck, safeD, t);
    if (profile) {
        const result = fitFlipCover151070(panels, profile, tipY, tabTaper, bleed);
        // The editor rounds the print margin with pairs of quadratic curves.
        // A circular offset differs by 0.047 mm even with identical cut arcs.
        const key = params.measuredEditorStock;
        const row = key && Object.hasOwn(editor, key) ? editor[key as keyof typeof editor] : undefined;
        if (row && row.bleedMm === bleed && Math.abs(row.t - t) < 1e-7) {
            const margin = svgPathToPolylines(row.bleed, { precise: true });
            result.bleedPath = polygonsToPath(margin.map(c => c.pts.map(p => ({ x: p.x - bleed, y: p.y - bleed }))));
        }
        return result;
    }
    const base = buildDielineResult(panels, { bleed, foldPlane: 'center' });
    const pointsFor = (entity: ReferenceEntity): Pt[] => {
        // The small reliefs share DXF coordinates with the lid offset, but
        // their radii are independent. Transform them as circles instead of
        // stretching them through the piecewise lid and end-gap mapping.
        if (entity.layer === 'cuts' && entity.type === 'ARC' && entity.center &&
            Math.abs(entity.center.y - 382.5) < 0.01 && entity.radius === 1.5 &&
            entity.startAngle !== undefined && entity.endAngle !== undefined) {
            const isLeft = entity.center.x < 200;
            const start = entity.startAngle;
            let sweep = entity.endAngle - start;
            while (sweep < 0) sweep += 2 * Math.PI;
            const centerX = (isLeft ? left : right) - originX;
            const centerY = tipY - topY - f.dustRadius;
            const arc = Array.from({ length: 25 }, (_, i) => {
                const angle = start + sweep * i / 24;
                return { x: centerX + f.dustRadius * Math.cos(angle), y: centerY - f.dustRadius * Math.sin(angle) };
            });
            // Bridge the remaining straight part when the end gap exceeds
            // the diameter; retain the original adjoining cut endpoint.
            const refEnd = entity.center.y + 1.5 * Math.sin(start + sweep);
            const refStart = entity.center.y + 1.5 * Math.sin(start);
            if (Math.abs(refStart - 384) < 0.01) arc.unshift(point({ x: entity.center.x, y: 384 }));
            if (Math.abs(refEnd - 384) < 0.01) arc.push(point({ x: entity.center.x, y: 384 }));
            return arc;
        }
        let points: ReferencePoint[] = [];
        if (entity.type === 'LINE') points = entity.vertices ?? [];
        if (entity.type === 'ARC' && entity.center && entity.radius !== undefined && entity.startAngle !== undefined && entity.endAngle !== undefined) {
            let sweep = entity.endAngle - entity.startAngle;
            while (sweep < 0) sweep += 2 * Math.PI;
            const center = entity.center, radius = entity.radius, start = entity.startAngle;
            points = Array.from({ length: 25 }, (_, i) => ({ x: center.x + radius * Math.cos(start + sweep * i / 24), y: center.y + radius * Math.sin(start + sweep * i / 24) }));
        }
        if (entity.type === 'SPLINE' && entity.controlPoints?.length === 3) {
            const [a,b,c] = entity.controlPoints;
            points = Array.from({ length: 17 }, (_, i) => { const t = i / 16, u = 1 - t; return { x: u*u*a.x + 2*u*t*b.x + t*t*c.x, y: u*u*a.y + 2*u*t*b.y + t*t*c.y }; });
        }
        return points.map(point);
    };
    const path = (entity: ReferenceEntity): string => pointsFor(entity).map((v,i) => `${i ? 'L' : 'M'} ${v.x.toFixed(4)} ${v.y.toFixed(4)}`).join(' ');
    const entities = reference.entities as unknown as ReferenceEntity[];
    // Connect the DXF cut segments to recover the outside boundary. Internal
    // lock slots form smaller loops and are excluded from the sheet outline.
    const segments = entities.filter((e) => e.layer === 'cuts').map(pointsFor).filter((v) => v.length > 1);
    const close = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 0.02;
    const loops: Pt[][] = [];
    while (segments.length) {
        const loop = segments.shift()!;
        while (!close(loop[0], loop[loop.length - 1])) {
            const end = loop[loop.length - 1];
            const i = segments.findIndex((s) => close(s[0], end) || close(s[s.length - 1], end));
            if (i < 0) break;
            const next = segments.splice(i, 1)[0];
            if (!close(next[0], end)) next.reverse();
            loop.push(...next.slice(1));
        }
        if (loop.length > 3 && close(loop[0], loop[loop.length - 1])) loops.push(loop.slice(0, -1));
    }
    const area = (poly: Pt[]) => Math.abs(poly.reduce((sum, q, i) => { const n = poly[(i + 1) % poly.length]; return sum + q.x * n.y - n.x * q.y; }, 0));
    loops.sort((a, b) => area(b) - area(a));
    const outline = loops[0] && area(loops[0]) > safeL * safeW ? loops[0] : undefined;
    // The DXF repeats both slot loops. Cut each edge once on new sheets.
    const cuts = entities.filter((e) => e.layer === 'cuts').map(path);
    const measuredBleed = referenceE && bleed === 5;
    return { ...base,
        ...(referenceE ? { dxfBleed: bleed > 0 } : {}),
        cutPath: (params.flapSizes?.standard ? [...new Set(cuts)] : cuts).join(' '),
        creasePaths: entities.filter((e) => e.layer === 'folds').map(path),
        ...(measuredBleed ? { bleedPath: flipTopBleed(nativeBleed) }
            : !bleed ? { bleedPath: '' } : outline ? { bleedPath: polygonsToPath(offset([outline], bleed)) } : {}),
    };
}
