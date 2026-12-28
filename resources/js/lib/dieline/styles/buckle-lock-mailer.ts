import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import reference from '../reference/buckle-lock-mailer-156410.json';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

type ReferencePoint = { x: number; y: number };
type ReferenceEntity = {
    type: 'LINE' | 'ARC' | 'SPLINE' | 'ELLIPSE';
    layer: 'cuts' | 'folds' | 'bleeds';
    vertices?: ReferencePoint[];
    center?: ReferencePoint;
    radius?: number;
    major?: ReferencePoint;
    ratio?: number;
    startAngle?: number;
    endAngle?: number;
    controlPoints?: ReferencePoint[];
};

/**
 * Pacdora 156410 "Flip top boxes interlocking buckles" (buckle-lock
 * mailer), 150 × 132 × 82 mm Manufacture on E-flute 1.5 mm (DXF
 * downloaded 2026-12-28; the export's duplicate copy offset by
 * +30/+60 mm is dropped in the fixture/reference). Inner
 * 147 × 129 × 80.5, outer 153 × 135 × 85, cut sheet 495 × 539,
 * bleed 5 mm on corrugated.
 *
 * One sheet: a 150 × 132 base with elliptical corner reliefs
 * (8.5 × 10), side walls 82 deep × 112 long hinged on the base's
 * long edges inset 10 mm from its corners, each carrying a 10 mm
 * spine and an 80.5 mm interlocking buckle wing (129 long, 21 × 10
 * notch step) that folds over the top; front wall 133 × 79 and
 * back wall 133 × 77.5 inset 8.5 mm from the base ends, each with
 * hook-notched corner flaps reaching 93 mm; a lid 127 wide × 123.5
 * from its fold (122.5 panel) hinged on the back wall with 33 mm
 * rounded side flaps and a 50 mm lock tab (32 long, fold 7 mm from
 * its root) meeting the 51.5 × 2.5 slot in the front wall's 10 mm
 * top strip, beyond which a 59 mm front inner panel and 20 mm tab
 * fold down inside the front wall.
 *
 * Live sweep + DXFs 2026-12-28 (sess-2374348698): white/art all
 * greyed, kraft 190/250/350 + custom 0.2–0.8 on (120 greyed),
 * corrugated N/F/E/B + custom on, C+ greyed, bleed 5 on every
 * selectable stock. Wing is D−t and the spine jumps 5 → 10 mm at
 * t=1.1, so the sheet width is 488−2t below the jump (kraft
 * 487.48/487.34/487.08 × 538.72/538.51/538.12) and 498−2t above
 * it (E 495×539, B 492×533). Front wall D−2t, back wall D−3t,
 * base gaps t, lid hinge gap 2t; lid/tab defaults carry the
 * measured overall heights (see flapSpecs). Detail anchors are
 * piecewise in t between the measured DXFs (0.2/0.8/1.5/3);
 * parametric size formulas remain structural, unverified.
 *
 * The cut/crease/bleed paths are the measured DXF entities mapped
 * piecewise between structural anchors, so they are exact at the
 * default size/stock and move with the box size, the flap Details
 * and the board thickness.
 */
export function generateBuckleLockMailer(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const wing = f.wing;
    const spine = f.foldOffset;
    const corner = f.cornerFlap;
    const lidDepth = f.lidDepth;
    const lidFlap = f.lidFlap;
    const tab = f.tuck;
    const tabW = f.lidTabWidth;
    const slotLength = f.slotLength;
    const slotHeight = f.slotHeight;
    const inner = f.innerWall;
    const bleed = f.bleed;

    const frontH = Math.max(10, D - 2 * t);
    const backH = Math.max(10, D - 3 * t);
    const between = (points: [number, number][]) => {
        if (t <= points[0][0]) return points[0][1];
        for (let i = 1; i < points.length; i++) {
            if (t <= points[i][0]) {
                const [x0, y0] = points[i - 1], [x1, y1] = points[i];
                return y0 + ((t - x0) / (x1 - x0)) * (y1 - y0);
            }
        }
        return points[points.length - 1][1];
    };

    const sheetW = 2 * (wing + spine + D) + L;
    const baseLeft = wing + spine + D;
    const baseRight = baseLeft + L;
    const cx = sheetW / 2;
    // Front-wall inset from the base ends measured 5 / 4 / 8.5 / 7
    // and lid inset from the front wall 0 / 2 / 3 / 6 at t 0.2/0.8/1.5/3.
    const frontInset = t < 1.1 ? between([[0.2, 5], [0.8, 4], [1, 3.67]]) : 10 - t;
    const lidInset = between([[0.2, 0], [0.8, 2], [1.5, 3], [3, 6]]);
    const frontLeft = baseLeft + frontInset;
    const frontRight = baseRight - frontInset;
    const lidLeft = frontLeft + lidInset;
    const lidRight = frontRight - lidInset;
    const cornerOuter = frontLeft - corner;
    const cornerOuterR = frontRight + corner;

    // Level lines in reference coordinates (DXF y up, tab tip at 5).
    const yInnerBot = 25;
    const yInnerTop = yInnerBot + inner;
    const yStripTop = yInnerTop + spine;
    const yFrontTop = yStripTop + frontH;
    const yBaseBot = yFrontTop + t;
    const yBaseTop = yBaseBot + W;
    const yBackBot = yBaseTop + t;
    const yBackTop = yBackBot + backH;
    const yLidFold = yBackTop + 2 * t;
    const yLidTop = yLidFold + lidDepth;
    const yTabTop = yLidTop + tab;
    const sheetH = yTabTop - 5;

    // Upright anchors: reference x -> sheet x. Detail offsets from
    // their panel edges stay fixed; panel spans move with L/W/D.
    const xs = [-5, 0, 16, 21, 79, 80.5, 83, 88, 90.5, 93, 95, 109, 114, 115.5, 131,
        146, 151, 164, 172.5, 176.5, 178, 179, 181, 181.5, 182.5, 183, 184,
        220.5, 221.75, 222.5, 231.48329237091608, 263.51670762908395, 272.5, 273.25, 274.5,
        311, 312, 313.5, 314, 316, 317, 318.5, 322.5, 331, 344, 349, 364,
        379.5, 381, 386, 400, 402, 404.5, 407, 412, 414.5, 416, 474, 479, 495, 500];
    const xp = [
        -5, 0, 16, 21, wing - 1.5, wing, wing + 2.5, cornerOuter, wing + spine,
        cornerOuter + 5, cornerOuter + 7, cornerOuter + 21, cornerOuter + 26,
        cornerOuter + 27.5, frontLeft - 50, lidLeft - lidFlap - 5, lidLeft - lidFlap,
        Math.min(lidLeft - 20, baseLeft - 4), baseLeft, frontLeft - 4.5, frontLeft - 3, lidLeft - 5,
        frontLeft, frontLeft + 0.5, frontLeft + 1.5, frontLeft + 2, lidLeft,
        cx - tabW / 2 - 2, cx - slotLength / 2, cx - tabW / 2,
        cx - tabW * 0.3202658465816784, cx + tabW * 0.3202658465816784,
        cx + tabW / 2, cx + slotLength / 2, cx + tabW / 2 + 2,
        lidRight, frontRight - 2, frontRight - 0.5, frontRight, lidRight + 5,
        frontRight + 3, frontRight + 4.5, baseRight, lidRight + 20,
        lidRight + lidFlap, lidRight + lidFlap + 5, frontRight + 50,
        cornerOuterR - 27.5, cornerOuterR - 26, cornerOuterR - 21,
        cornerOuterR - 7, cornerOuterR - 5, baseRight + D, cornerOuterR,
        cornerOuterR + 5, sheetW - wing, sheetW - wing + 1.5, sheetW - 21,
        sheetW - 16, sheetW, sheetW + 5,
    ];
    // Level anchors: reference y -> sheet y (reference orientation).
    const ys = [0, 5, 25, 30, 84, 89, 91.5, 92.75, 94, 101, 134.5, 147, 152, 173,
        174.5, 176, 184.5, 186, 296.5, 305, 306.5, 308, 315, 348.5, 361, 366,
        385.5, 387, 388.5, 389.5, 399.0979191955038, 411.3139232657206,
        490.8862842724891, 503.1022883427059, 512, 518, 519, 520.5, 522.75,
        536, 537.6573635352366, 544, 549];
    const yp = [
        0, 5, yInnerBot, yInnerBot + 5, yInnerTop, yInnerTop + 5,
        yStripTop - slotHeight, yStripTop - slotHeight / 2, yStripTop,
        yStripTop + 7, yFrontTop - 38.5, yFrontTop - 26, yFrontTop - 21,
        yFrontTop, yBaseBot, yBaseBot + 1.5, yBaseBot + spine, yBaseBot + spine + 1.5,
        yBaseTop - spine, yBaseTop - 1.5, yBaseTop, yBackBot, yBackBot + 7,
        yBackTop - 37, yBackTop - 24.5, yBackTop - 19.5, yBackTop,
        yBackTop + t, yLidFold, yLidFold + 1, yLidFold + 10.5979191955038,
        yLidFold + 22.8139232657206, yLidTop - 21.1137157275109,
        yLidTop - 8.8977116572941, yLidTop, yLidTop + 6, yLidTop + 7,
        yLidTop + 8.5, yLidTop + 10.75, yTabTop - 8, yTabTop - 6.3426364647634,
        yTabTop, yTabTop + 5,
    ];

    const interpolate = (v: number, from: number[], to: number[]) => {
        if (v <= from[0]) return to[0] + ((v - from[0]) * (to[1] - to[0])) / (from[1] - from[0]);
        for (let i = 1; i < from.length; i++) {
            if (v <= from[i]) return to[i - 1] + ((v - from[i - 1]) / (from[i] - from[i - 1])) * (to[i] - to[i - 1]);
        }
        const n = from.length;
        return to[n - 1] + ((v - from[n - 1]) * (to[n - 1] - to[n - 2])) / (from[n - 1] - from[n - 2]);
    };
    /** Reference DXF point -> editor sheet point (y down, cut outline from 0,0). */
    const point = (p: ReferencePoint): Pt => ({
        x: interpolate(p.x, xs, xp),
        y: sheetH - (interpolate(p.y, ys, yp) - 5),
    });
    const p = (x: number, y: number) => point({ x, y });
    const poly = (...coords: [number, number][]) => coords.map(([x, y]) => p(x, y));
    const rect = (x0: number, y0: number, x1: number, y1: number) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);

    const stage = (id: string): [number, number] => {
        if (id.includes('corner')) return [0.05, 0.25];
        if (['left', 'right', 'front', 'back'].includes(id)) return [0.2, 0.45];
        if (id.startsWith('front-')) return [0.45, 0.62];
        if (id.includes('spine') || id.includes('wing')) return [0.55, 0.75];
        if (id === 'lid') return [0.7, 0.9];
        return [0.85, 1];
    };
    const panel = (id: string, name: string, polygon: Pt[], parentId?: string, h?: [Pt, Pt], angle = 90): Panel => ({
        id, name, polygon, side: 'outside', foldAngle: parentId ? angle : 0,
        ...(parentId && h ? { parentId, hinge: hinge(h[0], h[1]), foldStage: stage(id) } : {}),
    });

    const panels: Panel[] = [
        panel('base', 'Base', poly(
            [181, 174.5], [314, 174.5], [322.5, 184.5], [322.5, 296.5],
            [314, 306.5], [181, 306.5], [172.5, 296.5], [172.5, 184.5],
        )),
        panel('left', 'Left wall', rect(90.5, 184.5, 172.5, 296.5),
            'base', [p(172.5, 184.5), p(172.5, 296.5)]),
        panel('right', 'Right wall', rect(322.5, 184.5, 404.5, 296.5),
            'base', [p(322.5, 296.5), p(322.5, 184.5)]),
        panel('left-spine', 'Left buckle spine', rect(80.5, 174.5, 90.5, 306.5),
            'left', [p(90.5, 184.5), p(90.5, 296.5)], 90),
        panel('right-spine', 'Right buckle spine', rect(404.5, 174.5, 414.5, 306.5),
            'right', [p(404.5, 296.5), p(404.5, 184.5)], 90),
        // Buckle wings fold over the top and interlock under the lid.
        panel('left-wing', 'Left buckle wing', poly(
            [0, 186], [21, 186], [21, 176], [79, 176], [80.5, 174.5],
            [80.5, 306.5], [79, 305], [0, 305],
        ), 'left-spine', [p(80.5, 184.5), p(80.5, 296.5)], 0),
        panel('right-wing', 'Right buckle wing', poly(
            [495, 186], [474, 186], [474, 176], [416, 176], [414.5, 174.5],
            [414.5, 306.5], [416, 305], [495, 305],
        ), 'right-spine', [p(414.5, 296.5), p(414.5, 184.5)], 0),
        panel('front', 'Front wall', rect(181, 94, 314, 173),
            'base', [p(181, 173), p(314, 173)]),
        panel('back', 'Back wall', rect(181, 308, 314, 385.5),
            'base', [p(181, 308), p(314, 308)]),
        panel('front-left-corner', 'Front corner flap left', poly(
            [95, 94], [181, 94], [181, 173], [131, 173], [116.91, 133.99],
            [114, 134.5], [114, 147], [109, 152], [93, 152], [88, 147], [88, 101],
        ), 'front', [p(181, 94), p(181, 173)]),
        panel('front-right-corner', 'Front corner flap right', poly(
            [400, 94], [314, 94], [314, 173], [364, 173], [378.09, 133.99],
            [381, 134.5], [381, 147], [386, 152], [402, 152], [407, 147], [407, 101],
        ), 'front', [p(314, 173), p(314, 94)]),
        panel('back-left-corner', 'Back corner flap left', poly(
            [95, 308], [181, 308], [181, 385.5], [131, 385.5], [116.9, 347.97],
            [114, 348.5], [114, 361], [109, 366], [93, 366], [88, 361], [88, 315],
        ), 'back', [p(181, 308), p(181, 385.5)]),
        panel('back-right-corner', 'Back corner flap right', poly(
            [400, 308], [314, 308], [314, 385.5], [364, 385.5], [378.1, 347.97],
            [381, 348.5], [381, 361], [386, 366], [402, 366], [407, 361], [407, 315],
        ), 'back', [p(314, 385.5), p(314, 308)]),
        {
            ...panel('front-spine', 'Front top strip', rect(183, 84, 312, 94),
                'front', [p(183, 94), p(312, 94)], 180),
            holes: [rect(221.75, 91.5, 273.25, 94)],
        },
        panel('front-inner', 'Front inner panel', rect(183, 25, 312, 84),
            'front-spine', [p(183, 84), p(312, 84)], 0),
        panel('front-tab', 'Front inner tab', poly(
            [181.5, 5], [313.5, 5], [313.5, 25], [312, 25], [183, 25], [181.5, 25],
        ), 'front-inner', [p(183, 25), p(312, 25)], 0),
        panel('lid', 'Lid', rect(184, 389.5, 311, 512),
            'back', [p(183, 388.5), p(312, 388.5)]),
        panel('lid-left', 'Lid side flap left', poly(
            [184, 389.5], [159.55, 399.1], [151, 411.31], [151, 490.89],
            [159.55, 503.1], [184, 512],
        ), 'lid', [p(184, 389.5), p(184, 512)]),
        panel('lid-right', 'Lid side flap right', poly(
            [311, 389.5], [335.45, 399.1], [344, 411.31], [344, 490.89],
            [335.45, 503.1], [311, 512],
        ), 'lid', [p(311, 512), p(311, 389.5)]),
        // Lock tab corners are the DXF r8 arcs (centres 231.48/263.52,
        // y 536): sampled so the white panel covers to the cut arch.
        panel('lock-tab', 'Lock tab', poly(
            [222.5, 512], [272.5, 512], [274.5, 522.75], [271.34, 537.66],
            [270.44, 540], [267.52, 542.93], [263.52, 544], [231.48, 544],
            [227.48, 542.93], [224.55, 540], [223.66, 537.66], [220.5, 522.75],
        ), 'lid', [p(222.5, 519), p(272.5, 519)]),
    ];

    const base = buildDielineResult(panels, { bleed, foldPlane: 'center' });
    const pointsFor = (entity: ReferenceEntity): Pt[] => {
        if (entity.type === 'LINE') return (entity.vertices ?? []).map(point);
        if (entity.type === 'ARC' && entity.center && entity.radius !== undefined
            && entity.startAngle !== undefined && entity.endAngle !== undefined) {
            let sweep = entity.endAngle - entity.startAngle;
            while (sweep < 0) sweep += 2 * Math.PI;
            const { center, radius, startAngle } = entity;
            // The r1.5 reliefs are the caliper t at the default.
            const r = radius === 1.5 ? t : radius;
            const c = point(center);
            return Array.from({ length: 65 }, (_, i) => {
                const a = startAngle + (sweep * i) / 64;
                return { x: c.x + r * Math.cos(a), y: c.y - r * Math.sin(a) };
            });
        }
        if (entity.type === 'ELLIPSE' && entity.center && entity.major && entity.ratio !== undefined
            && entity.startAngle !== undefined && entity.endAngle !== undefined) {
            let sweep = entity.endAngle - entity.startAngle;
            while (sweep < 0) sweep += 2 * Math.PI;
            const { center, major, ratio, startAngle } = entity;
            const c = point(center);
            return Array.from({ length: 65 }, (_, i) => {
                const a = startAngle + (sweep * i) / 64;
                return {
                    x: c.x + major.x * Math.cos(a) - major.y * ratio * Math.sin(a),
                    y: c.y - (major.y * Math.cos(a) + major.x * ratio * Math.sin(a)),
                };
            });
        }
        if (entity.type === 'SPLINE' && entity.controlPoints?.length === 3) {
            const [a, b, c] = entity.controlPoints.map(point);
            return Array.from({ length: 17 }, (_, i) => {
                const u = i / 16, v = 1 - u;
                return {
                    x: v * v * a.x + 2 * v * u * b.x + u * u * c.x,
                    y: v * v * a.y + 2 * v * u * b.y + u * u * c.y,
                };
            });
        }
        return [];
    };
    const path = (entity: ReferenceEntity) =>
        pointsFor(entity).map((v, i) => `${i ? 'L' : 'M'} ${v.x.toFixed(4)} ${v.y.toFixed(4)}`).join(' ');
    const entities = reference.entities as unknown as ReferenceEntity[];
    // The measured 5 mm bleed is Pacdora's own outline; any other
    // bleed width is the panel outline grown by that much. The DXF
    // bleed arrives as ~100 separate open segments; emitted as-is
    // the editor's white fill closes each segment on its own, so
    // grey gaps showed inside the blue cut line (tab root strip,
    // corner reliefs). Chain the segments end to end into the one
    // closed outline they trace — same points, same green line,
    // but the fill now covers the whole board to the blue line.
    const closedBleedPath = () => {
        const segs = entities.filter((e) => e.layer === 'bleeds').map(pointsFor).filter((s) => s.length > 1);
        const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;
        const loop: Pt[] = [...segs[0]];
        const rest = segs.slice(1);
        while (rest.length) {
            const end = loop[loop.length - 1];
            const i = rest.findIndex((s) => near(s[0], end) || near(s[s.length - 1], end));
            if (i < 0) break;
            const [seg] = rest.splice(i, 1);
            loop.push(...(near(seg[0], end) ? seg.slice(1) : [...seg].reverse().slice(1)));
        }
        // Any segment that did not chain (none at the measured
        // outline) keeps its own subpath so no bleed line is lost.
        const tail = rest.map((s) => s.map((v, i) => `${i ? 'L' : 'M'} ${v.x.toFixed(4)} ${v.y.toFixed(4)}`).join(' '));
        return [loop.map((v, i) => `${i ? 'L' : 'M'} ${v.x.toFixed(4)} ${v.y.toFixed(4)}`).join(' ') + ' Z', ...tail].join(' ');
    };
    const bleedPath = bleed === 0 ? ''
        : bleed === 5 ? closedBleedPath()
        : base.bleedPath;
    return {
        ...base,
        dxfBleed: bleed > 0,
        cutPath: entities.filter((e) => e.layer === 'cuts').map(path).join(' '),
        creasePaths: entities.filter((e) => e.layer === 'folds').map(path),
        bleedPath,
        overallSize: { width: sheetW, height: sheetH },
    };
}
