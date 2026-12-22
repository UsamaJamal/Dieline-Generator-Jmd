import { measuredWindowAmpoule } from './measured-window-ampoule';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { rect } from '../geometry';
import { buildDielineResult } from '../result';
import { autoLockDustFlap, cornerRelief, dims, fillet, hinge, pacdoraTuckFlap, roundedTuckFlap, tuckShoulderSlits, UP } from './parts';
import reference from '../reference/buttonhole-ampoule.json';
import { resolveFlaps } from '../flaps';
import { svgPathToPolylines } from '../svgPath';
import { Clipper, EndType, JoinType, Path64, Paths64 } from 'clipper2-js';

/** Buttonhole ampoule carton. Dimensions describe the four body panels between creases. */
export function generateAmpoule(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const l = Math.max(10, L), w = Math.max(10, W), h = Math.max(10, D);
    const x = [0, l, l + w, 2 * l + w, 2 * l + 2 * w];
    const f = resolveFlaps(params);
    const tuckKeys = ['tuckAngle','tuckGap','lockOffset','lockNotch','lockRadius'] as const;
    const customTuck = tuckKeys.some((key) => params.flapSizes?.[key] !== undefined);
    const glue = f.glue, glueDrop = Math.min(h * 0.35, glue * Math.tan(f.glueAngle * Math.PI / 180));
    const lidDepth = w * 39.25 / 40, top = lidDepth + f.tuck, bottom = w * 32 / 40;
    const pt = (x: number, y: number): Pt => ({ x, y });
    const body = (id: string, i: number, parentId?: string, edge?: number): Panel => ({
        id, name: id, polygon: rect(x[i], 0, x[i + 1] - x[i], h), side: 'outside', foldAngle: parentId ? 90 : 0,
        ...(parentId !== undefined && edge !== undefined ? { parentId, hinge: hinge(pt(x[edge], 0), pt(x[edge], h)) } : {}),
    });
    const flap = (id: string, parentId: string, points: Pt[], a: Pt, b: Pt, foldStage: [number, number]): Panel => ({ id, name: id, polygon: points, side: 'outside', parentId, hinge: hinge(a, b), foldAngle: 90, foldStage });
    const dust = (i: number): Pt[] => {
        return autoLockDustFlap(pt(x[i], f.dustOffset), pt(x[i + 1], f.dustOffset), UP, f.dust, i === 1, i === 1, {
            radius: f.dustRadius, angle: f.dustAngle, gap: f.dustGap, foot: f.dustFoot,
            shoulder: pt(f.dustShoulderWidth, f.dustShoulderHeight), lidFoot: pt(f.dustLidGap, f.dustLidFoot),
            lidTop: f.dustLidTop, standOff: cornerRelief(f.dustRelief, f.dustOffset).standOff,
        });
    };
    const bottomSide = (i: number): Pt[] => {
        const a = x[i], b = x[i + 1], width = b-a;
        const flat = h + w * 21 / 40;
        const shape = [pt(a,h), pt(a + f.autoRelief,h), pt(a + width*.5,flat-f.autoStep), pt(a+width*.5,flat-f.autoStep/2), pt(a+width*.58,flat), pt(b,flat), pt(b,h)];
        return fillet(shape, 4, f.autoTabRadius);
    };
    const notchW = f.thumbWidth, notchD = f.thumbDepth, c = x[2] + f.notchWidth;
    const bottomCenter = (x[2] + x[3]) / 2, bottomLockWidth = Math.min(l * .32, 16);
    const lockTaper = Math.min(bottomLockWidth * .35, bottom * .6 * Math.tan(f.autoAngle * Math.PI / 180));
    const notch: Pt[] = Array.from({length: 13}, (_, i) => { const a = Math.PI + Math.PI*i/12; return pt(c + notchW/2*Math.cos(a), notchD*Math.sin(a)*-1); });
    const bottomLeft = [pt(x[0],h),pt(x[0],h+bottom),pt(x[0]+l*.3,h+bottom),pt(x[0]+l*.34,h+bottom-Math.min(3,f.tab/3)),pt(x[0]+l*.34,h+bottom-f.tab),pt(x[0]+l*.66,h+bottom-f.tab),pt(x[0]+l*.66,h+bottom-Math.min(3,f.tab/3)),pt(x[0]+l*.7,h+bottom),pt(x[1],h+bottom),pt(x[1],h)];
    const roundedBottomLeft = fillet(fillet(bottomLeft, 7, f.autoRadius), 2, f.autoRadius);
    const panels: Panel[] = [
        body('front', 0, 'side-1', 1), body('side-1', 1, 'back', 2),
        { ...body('back', 2), polygon: [pt(x[2], 0), ...notch, pt(x[3], 0), pt(x[3], h), pt(x[2], h)] },
        body('side-2', 3, 'back', 3),
        flap('glue', 'front', [pt(0,0),pt(-glue,glueDrop),pt(-glue,h-glueDrop),pt(0,h)], pt(0,h),pt(0,0),[.23,.32]),
        flap('top-lid', 'front', rect(x[0],-lidDepth,l,lidDepth), pt(x[0],0),pt(x[1],0),[.78,.94]),
        flap('top-tuck', 'top-lid', customTuck
            ? pacdoraTuckFlap(pt(x[0],-lidDepth),pt(x[1],-lidDepth),UP,f.tuck,f.tuckRadius,f.tuckGap,f.lock,f.lockOffset,f.tuckAngle,f.lockRadius)
            : roundedTuckFlap(pt(x[0],-lidDepth),pt(x[1],-lidDepth),UP,f.tuck,f.tuckRadius), pt(x[0],-lidDepth),pt(x[1],-lidDepth),[.9,1]),
        flap('top-dust-left','side-1',dust(1),pt(x[1],f.dustOffset),pt(x[2],f.dustOffset),[.61,.76]),
        flap('top-dust-right','side-2',dust(3),pt(x[3],f.dustOffset),pt(x[4],f.dustOffset),[.61,.76]),
        flap('bottom-left','front',roundedBottomLeft,pt(x[0],h),pt(x[1],h),[.46,.6]),
        flap('bottom-side-left','side-1',bottomSide(1),pt(x[1],h),pt(x[2],h),[.38,.5]),
        flap('bottom-lock','back',[pt(x[2],h),pt(bottomCenter-bottomLockWidth/2+lockTaper,h+bottom*.6),pt(bottomCenter-bottomLockWidth/2+lockTaper,h+bottom*.9),pt(bottomCenter-bottomLockWidth*.35+lockTaper,h+bottom),pt(bottomCenter+bottomLockWidth*.35-lockTaper,h+bottom),pt(bottomCenter+bottomLockWidth/2-lockTaper,h+bottom*.9),pt(bottomCenter+bottomLockWidth/2-lockTaper,h+bottom*.6),pt(x[3],h)],pt(x[2],h),pt(x[3],h),[.5,.62]),
        flap('bottom-side-right','side-2',bottomSide(3),pt(x[3],h),pt(x[4],h),[.38,.5]),
    ];
    const measured = measuredWindowAmpoule(params, panels);
    if (measured) return measured;
    const slotCount = Math.max(0, Math.min(2, Math.round(f.ampouleSlots)));
    const slotWidth = Math.min(3, l / 8), slotHeight = Math.min(1.5, bottom / 10);
    const extraSlots = Array.from({ length: slotCount }, (_, i) => rect(l * (slotCount === 1 ? .5 : .4 + .2*i) - slotWidth/2, h + bottom * .35, slotWidth, slotHeight));
    if (extraSlots.length) panels.find((q) => q.id === 'bottom-left')!.holes = extraSlots;
    const result = buildDielineResult(panels, { bleed: f.bleed });
    // A wide, shallow carton needs a rounded turn into the space left
    // by the short lid. Reserve one board at the back for the tongue.
    const radius = w - lidDepth - t;
    if (!params.flapSizes && h < w && radius > 0 && radius * Math.PI / 2 < f.tuck) {
        const tongue = result.panels.find(q => q.id === 'top-tuck')!;
        tongue.foldFollow = 'tuck';
        tongue.hingeKind = 'bend';
        tongue.bendSpan = [0, radius * Math.PI / 2];
        tongue.tuckInsertionClearance = t;
        tongue.tuckInsertionRelease = .01;
    }
    // Apply the reference cuts and creases in the same coordinate system as
    // the foldable panels. The four body widths and height follow user input.
    const sourceX = [43, 88, 128, 173, 212.5];
    const dustKeys = ['dust','dustRadius','dustAngle','dustGap','dustFoot','dustShoulderWidth','dustShoulderHeight','dustLidGap','dustLidTop','dustLidFoot','dustRelief','dustOffset'] as const;
    const customDust = dustKeys.some((key) => params.flapSizes?.[key] !== undefined);
    const targetX = [glue, glue+l, glue+l+w, glue+2*l+w, glue+2*l+2*w];
    const mapX = (v: number, layer: string) => {
        if (v <= sourceX[0]) return targetX[0] + (v - sourceX[0]) * (layer === 'cuts' ? glue / 13 : 1);
        for (let i=1; i<sourceX.length; i++) if (v <= sourceX[i]) return targetX[i-1] + (v-sourceX[i-1])*(targetX[i]-targetX[i-1])/(sourceX[i]-sourceX[i-1]);
        return targetX[4] + v - sourceX[4];
    };
    const mapY = (v: number) => v >= 199.25 ? f.tuckRadius - (v-199.25)*f.tuckRadius/6 : v >= 194.25 ? f.tuck - (v-194.25)*(f.tuck-f.tuckRadius)/5 : v >= 155 ? top - (v-155)*lidDepth/39.25 : v >= 95 ? top + (155-v)*h/60 : top+h+(95-v)*bottom/32;
    type Entity = { type: string; layer: string; vertices?: Pt[]; center?: Pt; radius?: number; startAngle?: number; endAngle?: number; controlPoints?: Pt[] };
    const path = (entity: Entity) => {
        let points: Pt[] = entity.vertices ?? [];
        if (entity.type === 'ARC' && entity.center && entity.radius !== undefined && entity.startAngle !== undefined && entity.endAngle !== undefined) {
            let sweep = entity.endAngle - entity.startAngle;
            while (sweep < 0) sweep += Math.PI * 2;
            const center = entity.center, radius = entity.radius, start = entity.startAngle;
            points = Array.from({ length: 25 }, (_, i) => ({ x: center.x + radius * Math.cos(start+sweep*i/24), y: center.y + radius * Math.sin(start+sweep*i/24) }));
        } else if (entity.type === 'SPLINE' && entity.controlPoints?.length === 3) {
            const [a,b,c] = entity.controlPoints;
            points = Array.from({ length: 17 }, (_, i) => { const t=i/16, u=1-t; return { x:u*u*a.x+2*u*t*b.x+t*t*c.x, y:u*u*a.y+2*u*t*b.y+t*t*c.y }; });
        }
        return points.map((p,i) => {
            let y = entity.layer === 'cuts' && p.x === 30
                ? (p.y < 125 ? top + h - glueDrop : top + glueDrop)
                : mapY(p.y);
            let px = mapX(p.x, entity.layer);
            if (customDust && entity.layer === 'cuts' && Math.abs(p.y - 154.5) < 0.0001) {
                if (Math.abs(p.x - 127.7) < 0.0001) { px = glue + x[2] - f.dustGap; y = top + f.dustOffset; }
                if (Math.abs(p.x - 173.3) < 0.0001) { px = glue + x[3] + f.dustGap; y = top + f.dustOffset; }
                if (Math.abs(p.x - 212.5) < 0.0001) { px = glue + x[4]; y = top + f.dustOffset; }
            }
            if (entity.layer === 'cuts' && p.y >= 194.25 && p.x >= 43.5 && p.x <= 87.5) {
                const left = mapX(43.5, 'cuts'), right = mapX(87.5, 'cuts');
                if (p.x <= 49.5) px = left + (p.x - 43.5) * f.tuckRadius / 6;
                else if (p.x >= 81.5) px = right - (87.5 - p.x) * f.tuckRadius / 6;
                else px = left + f.tuckRadius + (p.x - 49.5) * (right - left - 2 * f.tuckRadius) / 32;
            }
            // Move both shoulder cuts and the adjoining crease ends together.
            if (p.y >= 193.75 && p.y <= 195 && p.x >= 48.5 && p.x <= 49) px += f.lock - 6;
            if (p.y >= 193.75 && p.y <= 195 && p.x >= 82 && p.x <= 82.5) px -= f.lock - 6;
            const thumbPoint = p.x >= 141.5 - 1e-5 && p.x <= 159.5 + 1e-5 && p.y >= 145.5 - 1e-5 && p.y <= 154.5 + 1e-5;
            if (thumbPoint) {
                px = glue + x[2] + f.notchWidth + (p.x - 150.5) * f.thumbWidth / 18;
                y = mapY(154.5) + (154.5 - p.y) * f.thumbDepth / 9;
            } else if (p.y > 155 && p.y <= 179.5 && ((p.x >= 88 && p.x <= 128) || (p.x >= 173 && p.x <= 212.5))) {
                y = mapY(155) - (155 - p.y) * -f.dust / 21.5;
            } else if (entity.layer === 'cuts' && p.x >= 55 && p.x <= 76 && p.y >= 63 && p.y <= 75) {
                y = mapY(63) - (p.y - 63) * f.tab / 12;
            } else if (p.y >= 74 && p.y <= 80 && ((p.x >= 108 && p.x <= 127.5) || (p.x >= 173.5 && p.x <= 193))) {
                // The two short end steps meet the straight bottom edge at 74.
                y = mapY(74) - (p.y - 74) * f.autoStep / 6;
            }
            // Round the two bottom-notch turns while keeping the notch sides
            // and the outer bottom edge fixed.
            if (entity.layer === 'cuts' && p.y >= 63 - 1e-5 && p.y <= 75 + 1e-5 && ((p.x >= 55 - 1e-5 && p.x <= 58 + 1e-5) || (p.x >= 73 - 1e-5 && p.x <= 76 + 1e-5))) {
                const leftCorner = p.x < 65.5;
                const rawX = leftCorner ? 58 - f.autoRadius + (p.x - 55) * f.autoRadius / 3 : 73 + f.autoRadius + (p.x - 76) * f.autoRadius / 3;
                px = mapX(rawX, entity.layer);
                y = p.y <= 66 ? mapY(63) - (p.y - 63) * f.autoRadius / 3 : mapY(63) - f.autoRadius - (p.y - 66) * (f.tab - f.autoRadius) / 9;
            }
            // The two short relief radii sit on the bottom crease of the side flaps.
            const reliefX = [88,128,173].find((v) => Math.abs(p.x-v) <= 0.5001);
            if (entity.layer === 'cuts' && reliefX !== undefined && p.y >= 94.1999 && p.y <= 95.2001) {
                px = mapX(reliefX + (p.x-reliefX) * f.autoTabRadius / 0.5, entity.layer);
                y += (0.3 - f.autoRelief) + (p.y-94.7) * (0.5-f.autoTabRadius) / 0.5;
            }
            if (entity.layer === 'cuts' && p.x > 140 && p.x < 161 && p.y >= 63 && p.y <= 75) {
                const sign = p.x < 150.5 ? 1 : -1;
                px += sign * lockTaper;
            }
            return `${i ? 'L' : 'M'} ${px.toFixed(4)} ${y.toFixed(4)}`;
        }).join(' ');
    };
    const entities = reference.entities as Entity[];
    const onDust = (e: Entity) => {
        const points = e.vertices ?? (e.center ? [e.center] : e.controlPoints ?? []);
        return points.length > 0 && points.every((p) => p.y >= 154.49 && p.y <= 179.51) &&
            (points.every((p) => p.x >= 87.99 && p.x <= 128.01) || points.every((p) => p.x >= 172.99 && p.x <= 212.51));
    };
    const dustCuts = [dust(1), dust(3)].map((poly) => poly.map((q, i) => `${i ? 'L' : 'M'} ${(q.x+glue).toFixed(4)} ${(q.y+top).toFixed(4)}`).join(' '));
    if (customDust) {
        const radius = f.dustRelief, rise = f.dustOffset;
        const bridge: Pt[] = [];
        if (radius > 0) {
            const end = 2 * Math.PI - Math.asin(Math.min(1, rise / radius));
            for (let i = 0; i <= 12; i++) { const a = Math.PI + (end-Math.PI)*i/12; bridge.push(pt(x[1] + radius + radius*Math.cos(a), -radius*Math.sin(a))); }
        } else bridge.push(pt(x[1], 0));
        const first = dust(1)[0];
        bridge.push(first);
        dustCuts.push(bridge.map((q, i) => `${i ? 'L' : 'M'} ${(q.x+glue).toFixed(4)} ${(q.y+top).toFixed(4)}`).join(' '));
    }
    const dustFolds = [dust(1), dust(3)].map((poly) => { const a = poly[0], b = poly[poly.length - 1]; return `M ${(a.x+glue).toFixed(4)} ${(a.y+top).toFixed(4)} L ${(b.x+glue).toFixed(4)} ${(b.y+top).toFixed(4)}`; });
    const onTuck = (e: Entity) => {
        const pts = e.vertices ?? (e.center ? [e.center] : []);
        return pts.length > 0 && pts.every((q) => q.x >= 43.4 && q.x <= 87.6 && q.y >= 193.74);
    };
    const tuckPolygon = panels.find((q) => q.id === 'top-tuck')!.polygon;
    const tuckCuts = tuckPolygon.map((a, i) => {
        const b = tuckPolygon[(i + 1) % tuckPolygon.length];
        // The long common edge belongs to the crease, not the cut.
        if (Math.abs(a.y - b.y) < 0.001 && Math.abs(a.x - b.x) > l * 0.25 && a.y > -lidDepth) return '';
        return `M ${(a.x+glue).toFixed(4)} ${(a.y+top).toFixed(4)} L ${(b.x+glue).toFixed(4)} ${(b.y+top).toFixed(4)}`;
    }).filter(Boolean);
    const tuckSlits = tuckShoulderSlits(pt(x[0],-lidDepth),pt(x[1],-lidDepth),UP,f.lock,f.lockOffset,f.lockNotch,f.lockRadius)
        .map(({a,b}) => `M ${(a.x+glue).toFixed(4)} ${(a.y+top).toFixed(4)} L ${(b.x+glue).toFixed(4)} ${(b.y+top).toFixed(4)}`);
    const tuckCrease = `M ${(glue+f.lock).toFixed(4)} ${(top-lidDepth).toFixed(4)} L ${(glue+l-f.lock).toFixed(4)} ${(top-lidDepth).toFixed(4)}`;
    const referenceBleed = entities.filter((e) => e.layer === 'bleeds').map(path).join(' ');
    // The supplied reference contains a 3 mm bleed as separate DXF entities.
    // Join its endpoints before offsetting the closed outline by the change.
    const pieces = svgPathToPolylines(referenceBleed).map((p) => [...p.pts]).filter((p) => p.length > 1);
    const near = (a: Pt, b: Pt) => Math.hypot(a.x-b.x, a.y-b.y) < 0.05;
    const outline = pieces.shift() ?? [];
    while (outline.length && pieces.length && !near(outline[0], outline[outline.length - 1])) {
        const end = outline[outline.length - 1];
        const index = pieces.findIndex((s) => near(s[0], end) || near(s[s.length - 1], end));
        if (index < 0) break;
        const next = pieces.splice(index, 1)[0];
        if (!near(next[0], end)) next.reverse();
        outline.push(...next.slice(1));
    }
    let bleedPath = referenceBleed;
    if (Math.abs(f.bleed - 3) > 0.0001 && outline.length > 3 && near(outline[0], outline[outline.length - 1])) {
        const polygon = new Path64();
        polygon.push(...outline.slice(0, -1).map((p) => ({ x: Math.round(p.x * 1000), y: Math.round(p.y * 1000) })));
        const paths = new Paths64(); paths.push(polygon);
        const expanded = Clipper.InflatePaths(paths, (f.bleed - 3) * 1000, JoinType.Round, EndType.Polygon);
        if (expanded.length) bleedPath = expanded.map((poly) => poly.map((p, i) => `${i ? 'L' : 'M'} ${(p.x/1000).toFixed(3)} ${(p.y/1000).toFixed(3)}`).join(' ') + ' Z').join(' ');
    }
    // When a flap changes shape, regenerate its bleed from the edited panels;
    // the original DXF bleed is valid only for the reference flap geometry.
    const shapeKeys = [...dustKeys, 'tuck', 'lock', 'tuckRadius', ...tuckKeys, 'thumbWidth', 'thumbDepth', 'notchWidth', 'tab', 'autoStep', 'autoAngle', 'autoRadius', 'autoTabRadius', 'autoRelief'] as const;
    if (shapeKeys.some((key) => params.flapSizes?.[key] !== undefined)) bleedPath = result.bleedPath;
    return { ...result,
        cutPath: [...entities.filter((e) => e.layer === 'cuts' && !(customDust && onDust(e)) && !(customTuck && onTuck(e))).map(path), ...(customDust ? dustCuts : []), ...(customTuck ? [...tuckCuts, ...tuckSlits] : []), ...extraSlots.map((poly) => poly.map((q, i) => `${i ? 'L' : 'M'} ${(q.x+glue).toFixed(4)} ${(q.y+top).toFixed(4)}`).join(' ') + ' Z')].join(' '),
        creasePaths: [...entities.filter((e) => e.layer === 'folds' && !(customDust && onDust(e)) && !(customTuck && onTuck(e))).map(path), ...(customDust ? dustFolds : []), ...(customTuck ? [tuckCrease] : [])],
        bleedPath };
}
