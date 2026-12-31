import type { Panel, Pt } from '../../../types/design';
import { arcPoints, pt } from '../geometry';

/**
 * Pacdora's wrap for a tall flip-top magnetic tray (36101109 and 36101101, read on 2026-12-30): in place of the cross, a
 * belt round the front and the two sides with a glue edge at each end, and the back wall apart on the same sheet, lying
 * upside down under the front. Every wall goes over the rim and down inside to the floor.
 *
 * Read at 1 and 2 mm board only. On other boards the notches between the linings follow the same rule, which is not checked.
 */
export type TallTray = { L: number; W: number; H: number; board: number };

/**
 * Higher than 100 mm and than half the mean of the two sides: this divides all sizes read at the two boxes. Crosses close to
 * it are 280 x 280 x 140, 261 x 282.7 x 127 and 360.6 x 198.6 x 102, belts 200 x 200 x 110, 271.4 x 182.9 x 134.6 and
 * 317.3 x 116.7 x 135.
 */
export const isTallTray = (L: number, W: number, H: number): boolean => H > 100 + 1e-4 && H > (L + W) / 4 + 1e-4;

/** The glue edges at the belt's ends: read up to 149.5 mm high and from 150. */
const endEdge = (H: number) => (H >= 150 - 1e-4 ? 25 : 20);
/** The feet under the floor: 20 mm, a quarter of the shortest side on a small box (17.55 on 70.2 mm). */
const feet = (L: number, W: number) => Math.min(20, L / 4, W / 4);
const GLUE = 5;
/** Between the belt's feet and the back wall's. */
const APART = 20;
const SLOPE = Math.tan(Math.PI / 18);
/** The small round between two feet. */
const NICK = 0.5;

const curve = (a: Pt, by: Pt, b: Pt, steps = 8): Pt[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
        const [t, u] = [i / steps, 1 - i / steps];
        return pt(u * u * a.x + 2 * u * t * by.x + t * t * b.x, u * u * a.y + 2 * u * t * by.y + t * t * b.y);
    });

export function tallTrayWrap({ L, W, H, board }: TallTray): Panel[] {
    const rim = board + 0.4;
    const wall = H + 0.6;
    const FOOT = feet(L, W);
    const deep = H - board - 0.15;
    const [front, side, end] = [L + 0.6, W + 0.3, endEdge(H)];
    /** Half a notch between two linings, from its middle out to the lining's straight side; `y` counts up from the wall's edge. */
    const round = Math.min(3, Math.max(0.5, board - 0.5));
    // A circle of this radius, drawn as two quadratic curves that meet on the rim's fold.
    const half = round + 0.5;
    const turn = Math.acos(round / half);
    const at = half * Math.sin(turn);
    const over = [pt(0, rim - 0.5), pt(half * Math.tan(turn / 2), rim - 0.5), pt(at, rim)];
    const under = [pt(at, rim), pt(half, rim + round - half * Math.tan(Math.PI / 4 - turn / 2)), pt(half, rim + round)];
    const notch = [...curve(over[0], over[1], over[2]), ...curve(under[0], under[1], under[2]).slice(1)];
    // A belt lining's right end is cut straight below the rim's fold, in Pacdora's own drawing.
    const straight = [...curve(over[0], over[1], over[2]), pt(half, rim + round)];
    const panel = (id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({ id, name, polygon, foldAngle: 0, side: 'outside', part: 'base', ...more });
    const fold = (x0: number, x1: number, y: number) => ({ a: pt(x0, y), b: pt(x1, y) });
    const box = (x0: number, x1: number, y0: number, y1: number) => [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];

    const panels: Panel[] = [];
    const faces = [['left', 'Left', side, 'front'], ['front', 'Front', front, ''], ['right', 'Right', side, 'front']] as const;
    let x = 0;
    faces.forEach(([key, name, width, on]) => {
        const [a, b] = [x, x + width];
        x = b;
        const joint = key === 'left' ? b : a;
        panels.push(panel(`base-${key}`, `Tray ${name}`, box(a, b, 0, wall), on ? { hinge: { a: pt(joint, 0), b: pt(joint, wall) }, parentId: `base-${on}`, foldAngle: 90 } : {}));
        panels.push(panel(`base-turnin-${key}`, `Tray Lining ${key}`, [
            pt(a, 0), ...notch.map((q) => pt(a + q.x, -q.y)), pt(a + half, -rim - deep), pt(b - half, -rim - deep), ...straight.map((q) => pt(b - q.x, -q.y)).reverse(), pt(b, 0),
        ], { hinge: fold(a, b, 0), parentId: `base-${key}`, foldAngle: 180, side: 'inside', creases: [fold(a + at, b - at, -rim)] }));
        const glue = [pt(a + half, -rim - deep), pt(b - half, -rim - deep), pt(b - half - GLUE, -rim - deep - GLUE), pt(a + half + GLUE, -rim - deep - GLUE)];
        panels.push(panel(`base-glue-${key}`, `Tray Glue edge ${key}`, glue, { hinge: fold(a + half, b - half, -rim - deep), parentId: `base-turnin-${key}`, foldAngle: -90, side: 'inside' }));
        // Mitred feet, glued under the floor.
        const nick = (at: number, way: 1 | -1) => arcPoints(pt(at, wall + NICK), NICK, -Math.PI / 2, -Math.PI / 2 + (way * Math.PI) / 4, 4);
        const foot = Math.min(FOOT, width / 2 - 1);
        const slant = NICK - NICK * Math.SQRT1_2;
        const reach = NICK * Math.SQRT1_2 + foot - slant;
        const leftEdge = key === 'left' ? [pt(a, wall), pt(a + foot, wall + foot)] : [...nick(a, 1), pt(a + reach, wall + foot)];
        const rightEdge = [...nick(b, -1), pt(b - reach, wall + foot)];
        panels.push(panel(`base-glue-under-${key}`, `Tray Foot ${key}`, [...leftEdge, ...rightEdge.reverse()], { hinge: fold(a, b, wall), parentId: `base-${key}`, foldAngle: 90 }));
    });

    // The belt's ends go round onto the back wall.
    for (const [key, on, edge, way] of [['back-left', 'left', 0, -1], ['back-right', 'right', x, 1]] as const) {
        const to = (dx: number, y: number) => pt(edge + way * dx, y);
        const name = `Tray Glue edge ${key.replace('-', ' ')}`;
        panels.push(panel(`base-glue-${key}`, name, [to(0, 0), to(0, wall), to(end, wall - end * SLOPE), to(end, 0)], { hinge: { a: to(0, 0), b: to(0, wall) }, parentId: `base-${on}`, foldAngle: 90 }));
        const top = -deep;
        panels.push(panel(`base-glue-lining-${key}`, `${name} lining`, [to(0, 0), ...notch.map((q) => to(q.x, -q.y)), to(half, top), to(end, top), to(end, 0)], {
            hinge: { a: to(0, 0), b: to(end, 0) }, parentId: `base-glue-${key}`, foldAngle: 180, side: 'inside', creases: [{ a: to(at, -rim), b: to(end, -rim) }],
        }));
    }

    // The back wall: a root of its own.
    const [a, b] = [side + 0.5, side + front - 0.5];
    const y = wall + FOOT + APART + FOOT;
    const [edge, inner] = [y + wall, y + wall + rim];
    const [overs, unders] = [curve(over[0], over[1], over[2]), curve(under[0], under[1], under[2])];
    panels.push(
        panel('back-strip', 'Tray Back', box(a, b, y, edge)),
        panel('base-glue-under-back', 'Tray Foot back', [pt(a, y), pt(b, y), pt(b - FOOT, y - FOOT), pt(a + FOOT, y - FOOT)], { hinge: fold(a, b, y), parentId: 'back-strip', foldAngle: 90 }),
        panel('back-strip-rim', 'Tray Back rim', [pt(a, edge), pt(b, edge), ...overs.map((q) => pt(b - q.x, edge + q.y)), ...overs.map((q) => pt(a + q.x, edge + q.y)).reverse()], {
            hinge: fold(a, b, edge), parentId: 'back-strip', foldAngle: 90, side: 'inside',
        }),
        panel('back-strip-turnin', 'Tray Lining back', [...unders.map((q) => pt(b - q.x, edge + q.y)), pt(b - half, inner + deep), pt(a + half, inner + deep), ...unders.map((q) => pt(a + q.x, edge + q.y)).reverse()], {
            hinge: fold(a + at, b - at, inner), parentId: 'back-strip-rim', foldAngle: 90, side: 'inside',
        }),
        panel('base-glue-back', 'Tray Glue edge back', [pt(a + half, inner + deep), pt(b - half, inner + deep), pt(b - half - GLUE, inner + deep + GLUE), pt(a + half + GLUE, inner + deep + GLUE)], {
            hinge: fold(a + half, b - half, inner + deep), parentId: 'back-strip-turnin', foldAngle: -90, side: 'inside',
        }),
    );
    return panels;
}
