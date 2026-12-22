import type { BoxParams, Panel, Pt } from '@/types/design';
import { arcPoints, bounds, offset, polygonsToPath, pt, segmentToPath } from '../geometry';
import { SAFE_MM } from '../result';
import type { flipCoverProfile } from '../flipCoverBoard';
import { hinge } from './parts';

// Build each half of the outer cut from the same points that form the foldable
// panels. The two small reliefs meet a straight tangent on paper and N/F.
export function fitFlipCover151070(panels: Panel[], profile: NonNullable<ReturnType<typeof flipCoverProfile>>,
    height: number, slotTaper: number, bleed: number) {
    const { radius: r, gap, reach, lidInset, rimInset, wingTrim } = profile;
    const panel = (name: string) => panels.find(p => p.id === name)!;
    const base = panel('base');
    const [{ x, y: back }, { x: right }, { y: front }] = base.polygon;
    const width = x + right;
    const mirror = (q: Pt) => pt(width - q.x, q.y);
    const reflect = (points: Pt[]) => points.map(mirror).reverse();
    const lid = back - 52, edge = x + lidInset, rim = x + rimInset;
    const rimY = panel('front-inner').hinge!.a.y;
    const tongueY = panel('front-inner').polygon[2].y;
    const rimDepth = rimY - (front + 52);
    const dustY = front - lidInset - rimDepth;
    const wingY = front - lidInset;
    const wingTop = panel('back-left').hinge!.a.y;
    const baseStop = edge - r;
    const sideStop = wingY + r;
    const endY = height - wingTrim;
    const half = Math.PI / 2;
    const tangent = Math.PI / 4 + Math.asin(Math.min(1, r / (Math.SQRT2 * (gap - r))));
    const backArc = (a: number, b: number) => arcPoints(pt(baseStop, back - r), r, a, b, 24);
    const frontArc = (a: number, b: number) => arcPoints(pt(x - r, sideStop), r, a, b, 24);
    const rear = backArc(half, 0), rearReturn = backArc(0, -tangent);
    const fore = frontArc(0, -half), foreReturn = frontArc(-half, -half - tangent);
    const rearEdge = [pt(edge - reach, back - gap), pt(edge - 52, back - gap), pt(edge - 52, wingTop), pt(edge, wingTop)];
    const foreEdge = [pt(x - gap, wingY + reach), pt(x - gap, endY), pt(20, endY)];
    const lidEdge = [pt(edge, lid), pt(x, lid - lidInset), pt(x, 26), pt(edge, 26 - lidInset),
        ...arcPoints(pt(edge + 10, 10), 10, Math.PI, 3 * half, 48)];
    const dust = [pt(20, dustY), ...arcPoints(pt(10, dustY - 10), 10, half, Math.PI, 48),
        pt(0, back + 10 * Math.SQRT2), pt(20, back)];
    const upper = [...dust, ...rear, ...rearReturn.slice(1), ...rearEdge, ...lidEdge];
    const slotX = base.holes![0][0].x;
    const lower = [pt(20, endY), pt(x - gap, endY), pt(x - gap, wingY + reach),
        ...foreReturn.slice(1).reverse(), ...fore.slice().reverse(), pt(x, front + 52),
        pt(rim, rimY), pt(rim, tongueY), pt(slotX, tongueY), pt(slotX + slotTaper, height),
        pt(slotX + 60 - slotTaper, height), pt(slotX + 60, tongueY)];
    const outline = [...upper, ...reflect(upper), ...reflect(lower).reverse(), ...lower.slice().reverse()];
    const set = (id: string, points: Pt[], a?: Pt, b?: Pt) => {
        const p = panel(id);
        p.polygon = points;
        if (a && b) p.hinge = hinge(a,b);
    };
    const pair = (id: string, opposite: string, points: Pt[], a: Pt, b: Pt) => {
        set(id, points, a, b);
        set(opposite, reflect(points), mirror(b), mirror(a));
    };
    set('back', [...rear.slice().reverse(), ...reflect(rear).reverse(), pt(width - edge, lid), pt(edge, lid)],
        rear[0], mirror(rear[0]));
    set('lid', [lidEdge[0], mirror(lidEdge[0]), mirror(lidEdge[1]), mirror(lidEdge[2]), lidEdge[2], lidEdge[1]]);
    set('tuck', [...lidEdge.slice(2), ...reflect(lidEdge.slice(2))]);
    const rimLeft = pt(rim, rimY);
    set('front-tuck', [pt(x, front + 52), pt(right, front + 52), mirror(rimLeft), rimLeft]);
    set('front-inner', [rimLeft, mirror(rimLeft), pt(width-rim,tongueY), pt(rim,tongueY)], rimLeft, mirror(rimLeft));
    pair('left','right',[pt(20,back),pt(x,back),...fore,pt(20,wingY)],pt(x,back),fore[0]);
    pair('left-dust','right-dust',dust,pt(20,back),pt(20,dustY));
    pair('back-left','back-right',[...rearReturn,...rearEdge],pt(edge,wingTop),rearReturn[0]);
    pair('front-left','front-right',[pt(20,wingY),...foreReturn,...foreEdge],pt(20,wingY),foreReturn[0]);
    // These panels already share a zero origin with the measured outline.
    // Avoid computing intersections of sampled arcs just to discard them.
    const safePath = polygonsToPath(offset(panels.map(p => p.polygon), -SAFE_MM));
    const creases = ['lid','tuck','back','front','front-tuck','front-inner','left','right','left-dust','right-dust',
        'back-left','back-right','front-left','front-right'].flatMap(id => {
        if (id !== 'front') return [panel(id).hinge!];
        return [[right,width-slotX],[width-slotX-60,slotX+60],[slotX,x]].map(([a,b])=>hinge(pt(a,front),pt(b,front)));
    });
    // On the heavier stocks the lock tongues extend beyond both side returns.
    const sheet = bounds([outline]);
    return { panels, safePath, bleed, dxfBleed: bleed > 0, foldPlane: 'center' as const, overallSize: { width: sheet.width, height: sheet.height }, cutPath: polygonsToPath([outline, ...base.holes!]),
        creasePaths: creases.map(segmentToPath), bleedPath: bleed > 0 ? polygonsToPath(offset([outline],bleed)) : '' };
}
