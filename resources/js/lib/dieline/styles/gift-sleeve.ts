import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, polygonToPath, pt, rect, round, translate } from '../geometry';
import reference from '../reference/gift-sleeve-128022-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { giftSleeve128022Grade, giftSleeve128022Input, isGiftSleeve128022 } from './giftSleeve128022Profile';
import { dims, DOWN, flap, hinge } from './parts';

/**
 * When each piece of the tray folds, from flat to finished: the four walls, the corner gussets going in
 * between them; the gussets down on the long walls; the hooked ears of the long inner walls; both long walls
 * over their rims, hooking into each other, the front one just ahead so that they can pass; the short walls
 * last, over the ears. The order of Pacdora's 3D, where the two long walls go as one.
 */
export const GIFT_TRAY_STAGES = {
    walls: [0, 0.26] as [number, number],
    gusset: [0.26, 0.36] as [number, number],
    ear: [0.36, 0.46] as [number, number],
    front: [0.46, 0.64] as [number, number],
    back: [0.54, 0.72] as [number, number],
    ends: [0.72, 1] as [number, number],
};
const STAGES = GIFT_TRAY_STAGES;
/** Between the tray and the sleeve on the sheet (mm). */
const PART_GAP = 20;

/** The inner walls of the two ends roll in together; on a short box they would meet, so one goes after the other. */
const endStage = ([a, b]: [number, number], apart: number, reach: number, first: boolean): [number, number] =>
    2 * reach < apart ? [a, b] : first ? [a, (a + b) / 2] : [(a + b) / 2, b];

/** The hooked flaps: `arm` out to the slot's mouth, then the hook, `high` down from the slot's end; `tip` is that end's radius. */
type Hook = { arm: number; length: number; high: number; small: number; large: number; tip: number };
/** `offset`: how far in from the short walls the long ones start. `step`: the short walls' fold-in flaps', from the ends of their crease. */
type Tray = { L: number; W: number; D: number; t: number; rim: number; offset: number; hook: Hook; tab: number; step: number; endTab: number; tabAngle: number };

/**
 * A hooked ear as [u, h] points: `u` out from the inner wall's end, `h` down from the rim's crease. The back
 * ears' slot is open at the foot, the front ears' at the rim, so that on each end of the box the two hook
 * into each other in the middle of its width.
 */
function hookedEar({ W, D, t, rim, hook }: Tray, open: 'foot' | 'rim', steps: number): [number, number][] {
    const [top, foot] = [t, D - 3 * t];
    const mid = (top + foot) / 2;
    const slot = W / 2 - rim + (t + 0.1) / 2;
    const end = slot + hook.length;
    const { tip, small, large } = hook;
    const edge = mid + hook.high;
    const [mouth, end0] = [pt(hook.arm, foot), pt(slot - tip, mid + tip)];
    // The slot's slanted side leaves its round end as a tangent.
    const touch = Math.atan2(mouth.y - end0.y, mouth.x - end0.x) + Math.acos(tip / Math.hypot(mouth.x - end0.x, mouth.y - end0.y));
    const body = [
        mouth,
        ...arcPoints(end0, tip, touch, 2 * Math.PI, steps),
        ...arcPoints(pt(slot + small, edge - small), small, Math.PI, Math.PI / 2, steps),
        ...arcPoints(pt(end - small, edge - small), small, Math.PI / 2, 0, steps),
        ...arcPoints(pt(end - large, top + large), large, 0, -Math.PI / 2, steps),
    ].map(({ x, y }): [number, number] => [x, open === 'foot' ? y : top + foot - y]);
    // Beside the rim it is cut a board below the crease, with a slant up to it.
    const nick: [number, number] = [earNick(rim, t), top];
    return open === 'foot' ? [[0, 0], [0, foot], ...body, nick] : [[0, 0], nick, ...body, [0, foot]];
}

const earNick = (rim: number, t: number) => Math.min(1.5, (rim - t) / 3);

/**
 * The tray: its floor and four hollow walls, `rim` thick. Each wall goes up, across the rim and down again
 * to the floor, on which a flap lies in towards the middle. The floor's corner is at the origin.
 */
function giftTray(tray: Tray, measured: boolean, grade?: ReturnType<typeof giftSleeve128022Grade>): Panel[] {
    const { L, W, D, t, rim, offset: o, tab, step, endTab, tabAngle } = tray;
    const same = { side: 'outside' as const, part: 'drawer' as const };
    // The long walls are a board lower: the short ones' rims lie over theirs.
    const H = D - t;
    const panels: Panel[] = [{ id: 'base', name: 'Tray Base', polygon: rect(0, 0, L, W), foldAngle: 0, ...same }];
    const gussetRadius = Math.min(3, H * 0.1);
    /** How far out the gusset's diagonal ends, on its rounded corner. */
    const diagonal = H - gussetRadius * (1 - Math.SQRT1_2);
    /** The long inner walls' ends, which the short inner walls come down in front of. */
    const w = grade?.back.inset ?? rim - t;
    // The inner wall turns onto the folding bottom panel on a separate
    // radius. For White 210 it remains 0.5 mm on a 0.27 mm board.
    const radius = grade?.back.radius ?? t;
    const inset = grade ? w + radius : rim;

    const mask = (path: string, origin: { x: number; y: number }) => {
        const points = svgPathToPolylines(path, { arcSegments: 64 })[0].pts;
        if (points[0].x === points.at(-1)!.x && points[0].y === points.at(-1)!.y) points.pop();
        return translate(points, -origin.x, -origin.y);
    };
    const walls = grade?.walls.length ? grade.walls.map(path => mask(path, grade.back)) : undefined;

    for (const name of ['back', 'front'] as const) {
        const Name = `Tray ${name === 'back' ? 'Back' : 'Front'}`;
        /** A point at `x` along the sheet, `v` out from the floor's long side. */
        const at = (x: number, v: number) => pt(x, name === 'back' ? -v : W + v);
        const a = H + rim;
        const b = grade ? a + grade.back.length : a + D - 3 * t;
        const nick = grade?.back.neck ?? earNick(rim, t);
        const foldStage = STAGES[name];
        const slant = endTab * Math.tan((tabAngle * Math.PI) / 180);
        // At the foot, a small round from the ear's edge to the fold-in flap's crease.
        const steps = grade ? 16 : measured ? 8 : 4;
        const foot = radius === 0 ? [{ x: w, v: b }] : Array.from({ length: steps + 1 }, (_, i) => (i * Math.PI) / (2 * steps))
            .map((k) => ({ x: w + radius * Math.sin(k), v: b + radius - radius * Math.cos(k) }));
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: walls?.[name === 'back' ? 0 : 1] ?? [at(o, 0), at(o, H), at(L - o, H), at(L - o, 0)], hinge: hinge(at(0, 0), at(L, 0)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            {
                id: `rim-${name}`,
                name: `${Name} Rim`,
                polygon: [at(o, H), at(o, a + t), at(w - nick, a + t), at(w, a), at(L - w, a), at(L - w + nick, a + t), at(L - o, a + t), at(L - o, H)],
                hinge: hinge(at(o, H), at(L - o, H)),
                parentId: `wall-${name}`,
                foldAngle: 90,
                foldStage,
                ...same,
            },
            {
                id: `inner-${name}`,
                name: `${Name} Inner Wall`,
                polygon: [at(w, a), ...foot.map((q) => at(q.x, q.v)), ...foot.map((q) => at(L - q.x, q.v)).reverse(), at(L - w, a)],
                hinge: hinge(at(w, a), at(L - w, a)),
                parentId: `rim-${name}`,
                foldAngle: 90,
                foldStage,
                ...same,
            },
            {
                id: `tab-${name}`,
                name: `${Name} Fold-in Flap`,
                polygon: [at(inset, b + radius), at(inset + slant, b + radius + endTab), at(L - inset - slant, b + radius + endTab), at(L - inset, b + radius)],
                hinge: hinge(at(inset, b + radius), at(L - inset, b + radius)),
                parentId: `inner-${name}`,
                foldAngle: -90,
                foldStage,
                ...same,
            },
        );
        for (const where of ['left', 'right'] as const) {
            /** A point `u` out to this side of `from` (from the tray's left end). */
            const beyond = (from: number, u: number) => (where === 'left' ? from - u : L - from + u);
            const End = where === 'left' ? 'Left' : 'Right';
            // The two hook mouths differ at the rim and the foot. Keep
            // their separate tangent points and the measured slot turns.
            const index = (name === 'back' ? 0 : 2) + (where === 'left' ? 0 : 1);
            panels.push({
                id: `ear-${name}-${where}`,
                name: `${Name} ${End} Hook Flap`,
                polygon: grade ? mask(grade.ears[index], grade.back)
                    : hookedEar(tray, name === 'back' ? 'foot' : 'rim', measured ? 16 : 6).map(([u, h]) => at(beyond(w, u), a + h)),
                hinge: hinge(at(beyond(w, 0), a), at(beyond(w, 0), b)),
                parentId: `inner-${name}`,
                // On along the short wall, in its hollow.
                foldAngle: -90,
                foldStage: STAGES.ear,
                ...same,
            });
            // The corner square is split on its diagonal: cut for the first half of it, creased beyond. The long
            // wall's half folds right back onto that wall, the short wall's lies over it.
            const g = (u: number, v: number) => at(beyond(o, u), v);
            // The corrugated blank has one rounded flap at each corner.
            // Its score stops where the curved wall runs into the floor.
            if (walls && grade) {
                panels.push({
                    id: `gusset-${name}-${where}`,
                    name: `${Name} ${End} Flap`,
                    polygon: walls[index + 2],
                    hinge: hinge(g(0, grade.wallStart), g(0, H)),
                    parentId: `wall-${name}`,
                    foldAngle: 90,
                    foldStage: STAGES.gusset,
                    ...same,
                });
                continue;
            }
            const round45 = (from: number) => arcPoints(pt(H - gussetRadius, H - gussetRadius), gussetRadius, from, from - Math.PI / 4, steps).map((q) => g(q.x, q.y));
            panels.push(
                {
                    id: `gusset-${name}-${where}`,
                    name: `${Name} ${End} Gusset`,
                    polygon: [g(0, 0), g(0, H), ...round45(Math.PI / 2)],
                    hinge: hinge(g(0, 0), g(0, H)),
                    parentId: `wall-${name}`,
                    foldAngle: 180,
                    foldFollow: 'gusset',
                    foldStage: STAGES.gusset,
                    creases: [hinge(g(H / 2, H / 2), g(diagonal, diagonal))],
                    ...same,
                },
                {
                    id: `gusset-${where}-${name}`,
                    name: `Tray ${End} ${name === 'back' ? 'Back' : 'Front'} Gusset`,
                    polygon: [g(0, 0), ...round45(Math.PI / 4), g(H, 0)],
                    hinge: hinge(g(o, 0), g(H, 0)),
                    parentId: `wall-${where}`,
                    foldAngle: 90,
                    foldFollow: 'gusset',
                    foldStage: STAGES.gusset,
                    ...same,
                },
            );
        }
    }

    for (const name of ['left', 'right'] as const) {
        const Name = `Tray ${name === 'left' ? 'Left' : 'Right'}`;
        /** A point `u` out from the floor's short side, at `y` down the sheet. */
        const at = (u: number, y: number) => pt(name === 'left' ? -u : L + u, y);
        const [a, b] = [D + rim, D + rim + H];
        const e = rim + t;
        const steps = measured ? 32 : 10;
        const curve = Array.from({ length: steps + 1 }, (_, i) => (i * Math.PI) / (2 * steps)).map((k) => ({ u: D + rim * Math.sin(k), v: e * (1 - Math.cos(k)) }));
        const foldStage = endStage(STAGES.ends, L, rim + H + tab, name === 'left');
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: [at(0, 0), at(D, 0), at(D, W), at(0, W)], hinge: hinge(at(0, 0), at(0, W)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            { id: `rim-${name}`, name: `${Name} Rim`, polygon: [...curve.map((q) => at(q.u, q.v)), ...curve.map((q) => at(q.u, W - q.v)).reverse()], hinge: hinge(at(D, 0), at(D, W)), parentId: `wall-${name}`, foldAngle: 90, foldStage, ...same },
            { id: `inner-${name}`, name: `${Name} Inner Wall`, polygon: [at(a, e), at(b, e), at(b, W - e), at(a, W - e)], hinge: hinge(at(a, e), at(a, W - e)), parentId: `rim-${name}`, foldAngle: 90, foldStage, ...same },
            {
                id: `tab-${name}`,
                name: `${Name} Fold-in Flap`,
                polygon: [at(b, e + step), at(b + tab, e + step + tab), at(b + tab, W - e - step - tab), at(b, W - e - step)],
                hinge: hinge(at(b, e + step), at(b, W - e - step)),
                parentId: `inner-${name}`,
                foldAngle: -90,
                foldStage,
                // On the floor, over the corners of the long walls' flaps.
                stackLayer: -2,
                ...same,
            },
        );
    }
    return panels;
}

type Sleeve = { length: number; width: number; height: number; t: number; glue: number; glueAngle: number };

/** The sleeve, from the top of the sheet: back, top, front, floor and glue flap. `y0` is the crease above its top panel. */
function giftSleeve({ length, width, height, t, glue, glueAngle }: Sleeve, x0: number, y0: number): Panel[] {
    const line = (y: number) => hinge(pt(x0, y), pt(x0 + length, y));
    const [front, floor, end] = [y0 + width, y0 + width + height, y0 + 2 * width + height];
    const same = { side: 'outside' as const, part: 'sleeve' as const };
    // A board short: the glue flap goes inside it.
    const back = height - t;
    return [
        { id: 'sleeve-bottom', name: 'Sleeve Bottom', polygon: rect(x0, floor, length, width), foldAngle: 0, ...same },
        { id: 'sleeve-front', name: 'Sleeve Front', polygon: rect(x0, front, length, height), hinge: line(floor), parentId: 'sleeve-bottom', foldAngle: 90, foldStage: [0, 0.4], ...same },
        { id: 'sleeve-top', name: 'Sleeve Top', polygon: rect(x0, y0, length, width), hinge: line(front), parentId: 'sleeve-front', foldAngle: 90, foldStage: [0.4, 0.75], ...same },
        { id: 'sleeve-back', name: 'Sleeve Back', polygon: rect(x0, y0 - back, length, back), hinge: line(y0), parentId: 'sleeve-top', foldAngle: 90, foldStage: [0.7, 1], ...same },
        {
            id: 'sleeve-glue',
            name: 'Sleeve Glue Flap',
            polygon: flap(pt(x0, end), pt(x0 + length, end), DOWN, glue, glue * Math.tan((glueAngle * Math.PI) / 180)),
            hinge: line(end),
            parentId: 'sleeve-bottom',
            foldAngle: 90,
            foldStage: [0, 0.4],
            side: 'inside',
            part: 'sleeve',
        },
    ];
}

/**
 * Sleeve food box (Pacdora 128060, 201.6 x 100.6 x 50.6 mm, from the supplied DXF): a single-wall
 * tray whose end walls fold back inside (20 mm end flap), corner gussets on the end walls, two
 * D-shaped finger holes in the base, and a plain sleeve band. DXF pieces at the default size:
 * tray 443 x 201.8 mm, sleeve 203.6 x 325.9 mm (panels D+1.5 / W+2 / D+2 / W+2, 16 mm glue).
 * Parametric in L/W/D; board offsets scale from the 0.5 mm sheet the DXF was read on.
 */
function sleeveFoodPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const o = t; // 0.5 mm steps on the DXF sheet
    // Flap Details sizes (flapSpecs sleeveFood); untouched they are the DXF
    // values (end flap 20, sleeve length L + 1.5 + t, glue 16 at 15 degrees).
    const f = resolveFlaps(params);
    const endFlap = f.endFlap;
    const inner = D - o;
    const x0 = endFlap + inner + D; // base left edge
    const y0 = D; // base top edge
    const tray = { side: 'outside' as const, part: 'drawer' as const };
    // DXF finger flap (cuts layer): fold line 20.5 mm from the base end, 10 mm long (cy-5..cy+5);
    // r5 semicircle bulges AWAY from the base centre (toward the end), r1 relief semicircles at
    // cy+-6 bulge TOWARD the centre. Overall 6 x 14. Left hole DXF: fold x=171.2, r5 centre
    // (171.2,163.9) angles 90..-90 (left half), r1 centres (171.2,169.9/157.9) angles -90..90
    // (right half); right hole mirrored at x=331.8. Not a D-shaped hole.
    const hole = (cx: number, dir: 1 | -1) => {
        const cy = y0 + W / 2;
        const arc = (r: number, dy: number, sign: number) =>
            arcPoints(pt(0, dy), r, -Math.PI / 2, Math.PI / 2, 16).map((q) => pt(cx + sign * q.x, cy + q.y));
        return [...arc(1, -6, dir), ...arc(5, 0, -dir), ...arc(1, 6, dir)];
    };
    const holeCrease = (cx: number) => hinge(pt(cx, y0 + W / 2 - 5), pt(cx, y0 + W / 2 + 5));
    // Open cut, not a hole polygon: a closed hole adds a straight closing edge between the
    // free ends (x=cx, cy-7..cy+7) and the editor fills it as a cut-out, which reads as a
    // D-shaped hole. DXF/Pacdora show only the three arcs plus the 10 mm fold crease.
    const holeSlits = (cx: number, dir: 1 | -1) => {
        const pts = hole(cx, dir);
        return pts.slice(1).map((b, i) => ({ a: pts[i], b })).filter((s) => s.a.x !== s.b.x || s.a.y !== s.b.y);
    };
    const panels: Panel[] = [
        { id: 'base', name: 'Tray Base', polygon: rect(x0, y0, L, W), foldAngle: 0, slits: [...holeSlits(x0 + 20.5, 1), ...holeSlits(x0 + L - 20.5, -1)], creases: [holeCrease(x0 + 20.5), holeCrease(x0 + L - 20.5)], ...tray },
    ];
    // Long wall + corner gussets are ONE continuous piece on the DXF (no fold between them):
    // gusset wings x=101.2..150.7 / 352.3..401.8, top cut y=264.3, bottom cut y=217.2 with
    // diagonal to (150.611,216.111) and r1 arcs centre (150.2,215.2) to the base fold y=214.2.
    // A separate gusset panel drew a long slant cut and an extra hinge crease that are not in the DXF.
    for (const name of ['back', 'front'] as const) {
        const top = name === 'back';
        const s = top ? 1 : -1; // y grows away from the base on the front wall
        const by = top ? y0 : y0 + W; // base edge
        const wy = by - s * D; // wall outer edge
        const gy = by - s * (D - o); // gusset outer edge (0.5 inside the wall edge)
        const cy = by - s * 6 * o; // gusset bottom cut (3 mm from the base edge)
        const gxL = x0 - D + 2.2 * o, gxR = x0 + L + D - 2.2 * o;
        // r1 notch arc at a base corner: centre (cornerX -/+ o, by - s*2o), from the diagonal
        // end (angle -65.705 deg) through the wall edge to the base fold (angle 90 deg).
        const notch = (cornerX: number, dir: 1 | -1) =>
            arcPoints(pt(0, 0), 2 * o, -1.147, Math.PI / 2, 8)
                .map((q) => pt(cornerX - dir * o + dir * q.x, by - s * 2 * o + s * q.y));
        const polygon = [
            pt(gxL, cy), pt(x0 - 5 * o, cy), ...notch(x0, 1),
            pt(x0 + L + o, by), ...notch(x0 + L, -1).reverse(),
            pt(x0 + L + 5 * o, cy), pt(gxR, cy), pt(gxR, gy),
            // DXF chamfer: (322.3,0.5)->(321.8,0) and (120.7,0.5)->(121.2,0) local.
            pt(x0 + L, gy), pt(x0 + L - o, wy), pt(x0 + o, wy), pt(x0, gy), pt(gxL, gy),
        ];
        panels.push({
            id: `wall-${name}`, name: `Tray ${top ? 'Back' : 'Front'} Wall`,
            polygon: top ? polygon : [...polygon].reverse(),
            hinge: hinge(pt(x0 - o, by), pt(x0 + L + o, by)),
            // DXF folds x=151.2/351.8 (local 121.2/321.8): gusset wings fold on the long wall,
            // stopping 2t short of the base fold. Without these the wings read as flat wall.
            creases: [hinge(pt(x0 + o, wy), pt(x0 + o, by - s * 2 * o)), hinge(pt(x0 + L - o, wy), pt(x0 + L - o, by - s * 2 * o))],
            parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...tray,
        });
    }
    for (const name of ['left', 'right'] as const) {
        const left = name === 'left';
        const wx = left ? x0 - D : x0 + L; // end wall fold (base edge)
        const ix = left ? wx - inner : wx + D; // inner end wall fold
        const fx = left ? ix - endFlap : ix + inner; // end flap fold
        const Name = `Tray ${left ? 'Left' : 'Right'}`;
        const ex = left ? x0 - D + 2.2 * o : x0 + L + D - 2.2 * o; // end wall outer cut x=101.2/401.8
        const cx = left ? x0 : x0 + L; // base corner x
        const dir = left ? 1 : -1;
        // End wall is W+6 tall on the DXF (y=110.6..217.2, 3 mm past each base edge), with the
        // diagonal + r1 arc notch at both base corners. Inner/flap are W-2t tall (y=114.1..213.7).
        const notch = (by: number, s: 1 | -1) =>
            arcPoints(pt(0, 0), 2 * o, -1.147, Math.PI / 2, 8)
                .map((q) => pt(cx - dir * o + dir * q.x, by - s * 2 * o + s * q.y));
        const foldX = left ? wx : wx + D; // inner wall fold, DXF x=100.1/402.9 (local 70.1/372.9)
        // End wall outline steps out to ex only on its W+6 extension strips; between the base
        // edges its outer boundary is the foldX crease. A straight ex edge drew a false cut
        // line down the end wall that is not in the DXF.
        const endWall = [
            pt(ex, y0 - 6 * o), pt(cx - dir * 5 * o, y0 - 6 * o), ...notch(y0, 1),
            pt(cx, y0), pt(cx, y0 + W), ...notch(y0 + W, -1).reverse(),
            pt(cx - dir * 5 * o, y0 + W + 6 * o), pt(ex, y0 + W + 6 * o),
            pt(foldX, y0 + W), pt(foldX, y0),
        ];
        // The two diagonal edges closing this polygon at the foldX ends of the
        // horizontal slits ((foldX,y0)-(ex,y0-6o) and (ex,y0+W+6o)-(foldX,y0+W))
        // are artificial panel boundaries: the board is continuous there and
        // Pacdora/DXF draw no line. Without this the result builder turned them
        // into small near-vertical cut lines at the end of all four slits.
        const bends = [
            { a: pt(foldX, y0), b: pt(ex, y0 - 6 * o) },
            { a: pt(ex, y0 + W + 6 * o), b: pt(foldX, y0 + W) },
        ];
        // Base-edge extensions (local y=50.6/151.2, x=70.1..120.2 and 322.8..372.9) are
        // cuts on the DXF cuts layer and blue cuts on Pacdora, not creases. They end 0.5
        // short of the base creases x=120.7/322.3, so the gusset notch cut above/below
        // them stays separated from the base crease.
        const slits = [
            { a: pt(cx - dir * o, y0), b: pt(foldX, y0) },
            { a: pt(cx - dir * o, y0 + W), b: pt(foldX, y0 + W) },
        ];
        // Inner wall corners are chamfered on the DXF (foldX,y0) -> (foldX-dir*3t,y0+t):
        // a rectangle drew a false vertical cut at ex and filled the corner notch.
        const innerWall = [
            pt(foldX, y0), pt(foldX - dir * 3 * o, y0 + o),
            pt(left ? ix : ix + inner, y0 + o), pt(left ? ix : ix + inner, y0 + W - o),
            pt(foldX - dir * 3 * o, y0 + W - o), pt(foldX, y0 + W),
        ];
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: left ? endWall : [...endWall].reverse(), hinge: hinge(pt(cx, y0), pt(cx, y0 + W)), slits, bends, parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...tray },
            { id: `inner-${name}`, name: `${Name} Inner Wall`, polygon: left ? innerWall : [...innerWall].reverse(), hinge: hinge(pt(foldX, y0), pt(foldX, y0 + W)), parentId: `wall-${name}`, foldAngle: 180, foldStage: STAGES.ends, ...tray },
            { id: `tab-${name}`, name: `${Name} End Flap`, polygon: rect(fx, y0 + o, endFlap, W - 2 * o), hinge: hinge(pt(left ? ix : ix + inner, y0 + o), pt(left ? ix : ix + inner, y0 + W - o)), parentId: `inner-${name}`, foldAngle: -90, foldStage: STAGES.ends, ...tray },
        );
    }
    // Sleeve band, beside the tray: back, top, front, bottom, glue flap.
    const sx = x0 + L + D + inner + endFlap + PART_GAP;
    // Pacdora sweep 2026-12-24: sleeve length L + 1.5 + t, height 2(W + D) + 22 + 3t.
    const length = f.outerLength;
    // DXF rows at t=0.5: back 52.1, top 102.6, front 52.6, bottom 102.6, glue 16 (total 325.9).
    const rows: [string, string, number][] = [
        ['sleeve-back', 'Sleeve Back', D + 1 + t],
        ['sleeve-top', 'Sleeve Top', W + 1.5 + t],
        ['sleeve-front', 'Sleeve Front', D + 1.75 + 0.5 * t],
        ['sleeve-bottom', 'Sleeve Bottom', W + 1.75 + 0.5 * t],
    ];
    // DXF layout: sleeve sits higher than the tray (its front/bottom fold is 2t above the
    // base top edge; sleeve top is 157.7 above the tray top at default, sheet height 359.5).
    // Starting it at y=0 dropped it a full panel row too low against Pacdora.
    let y = D - 2 * t - (rows[0][2] + rows[1][2] + rows[2][2]);
    rows.forEach(([id, name, h], i) => {
        panels.push({
            id, name, polygon: rect(sx, y, length, h),
            ...(i ? { hinge: hinge(pt(sx, y), pt(sx + length, y)), parentId: rows[i - 1][0], foldAngle: 90, foldStage: [i / 5, (i + 2) / 5] as [number, number] } : { foldAngle: 0 }),
            side: 'outside' as const, part: 'sleeve' as const,
        });
        y += h;
    });
    panels.push({
        id: 'sleeve-glue', name: 'Sleeve Glue Flap',
        polygon: flap(pt(sx, y), pt(sx + length, y), DOWN, f.glue, f.glue * Math.tan((f.glueAngle * Math.PI) / 180)),
        hinge: hinge(pt(sx, y), pt(sx + length, y)), parentId: 'sleeve-bottom', foldAngle: 90,
        side: 'inside', part: 'sleeve',
    });
    return panels;
}

/**
 * Gift sleeve box (Pacdora 128022, from its 200.6 × 110.6 × 51 mm sheet in 0.5 mm board): a tray with hollow
 * walls, sized crease to crease, and the sleeve that slides over it along the length, its top level with
 * the tray's floor on the sheet.
 */
export function giftSleevePanels(input: BoxParams): Panel[] {
    if (input.options?.sleeveFoodBox) return sleeveFoodPanels(input);
    const measured = isGiftSleeve128022(input);
    const params = giftSleeve128022Input(input);
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const hook: Hook = { arm: f.wing, length: f.hookLength, high: f.hookHeight, small: f.hookRadius, large: f.hookTopRadius, tip: f.slotRadius };
    const grade = giftSleeve128022Grade(params);
    // B, C and BE keep their selected caliper but share a 2 mm allowance
    // on the drawer, rim and sleeve return.
    const allowance = grade?.details.foldOffset ?? t;
    const tray = giftTray({ L, W, D, t: allowance, rim: f.shoulder, offset: f.foldOffset, hook, tab: f.tab, step: f.tabStep, endTab: f.endFlap, tabAngle: f.tabAngle }, measured, grade);
    const x0 = bounds(tray.map((p) => p.polygon)).maxX + PART_GAP;
    return [...tray, ...giftSleeve({ length: f.outerLength, width: f.outerWidth, height: f.outerHeight, t: allowance, glue: f.glue, glueAngle: f.glueAngle }, x0, (W - f.outerWidth) / 2)];
}

export function generateGiftSleeve(input: BoxParams): DielineResult {
    if (input.sleevePen36201107) {
        // Only the 2 mm mode allowances are recorded. The registered
        // sleeve drawing remains a preview until all five pieces are known.
        const { L, W, D, t } = dims(input);
        const plain = { ...input, sleevePen36201107: undefined, sleevePenMode: undefined };
        if (Math.abs(t - 2) > 1e-6) return { ...generateGiftSleeve(plain), sizes: undefined };
        const inside = input.sleevePenMode === 'inside', outside = input.sleevePenMode === 'outer';
        const delta = (i: number, o: number) => inside ? i : outside ? -o : 0;
        const size = (length: number, width: number, depth: number) =>
            ({ length: round(length), width: round(width), depth: round(depth) });
        const knife = size(L + delta(4.3, 3.3), W + delta(4.3, 0.8), D + delta(2.15, 0.8));
        const preview = generateGiftSleeve({ ...plain, ...knife, thickness: t, unit: 'mm' });
        return { ...preview, sizes: {
            knife, inner: size(knife.length - 4.3, knife.width - 4.3, knife.depth - 2.15),
            outer: size(knife.length + 3.3, knife.width + 0.8, knife.depth + 0.8),
            foldOffset: resolveFlaps(plain).foldOffset,
        } };
    }
    if (input.options?.sleeveFoodBox) {
        const { L, W, D, t } = dims(input);
        const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
        return buildDielineResult(sleeveFoodPanels(input), {
            parts: ['sleeve', 'drawer'], combinedSheet: true, bleed: resolveFlaps(input).bleed,
            sizes: { inner: size(L, W, D), knife: size(L, W, D), outer: size(L + 2 + t, W + 1 + 2 * t + t, D + 1 + 2 * t + t), foldOffset: round(t) },
        });
    }
    const measured = isGiftSleeve128022(input);
    const params = giftSleeve128022Input(input);
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    const result = buildDielineResult(giftSleevePanels(params), {
        parts: ['sleeve', 'drawer'],
        combinedSheet: true,
        // The measured print contours below already include their offsets.
        bleed: measured ? 0 : f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // As Pacdora gives them: 180 × 90 × 50.4 mm inside the tray, 203.5 × 113 × 53.4 mm outside the sleeve.
            inner: size(L - 2 * f.shoulder - t - 0.1, W - 2 * f.shoulder - t - 0.1, D - t - 0.1),
            knife: size(L, W, D),
            outer: size(f.outerLength + t - 0.1, f.outerWidth + t - 0.1, f.outerHeight + t - 0.1),
            foldOffset: round(measured ? f.foldOffset : t),
        },
    });
    if (!measured) return result;
    // Use the measured quadratic joins at the hook mouths and elliptical
    // rims. The sleeve's bleed stops before its glue flap.
    const grade = giftSleeve128022Grade(params);
    const row = grade ?? reference['128022'];
    const contours = svgPathToPolylines(row.bleed, { precise: true });
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const bleedPath = ['drawer', 'sleeve'].map((part, i) => {
        const panels = result.panels.filter(p => p.part === part);
        const { minX, minY } = bounds(panels.map(p => p.polygon));
        const { cutPath, creasePaths } = buildDielineResult(panels, { bleed: 0, safe: 0 });
        const outline = translate(contours[i].pts, -row.bleedMm, -row.bleedMm);
        partPaths[part] = { cutPath, creasePaths, bleedPath: polygonToPath(translate(outline, -minX, -minY)) };
        return polygonToPath(outline);
    }).join(' ');
    if (!grade) result.previewTemplate = 128022;
    return { ...result, partPaths, dxfBleed: true, bleed: row.bleedMm, bleedPath };
}
