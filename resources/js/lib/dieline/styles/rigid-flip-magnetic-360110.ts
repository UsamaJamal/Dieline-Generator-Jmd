import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, pt, rect, round, toMm } from '../geometry';
import { buildDielineResult, type BuildOptions } from '../result';
import { circle } from './options';
import { dims, hinge } from './parts';
import { trayBoard } from './rigid-magnetic-gift';
import { sheetGrid } from './sheetGrid';

/**
 * Flip top magnetic gift box, from Pacdora's 360110 (its .ai sheets: 184 × 104 × 42 mm manufacture size, 2 mm
 * board; docs/pacdora-reverse-engineering/flip-top-magnetic-360110.md). A tray stands on the bottom of a cover
 * that goes round its back and over its top, and closes on its front with a pointed flap: one magnet in the
 * flap, one in the tray's front wall. The tray's wrap is a belt round the front and the two sides, with a strip
 * over the rim of the back wall, which stands against the cover's spine.
 *
 * Inputs are Pacdora's manufacture size: the tray's floor board (L × W) and its walls' height.
 */

const MAGNET_RADIUS = 7.5;
/** Walls up to this height have no room for the magnets (mm). */
const NO_MAGNET = 35;
/** The belt is this much longer than the board on every face (mm). */
const BELT = 0.7;
/** The paper over the board's edge is this much wider than the board (mm). */
const RIM = 0.1;
/** The cover's wrap turns in this far, its edge included on the straight sides (mm). */
const COVER_TURN = 20;
/** The cover's corners are cut at 45°, this far beyond the corner of the paper's edges (mm). */
const CORNER = 0.507;

export function flipMagnetic360110Sizes(params: BoxParams) {
    const { L, W, D: H, t } = dims(params);
    const own = Number(params.rigid?.boardThickness);
    const board = own > 0 ? toMm(own, params.unit) : t || 2;
    const face = W + 2 * board + 1;
    const flap = H + 1;
    // The flap's point: half the wall high (whole mm), less on low walls and on narrow boxes.
    const rise = Math.max(1, Math.min(Math.ceil(H / 2), H - 19, face / 2));
    const straight = flap - rise;
    return {
        board,
        rim: board + RIM,
        tray: { length: L, width: W, height: H },
        /** How far the tray's wrap turns down inside the walls. */
        turnIn: Math.min(L >= 200 ? 20 : 15, Math.floor(H / 2)),
        /** How far it goes under the floor. */
        under: Math.min(20, Math.round(Math.min(L, W) / 3)),
        strip: L - (board < 2 ? 2.3 : 3.3),
        cover: { length: L + Math.max(6, 2 * board), flap, rise, straight, top: face, spine: H + 2 * board + 1, bottom: face },
        magnets: H > NO_MAGNET,
        /** The flap's magnet: this far from its fold. */
        magnet: Math.max(17.5, Math.min(25, straight - MAGNET_RADIUS), Math.floor(straight / 2)),
    };
}
type Sizes = ReturnType<typeof flipMagnetic360110Sizes>;

const panelOf = (part: Panel['part'], id: string, name: string, polygon: Pt[], more: Partial<Panel> = {}): Panel => ({
    ...{ id, name, polygon, foldAngle: 0, side: 'outside', part },
    ...more,
});

/**
 * Half the notch between two of the belt's turn-ins, as [across, up from the rim's fold]: from its round bottom
 * out to the straight cut. Pacdora steps it with the board. `at` is where the turn-in's fold meets it.
 */
export function beltNotch(board: number, rim: number): { points: [number, number][]; at: number } {
    const wide = board < 2 ? 1.5 : 2;
    const round = (r: number, y: number, to: number) => Array.from({ length: 9 }, (_, i): [number, number] => {
        const a = (to * i) / 8;
        return [r * Math.sin(a), y - r * Math.cos(a)];
    });
    if (board < 1) {
        const [at, bottom] = [0.49, 0.29];
        const r = (at * at + (rim - bottom) ** 2) / (2 * (rim - bottom));
        return { points: [...round(r, bottom + r, Math.asin(at / r)), [wide, 1.3]], at };
    }
    const r = board < 2 ? 0.5 : board < 2.5 ? 1 : 1.5;
    // The sides run from the round towards this point.
    const aim = r > 1 ? 0.5 : 1;
    const far = Math.hypot(wide, aim);
    const to = Math.PI - Math.acos(r / far) - Math.atan2(wide, aim);
    const end: [number, number] = [r * Math.sin(to), 2 * r - r * Math.cos(to)];
    const at = end[0] + ((rim - end[1]) * (wide - end[0])) / (2 * r + aim - end[1]);
    return { points: [...round(r, 2 * r, to), [at, rim], [wide, 3 * r]], at };
}

/** The tray's wrap: round the front and the two sides, its ends on the back wall. */
function belt({ tray, rim, board, turnIn, under }: Sizes): Panel[] {
    const [w, l] = [tray.width + BELT, tray.length + BELT];
    const faces = [['back-left', 'back left', turnIn], ['left', 'left', w], ['front', 'front', l], ['right', 'right', w], ['back-right', 'back right', turnIn]] as const;
    const top = turnIn + rim;
    const bottom = top + tray.height + BELT;
    const notch = beltNotch(board, rim);
    const low = notch.points[0][1];
    const panels: Panel[] = [];
    let x = 0;
    faces.forEach(([key, name, width], i) => {
        const [a, b] = [x, x + width];
        x = b;
        const [first, last] = [i === 0, i === faces.length - 1];
        // The front is the root; the others hang on it, the ends on the sides.
        const joint = i < 2 ? { at: b, to: i === 0 ? 'left' : 'front' } : { at: a, to: i === 3 ? 'front' : 'right' };
        panels.push(panelOf('base', `base-${key}`, `Tray ${name}`, rect(a, top, width, bottom - top), key === 'front' ? {} : { hinge: hinge(pt(joint.at, top), pt(joint.at, bottom)), parentId: `base-${joint.to}`, foldAngle: 90 }));
        const left = first ? [pt(a, top), pt(a, 0)] : [pt(a, top), ...notch.points.map(([dx, up]) => pt(a + dx, top - up)), pt(a + notch.points[notch.points.length - 1][0], 0)];
        const right = last ? [pt(b, 0), pt(b, top)] : [pt(b - notch.points[notch.points.length - 1][0], 0), ...notch.points.map(([dx, up]) => pt(b - dx, top - up)).reverse(), pt(b, top)];
        panels.push(panelOf('base', `base-turnin-${key}`, `Tray turn-in ${name}`, [...left, ...right], {
            ...{ hinge: hinge(pt(a, top), pt(b, top)), parentId: `base-${key}`, foldAngle: 180, side: 'inside' },
            creases: [{ a: pt(first ? a : a + notch.at, turnIn), b: pt(last ? b : b - notch.at, turnIn) }],
            bends: [...(first ? [] : [{ a: pt(a, top - low), b: pt(a, top) }]), ...(last ? [] : [{ a: pt(b, top - low), b: pt(b, top) }])],
        }));
        // Under the floor, mitred from a little below the fold.
        const start = board / 4;
        const deep = Math.min(under, start + width / 2);
        const foot = first
            ? [pt(a, bottom), pt(b, bottom), pt(b, bottom + start), pt(a, bottom + start + width)]
            : last
              ? [pt(a, bottom), pt(b, bottom), pt(b, bottom + start + width), pt(a, bottom + start)]
              : [pt(a, bottom), pt(b, bottom), pt(b, bottom + start), pt(b - deep + start, bottom + deep), pt(a + deep - start, bottom + deep), pt(a, bottom + start)];
        panels.push(panelOf('base', `base-under-${key}`, `Tray glue edge ${name}`, foot, {
            ...{ hinge: hinge(pt(a, bottom), pt(b, bottom)), parentId: `base-${key}`, foldAngle: 90 },
            bends: [...(first ? [] : [{ a: pt(a, bottom), b: pt(a, bottom + start) }]), ...(last ? [] : [{ a: pt(b, bottom), b: pt(b, bottom + start) }])],
        }));
    });
    return panels;
}

/** The strip over the back wall's rim. */
function backStrip({ strip, rim, turnIn }: Sizes): Panel[] {
    const p = 'back-strip';
    const [a, b] = [turnIn, turnIn + rim];
    return [
        panelOf(p, p, 'Back strip', rect(0, b, strip, turnIn)),
        panelOf(p, `${p}-rim`, 'Back strip rim', rect(0, a, strip, rim), { hinge: hinge(pt(0, b), pt(strip, b)), parentId: p, foldAngle: 90 }),
        panelOf(p, `${p}-turnin`, 'Back strip turn-in', rect(0, 0, strip, turnIn), { hinge: hinge(pt(0, a), pt(strip, a)), parentId: `${p}-rim`, foldAngle: 90 }),
    ];
}

/** Four faces down a sheet, the first one pointed: `rise` is the point's height at half `width`. */
function pointed(part: 'lid' | 'lid-board' | 'lid-liner', name: string, width: number, flap: number, rise: number, [top, spine, bottom]: number[], more: Partial<Panel> = {}): Panel[] {
    const y = [flap, flap + top, flap + top + spine, flap + top + spine + bottom];
    const hung = (at: number, parent: string) => ({ hinge: hinge(pt(0, at), pt(width, at)), parentId: `${part}-${parent}`, foldAngle: 90 });
    return [
        panelOf(part, `${part}-bottom`, `${name}bottom`, rect(0, y[2], width, bottom)),
        panelOf(part, `${part}-spine`, `${name}spine`, rect(0, y[1], width, spine), hung(y[2], 'bottom')),
        panelOf(part, `${part}-top`, `${name}top`, rect(0, y[0], width, top), hung(y[1], 'spine')),
        panelOf(part, `${part}-flap`, `${name}front flap`, [pt(0, flap), pt(0, rise), pt(width / 2, 0), pt(width, rise), pt(width, flap)], { ...hung(y[0], 'top'), ...more }),
    ];
}

/** The cover's wrap: its board's faces, with turn-ins all round. */
function coverWrap({ cover, rim, board }: Sizes): Panel[] {
    const A = cover.length;
    const { flap, rise } = cover;
    const faces = pointed('lid', 'Cover ', A, flap, rise, [cover.top, cover.spine, cover.bottom]);
    const y = [rise, flap, flap + cover.top, flap + cover.top + cover.spine, flap + cover.top + cover.spine + cover.bottom];
    const wide = COVER_TURN + rim;
    const past = 2 * rim + CORNER;
    const flip = (q: Pt) => pt(A - q.x, q.y);
    const both = (id: string, name: string, parentId: string, polygon: Pt[], fold: [Pt, Pt], creases: [Pt, Pt][], bends: [Pt, Pt][] = []): Panel[] =>
        (['left', 'right'] as const).map((side) => {
            const m = side === 'left' ? (q: Pt) => q : flip;
            const seg = ([a, b]: [Pt, Pt]) => ({ a: m(a), b: m(b) });
            return panelOf('lid', `${id}-${side}`, `${name} ${side}`, polygon.map(m), { hinge: seg(fold), parentId, foldAngle: 180, side: 'inside', creases: creases.map(seg), bends: bends.map(seg) });
        });
    const sides = (['flap', 'top', 'spine', 'bottom'] as const).flatMap((key, i) => {
        const [a, b] = [y[i], y[i + 1]];
        const end = i === 3;
        const foot = end ? [pt(-wide, b + past - wide), pt(-past, b), pt(0, b + past)] : [pt(-wide, b)];
        const creases: [Pt, Pt][] = [[pt(-rim, a), pt(-rim, end ? b + past - rim : b)]];
        if (i > 0) creases.push([pt(-wide, a), pt(0, a)]);
        creases.push([pt(end ? -past : -wide, b), pt(0, b)]);
        if (end) creases.push([pt(0, b), pt(0, b + past)]);
        return both(`lid-turnin-${key}`, `Cover turn-in ${key}`, `lid-${key}`, [pt(0, a), pt(-wide, a), ...foot, pt(0, b)], [pt(0, a), pt(0, b)], creases);
    });
    // The point's own turn-ins: they start half a board's thickness from its shoulders, and their ends lean by twice
    // its slope, so they meet when folded in.
    const notch = board / 2;
    const slope = Math.atan2(rise, A / 2);
    const [along, out] = [pt(Math.cos(slope), -Math.sin(slope)), pt(-Math.sin(slope), -Math.cos(slope))];
    const from = (q: Pt, a: number, o: number) => pt(q.x + along.x * a + out.x * o, q.y + along.y * a + out.y * o);
    const [shoulder, peak] = [pt(0, rise), pt(A / 2, 0)];
    const edge = from(shoulder, 0, rim);
    const point = pt(A / 2, -rim / Math.cos(slope));
    const lean = Math.tan(slope);
    const [low, high] = [from(edge, notch, notch), from(point, -COVER_TURN * lean, COVER_TURN)];
    const roof = both('lid-turnin-flap-point', 'Cover turn-in point', 'lid-flap', [shoulder, edge, low, from(low, -(COVER_TURN - notch) * lean, COVER_TURN - notch), high, point, peak], [shoulder, peak], [[edge, point], [point, peak]]);
    const b = y[4];
    const foot = panelOf('lid', 'lid-turnin-end', 'Cover turn-in bottom', [pt(0, b), pt(0, b + past), pt(wide - past, b + wide), pt(A - wide + past, b + wide), pt(A, b + past), pt(A, b)], {
        ...{ hinge: hinge(pt(0, b), pt(A, b)), parentId: 'lid-bottom', foldAngle: 180, side: 'inside' },
        creases: [{ a: pt(0, b), b: pt(0, b + past) }, { a: pt(A, b), b: pt(A, b + past) }, { a: pt(0, b + rim), b: pt(A, b + rim) }],
    });
    // The rim's fold runs on over the corners.
    for (const panel of sides.filter((p) => p.id.startsWith('lid-turnin-bottom'))) {
        const m = panel.id.endsWith('left') ? (q: Pt) => q : flip;
        panel.creases!.push({ a: m(pt(rim - past, b + rim)), b: m(pt(0, b + rim)) });
    }
    return [...faces, ...sides, ...roof, foot];
}

/** The bleed round the printed sheets (mm). */
const BLEED = 3;

/**
 * The bleed as Pacdora draws it. The belt's is a plain rectangle: over the notches, and not on the edges glued under
 * the floor. The pointed papers' goes past the flap's notches, its corners moved along the sheet's two directions.
 */
export function flipMagnetic360110Bleed(panels: Panel[]): Pick<BuildOptions, 'bleedPolygon' | 'bleedExtra'> {
    const find = (id: string) => panels.find((p) => p.id === id)?.polygon ?? [];
    const belt = bounds(panels.filter((p) => p.part === 'base').map((p) => p.polygon));
    const middle = (poly: Pt[]) => (bounds([poly]).minX * 2 + bounds([poly]).width) / 2;
    const extra: Pt[][] = [];
    const [flap, floor] = [find('lid-liner-flap'), find('lid-liner-bottom')];
    if (flap.length && floor.length) {
        const [a, b] = [bounds([flap]), bounds([floor])];
        const end = b.minY + b.height + BLEED;
        extra.push([pt(a.minX - BLEED, end), pt(a.minX - BLEED, flap[1].y - BLEED), pt(flap[2].x, a.minY - BLEED), pt(a.minX + a.width + BLEED, flap[1].y - BLEED), pt(a.minX + a.width + BLEED, end)]);
    }
    const [roof, side, end] = [find('lid-turnin-flap-point-left'), find('lid-turnin-flap-left'), find('lid-turnin-end')];
    if (roof.length && side.length && end.length) {
        const foot = bounds([end]);
        const outer = bounds([find('lid-turnin-bottom-left')]);
        // The chamfer at the foot: its two ends.
        const chamfer = [pt(end[2].x, foot.minY + foot.height), pt(outer.minX, find('lid-turnin-bottom-left')[2].y)];
        const peak = roof[5];
        const left = [
            ...chamfer.map((q) => pt(q.x - BLEED, q.y + BLEED)),
            ...[side[1], roof[3]].map((q) => pt(q.x - BLEED, q.y - BLEED)),
            pt(roof[4].x + BLEED, roof[4].y - BLEED),
        ];
        extra.push([...left, pt(peak.x, peak.y - 2 * BLEED), ...left.map((q) => pt(2 * peak.x - q.x, q.y)).reverse()]);
    }
    return {
        bleedPolygon: (panel) => {
            const b = bounds([panel.polygon]);
            if (panel.id.startsWith('base-turnin-')) return rect(b.minX, belt.minY, b.width, b.height);
            if (panel.id.startsWith('base-under-')) return rect(b.minX, b.minY - 1, b.width, 1);
            if (panel.id === 'lid-liner-flap') return [panel.polygon[0], panel.polygon[1], panel.polygon[3], panel.polygon[4]];
            // Within the outline above.
            if (panel.id.startsWith('lid-turnin-flap-point-')) return rect(middle(panel.polygon) - 1, find('lid-flap')[0].y - 1, 2, 1);
            return panel.polygon;
        },
        bleedExtra: extra,
    };
}

export function generateRigidFlipMagnetic360110(params: BoxParams): DielineResult {
    const sizes = flipMagnetic360110Sizes(params);
    const { board, tray, cover } = sizes;
    const { length: L, width: W, height: H } = tray;
    const seat = sizes.magnets ? [circle(L / 2, W + H / 2, MAGNET_RADIUS)] : [];
    // Its corners are cut right out.
    const trayBoards = trayBoard({ tray, board, plain: { ear: 0 } })
        .filter((p) => !p.id.includes('-corner-'))
        .map((p) => (p.id === 'base-board-front' && seat.length ? { ...p, holes: seat } : p));
    const coverBoards = pointed('lid-board', 'Cover board ', cover.length, cover.flap, cover.rise, [cover.top, cover.spine, cover.bottom], sizes.magnets ? { holes: [circle(cover.length / 2, cover.flap - sizes.magnet, MAGNET_RADIUS)] } : {});
    // The inside paper stops a board's thickness short of the cover's edges, two at the point.
    const inside = cover.length - 2 * board;
    const slope = cover.rise / (cover.length / 2);
    const point = slope * (inside / 2);
    const paper = pointed('lid-liner', 'Cover lining ', inside, cover.straight - 2 * board + point, point, [W + 1, H + 1, W + 1 + board]);

    const { panels, labels } = sheetGrid([
        [['Hard board paper of interior box', trayBoards], ['Wrapping paper of interior box', belt(sizes)], ['Back - Wrapping paper of interior box', backStrip(sizes)]],
        [['Hard board paper of cover box', coverBoards], ['Inside - Wrapping paper of cover box', paper], ['Outside - Wrapping paper of cover box', coverWrap(sizes)]],
    ]);
    const piece = (part: ChipboardPiece['part'], name: string, width: number, height: number): ChipboardPiece => ({ part, name, width: round(width, 1), height: round(height, 1), quantity: 1 });
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    return {
        ...buildDielineResult(panels, {
            parts: ['base-board', 'base', 'back-strip', 'lid-board', 'lid-liner', 'lid'],
            combinedSheet: true,
            sheetLabels: labels,
            ...flipMagnetic360110Bleed(panels),
            sizes: { inner: size(L - 2 * board, W - 2 * board, H - board), knife: size(L, W, H), outer: size(cover.length + 0.3, W + 2 * board + 1.3, H + 2 * board + 1.3), foldOffset: 0 },
        }),
        chipboard: [
            piece('base-board', 'Tray board (one piece, V-grooved)', L + 2 * H, W + 2 * H),
            piece('lid-board', 'Cover board (one piece, V-grooved)', cover.length, cover.flap + cover.top + cover.spine + cover.bottom),
        ],
    };
}
