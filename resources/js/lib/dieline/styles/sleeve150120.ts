import type { DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints as arc, bounds, pt, rect, type Segment } from '../geometry';
import { hinge } from './parts';

/**
 * Pacdora 150120 "Sleeve Box (Tuck Front)": a tray with a lid and a front tuck, and the sleeve round it.
 *
 * Every rule was fitted on 30 December 2026 to Pacdora's own answers (die-line/knife, Manufacture dimensions): 52 sizes
 * and boards, a board sweep of 0.1 mm steps to 5 mm at 300 x 200 x 60 and sweeps of each direction
 * (fixtures/dielines/sleeve-150120.json). What a board adds depends on the board alone.
 */
/** What Pacdora adds for the board, mm. `D` matters under 30 mm only, where a thin board gets smaller rounds. */
export function sleeve150120Board(t: number, D: number) {
    const step = Math.floor(t / 0.75 + 1e-6) / 2;
    const r = t <= 1.5 + 1e-6 ? Math.floor(t * 20 + 1e-6) / 20 : Math.max(1.5, step);
    // The side wall's tab slots: their half depth.
    const slot = [[0.3, 0.25], [0.5, 0.5], [0.7, 0.75], [0.9, 1], [1.1, 1.5], [1.3, 1.75], [1.5, 2], [2.1, 2.5], [2.3, 3.25], [2.5, 3.5], [3.1, 4.5], [3.3, 4.75], [3.5, 5], [3.6, 5.25], [3.8, 5.5], [4, 5.75], [4.1, 6], [4.3, 6.25], [4.5, 6.5]]
        .find(([below]) => t < below - 1e-6)?.[1] ?? 7.5;
    const c = D < 30 && t < 0.7 - 1e-6 ? Math.min(slot, 0.5) : slot;
    const r1 = t >= 1.5 - 1e-6 ? step : Math.min(0.75, 2 * c - r);
    const back = Math.round(t * 3 + 1e-6) / 2;
    return {
        /** Round of the corner flaps' outer end, and of their end at the lid or the front. */
        r, r1, r2: t >= 1.5 - 1e-6 ? 1.5 * r1 : Math.abs(t - 0.9) < 0.05 ? 0.85 : Math.min(0.75, 2 * r1),
        c,
        /** From 0.9 mm a side wall folds over twice, with a rim between, and the slots are cut out of the base. */
        rim: t >= 0.9 - 1e-6,
        /** A flap beside a wall stands in by this. */
        side: t <= 1.5 + 1e-6 ? r : t,
        back, front: t < 2 - 1e-6 ? back : t,
        corner: t < 0.55 - 1e-6 ? 2 : t < 3 - 1e-6 ? 3 : 2 * r,
        slope: t <= 2 + 1e-6 ? Math.round(t * 10 + 1e-6) / 10 : r1,
        inner: 0.75 * Math.round(t * 2 + 1e-6),
        tabs: t < 1.6 - 1e-6 ? 1.5 : 2,
        tab: Math.round(t * 4 + 1e-6) / 4,
        /** Sleeve: the wide panels, the near side and the glued side. */
        wide: 3 * t + 2, near: 2 * t + 2, glued: 2 * t + (t < 0.6 - 1e-6 ? 1.5 : t < 4.2 - 1e-6 ? 1 : 0),
    };
}

export type Sleeve150120Flaps = {
    corner: number; lock: number; inner: number; lidSide: number; frontSide: number; band: number; glue: number; spacing: number;
};

/** K: Pacdora's side wall locks. */
export const sleeveLockCount = (W: number) => (W < 110 ? 1 : W < 350 ? 2 : 3);

/** Pacdora's Details at a size and board: [value, min, max], mm. */
export function sleeve150120Specs(L: number, W: number, D: number, t: number): Record<keyof Sleeve150120Flaps, [number, number, number]> {
    const b = sleeve150120Board(t, D), K = sleeveLockCount(W);
    const lock = K === 1 ? 2 * Math.round(W / 5) : Math.round(W / (2 * K + 1));
    const lidMax = Math.min(W / 2, Math.floor(2 * (D - t) + 1e-6) / 2);
    const cornerMax = Math.max(10, Math.floor(Math.min(W / 2, 2 * D) + 1e-6));
    const corner = Math.max(10, Math.min(Math.round(0.4 * W), Math.floor(2 * D + 1e-6)));
    const reach = D - b.front - b.r1, wide = Math.floor(W - corner + 1e-6);
    const frontMax = Math.max(1, Math.min(wide, reach));
    const round = W + D + b.wide + b.near;
    const least = (min: number, max: number) => Math.min(min, max);
    // The sleeve may be as long as the closed box, and its glue flap a millimetre short of the side it goes behind.
    const spare = 2 * t - (t < 1 - 1e-6 ? Math.round(12.5 * t - 1e-6) / 10 : Math.floor(t / 0.75 + 1e-6)), sleeveBack = D + b.glued;
    return {
        corner: [corner, Math.max(10, Math.round(W / 15)), cornerMax],
        lock: K === 1 ? [lock, Math.round(0.3 * W), Math.round(0.7 * W)] : [lock, Math.round(W / (3 * K)), Math.round((2 * W) / (3 * K))],
        inner: [D + b.tabs, D + b.tabs, D + b.tabs + 1],
        lidSide: [Math.min(lidMax, Math.round(lidMax)), least(t < 0.9 - 1e-6 ? 10 : 15, lidMax), lidMax],
        frontSide: [Math.min(frontMax, reach <= wide ? Math.floor(0.9 * reach + 1e-6) : Math.floor(Math.min(wide, 0.9 * reach) + 1e-6)), least(t < 0.7 - 1e-6 ? 5 : 10, frontMax), frontMax],
        band: [Math.max(20, Math.round((2 * L) / 3)), 20, Math.max(20, L + spare)],
        glue: [round < 125 ? 13 : round < 250 ? 16 : round < 300 ? 19 : round < 350 ? 25 : round < 400 ? 35 : 45, 10, sleeveBack - 1],
        spacing: [20, 10, 30],
    };
}

type Face = { id: string; name: string; polygon: Pt[]; parent?: string; hinge?: Segment; gaps?: Segment[]; slits?: Segment[]; holes?: Pt[][] };

const DEG = Math.PI / 180;
/** Straight pieces of a round: never more than 0.02 mm off it. */
const pieces = (r: number, turn: number) => Math.max(2, Math.ceil(Math.abs(turn) / (2 * Math.acos(Math.max(0, 1 - 0.02 / Math.max(r, 0.02))))));
const arcPoints = (centre: Pt, r: number, from: number, to: number) => arc(centre, r, from, to, pieces(r, to - from));

/** The tray and the sleeve by Pacdora's face names; `left` faces are the right ones turned over the tray's centre line. */
export function sleeve150120Faces(L: number, W: number, D: number, t: number, f: Sleeve150120Flaps): { faces: Record<string, Face>; trayWidth: number } {
    const b = sleeve150120Board(t, D);
    const { r, r1, r2, c } = b;
    const wall = 2 * c, side = D + (b.rim ? wall : 0);
    const cx = side + f.inner + L / 2;
    const xb = cx + L / 2, trayWidth = 2 * cx;
    const sleeveBack = D + b.glued, sleeveWide = W + b.wide, sleeveSide = D + b.near;
    // The sleeve's first wide panel ends where the tray's base does, but for the board.
    const y1 = sleeveBack + sleeveWide - (1.5 * t + 1), y0 = y1 - W;
    const flip = (p: Pt) => pt(2 * cx - p.x, p.y);
    const faces: Record<string, Face> = {};
    const over = (s: Segment) => ({ a: flip(s.a), b: flip(s.b) });
    const OTHER: Record<string, string> = { L: 'R', LL: 'RR' };
    const mirrored = (right: string, left: string, face: Omit<Face, 'id'>) => {
        faces[right] = { ...face, id: right, name: `${face.name} right` };
        faces[left] = {
            id: left, name: `${face.name} left`, polygon: face.polygon.map(flip).reverse(),
            parent: face.parent && (OTHER[face.parent] ?? face.parent), hinge: face.hinge && over(face.hinge), gaps: face.gaps?.map(over),
        };
    };

    // Base, with the lock tabs of the side walls cut into it.
    const count = sleeveLockCount(W), pitch = count === 1 ? 0 : 2 * f.lock, mid = (y0 + y1) / 2;
    const centres = Array.from({ length: count }, (_, i) => mid + (i - (count - 1) / 2) * pitch);
    const hl = f.lock / 2, tip = Math.max(0.5, hl - b.tab);
    const slits = b.rim ? [] : centres.flatMap((y) => [
        { a: pt(xb, y - hl), b: pt(xb - wall, y - tip) }, { a: pt(xb - wall, y - tip), b: pt(xb - wall, y + tip) }, { a: pt(xb - wall, y + tip), b: pt(xb, y + hl) },
    ]);
    const holes = b.rim ? centres.map((y) => {
        const q = Math.min(c, hl), x = xb - c;
        return [...arcPoints(pt(x, y - hl + q), q, -Math.PI, 0), ...arcPoints(pt(x, y + hl - q), q, 0, Math.PI)];
    }) : [];
    faces.H = { id: 'H', name: 'Base', polygon: rect(cx - L / 2, y0, L, W), slits: [...slits, ...slits.map(over)], holes: [...holes, ...holes.map((h) => h.map(flip).reverse())] };

    // Side walls: outer wall, a rim on a thick board, inner wall with the tabs.
    mirrored('L', 'R', { name: 'Side wall', polygon: rect(xb, y0, D, W), parent: 'H', hinge: hinge(pt(xb, y0), pt(xb, y1)),
        gaps: centres.map((y) => ({ a: pt(xb, y - (b.rim ? hl - Math.min(c, hl) : hl)), b: pt(xb, y + (b.rim ? hl - Math.min(c, hl) : hl)) })),
    });
    const x1 = xb + D, x2 = x1 + wall, x3 = (b.rim ? x2 : x1) + D - b.inner, x4 = (b.rim ? x2 : x1) + f.inner, s = b.slope;
    const root = b.rim ? hl - 0.5 : hl;
    const innerEdge = [
        pt(x3, y0 + s), ...centres.flatMap((y) => [pt(x3, y - root), pt(x4, y - tip), pt(x4, y + tip), pt(x3, y + root)]), pt(x3, y1 - s),
    ];
    if (b.rim) {
        mirrored('LL', 'RR', { name: 'Side rim', polygon: [pt(x1, y0), pt(x2, y0 + s), pt(x2, y1 - s), pt(x1, y1)], parent: 'L', hinge: hinge(pt(x1, y0), pt(x1, y1)) });
        mirrored('HL', 'HR', { name: 'Inner side wall', polygon: [...innerEdge], parent: 'LL', hinge: hinge(pt(x2, y0 + s), pt(x2, y1 - s)) });
        for (const id of ['HL', 'HR']) {
            const ends = [pt(x2, y1 - s), pt(x2, y0 + s)];
            faces[id].polygon = id === 'HL' ? [...faces[id].polygon, ...ends] : [...faces[id].polygon, ...[...ends].reverse().map(flip)];
        }
    } else {
        const ends = [pt(x2, y1 - s), pt(x1, y1), pt(x1, y0), pt(x2, y0 + s)];
        mirrored('HL', 'HR', { name: 'Inner side wall', polygon: [...innerEdge, ...ends], parent: 'L', hinge: hinge(pt(x1, y0), pt(x1, y1)) });
    }

    // Front wall (it carries the lid) and its corner flaps.
    const yf = y1 + D, xf = xb - b.side, n = b.corner;
    const footF = pt(xf + n, y1 + n), centreF = pt(xf + r, y1 + r);
    const angleF = Math.atan2(footF.y - centreF.y, footF.x - centreF.x), farF = Math.hypot(footF.x - centreF.x, footF.y - centreF.y);
    const touchF = angleF + Math.acos(Math.min(1, r / Math.max(r, farF)));
    const lidX = xb - wall;
    const rootF = arcPoints(centreF, r, -Math.PI / 2, -Math.PI);
    faces.FB = {
        id: 'FB', name: 'Front', parent: 'H', hinge: hinge(flip(pt(xf + r, y1)), pt(xf + r, y1)),
        polygon: (() => {
            const right = [pt(xb, y1), ...rootF, pt(xf, yf - r1), ...(lidX + r1 < xf ? [pt(lidX + r1, yf - r1)] : []), ...arcPoints(pt(lidX + r1, yf), r1, -Math.PI / 2, -Math.PI)];
            return [...right, ...right.map(flip).reverse()];
        })(),
    };
    mirrored('FBL', 'FBR', { name: 'Front corner flap', parent: 'FB', hinge: hinge(pt(xf, y1 + r), pt(xf, yf - r1)),
        polygon: [pt(xf, y1 + r), ...arcPoints(centreF, r, Math.PI, touchF), footF, pt(xf + f.corner, y1 + n), pt(xf + f.corner, yf - r1), pt(xf, yf - r1)],
    });

    // Back wall: the same corner, on the other side of the base.
    const xk = xb - b.back, top = y0 - D + 0.5 * Math.round(t * 2 + 1e-6);
    const footB = pt(xk + n, y0 - n), centreB = pt(xk + r, y0 - r);
    const touchB = 2 * Math.PI + Math.atan2(footB.y - centreB.y, footB.x - centreB.x) - Math.acos(Math.min(1, r / Math.max(r, Math.hypot(footB.x - centreB.x, footB.y - centreB.y))));
    const backRight = [pt(xk + r, y0), ...arcPoints(centreB, r, Math.PI / 2, Math.PI), pt(xk, top)];
    faces.HB = { id: 'HB', name: 'Back', parent: 'H', hinge: hinge(flip(pt(xk + r, y0)), pt(xk + r, y0)), polygon: [...backRight, ...backRight.map(flip).reverse()] };
    mirrored('HBL', 'HBR', { name: 'Back corner flap', parent: 'HB', hinge: hinge(pt(xk, top), pt(xk, y0 - r)),
        polygon: [pt(xk, y0 - r), ...arcPoints(centreB, r, Math.PI, touchB), footB, pt(xk + f.corner, y0 - n), pt(xk + f.corner, top), pt(xk, top)],
    });

    // Lid with its side flaps: 19 degrees at the front wall, 20 at the tuck.
    const lidEnd = yf + W + t, ears = Math.min(15, Math.round(W / 10), f.lidSide / 2);
    faces.F = { id: 'F', name: 'Lid', polygon: rect(2 * cx - lidX, yf, 2 * (lidX - cx), lidEnd - yf), parent: 'FB', hinge: hinge(pt(2 * cx - lidX, yf), pt(lidX, yf)) };
    const ear = (a: number) => {
        const [sin, cos] = [Math.sin(a * DEG), Math.cos(a * DEG)], x = r2 * (1 - sin);
        return { sin, cos, x, y: r2 * cos + (f.lidSide - (r2 + ears) * (1 - sin)) * Math.tan(a * DEG) };
    };
    const [near, away] = [ear(19), ear(20)], tipX = lidX + f.lidSide;
    mirrored('FL', 'FR', { name: 'Lid side flap', parent: 'F', hinge: hinge(pt(lidX, yf), pt(lidX, lidEnd)),
        polygon: [
            ...arcPoints(pt(lidX + r2, yf), r2, Math.PI, Math.PI / 2 + 19 * DEG),
            ...arcPoints(pt(tipX - ears, yf + near.y + ears * near.cos), ears, -Math.PI / 2 + 19 * DEG, 0),
            ...arcPoints(pt(tipX - ears, lidEnd - away.y - ears * away.cos), ears, 0, Math.PI / 2 - 20 * DEG),
            ...arcPoints(pt(lidX + r2, lidEnd), r2, -Math.PI / 2 - 20 * DEG, -Math.PI),
        ],
    });

    // Tuck front with its rounded side flaps.
    const e = b.front, yt = lidEnd + r1, bottom = lidEnd + D;
    const tuckRight = [pt(lidX, lidEnd), ...arcPoints(pt(lidX + r1, lidEnd), r1, Math.PI, Math.PI / 2), pt(xf, yt), pt(xf, bottom - e), pt(xf - e, bottom)];
    faces.FT = { id: 'FT', name: 'Front tuck', parent: 'F', hinge: hinge(pt(2 * cx - lidX, lidEnd), pt(lidX, lidEnd)), polygon: [...tuckRight, ...tuckRight.map(flip).reverse()] };
    const reach = f.frontSide, tuckRound = Math.min(Math.ceil(reach / 4 - 1e-6), Math.floor((D - e - r1) * 25 + 1e-6) / 100, reach);
    const oval = Math.max(0, D - tuckRound - r1 - e), steps = pieces(Math.max(reach, oval), Math.PI / 2);
    mirrored('FTL', 'FTR', { name: 'Front tuck side flap', parent: 'FT', hinge: hinge(pt(xf, yt), pt(xf, bottom - e)),
        polygon: [
            pt(xf, yt), ...arcPoints(pt(xf + reach - tuckRound, yt + tuckRound), tuckRound, -Math.PI / 2, 0),
            ...Array.from({ length: steps }, (_, i) => { const a = ((i + 1) / steps) * (Math.PI / 2); return pt(xf + reach * Math.cos(a), yt + tuckRound + oval * Math.sin(a)); }),
        ],
    });

    // Sleeve.
    const xs = trayWidth + f.spacing, xe = xs + f.band;
    const strip = (id: string, name: string, y: number, h: number, parent?: string, at = y): Face => ({ id, name, polygon: rect(xs, y, f.band, h), ...(parent ? { parent, hinge: hinge(pt(xs, at), pt(xe, at)) } : {}) });
    const [s1, s2] = [sleeveBack + sleeveWide, sleeveBack + sleeveWide + sleeveSide], s3 = s2 + sleeveWide;
    faces.TF = strip('TF', 'Sleeve bottom', sleeveBack, sleeveWide);
    faces.TFB = strip('TFB', 'Sleeve glued side', 0, sleeveBack, 'TF', sleeveBack);
    faces.TFT = strip('TFT', 'Sleeve side', s1, sleeveSide, 'TF');
    faces.TH = strip('TH', 'Sleeve top', s2, sleeveWide, 'TFT');
    const lean = Math.min(f.glue * Math.tan(15 * DEG), f.band / 2 - 0.5);
    faces.THT = { ...strip('THT', 'Sleeve glue flap', s3, f.glue, 'TH'), polygon: [pt(xs, s3), pt(xe, s3), pt(xe - lean, s3 + f.glue), pt(xs + lean, s3 + f.glue)] };
    return { faces, trayWidth };
}

/** The faces as panels: `meta` gives each its saved id, its fold and its place in the preview. */
export function sleeve150120Panels(faces: Record<string, Face>, meta: Record<string, Omit<Panel, 'polygon' | 'parentId'> & { parent?: string }>): Panel[] {
    return Object.entries(meta).flatMap(([key, { parent, ...panel }]): Panel[] => {
        const face = faces[key];
        if (!face) return [];
        const up = parent ?? face.parent;
        return [{
            ...panel, polygon: face.polygon,
            ...(up ? { parentId: meta[up].id, hinge: face.hinge } : {}),
            ...(up && face.gaps?.length ? { hingeGaps: face.gaps } : {}),
            ...(face.slits?.length ? { slits: face.slits } : {}), ...(face.holes?.length ? { holes: face.holes } : {}),
        }];
    });
}

/**
 * The overall size Pacdora's editor names for each piece (read by script at nine sizes and boards, 2026-12-31). The tray's
 * height is not its cut's: it runs from a full height H above the base, though the back wall is cut shorter, down to the
 * sheet's lowest edge (580.5 where the cut is 580, 583 on 3 mm board).
 */
export function sleeve150120Pieces(result: DielineResult, isSleeve: (panel: Panel) => boolean, base: string, H: number): NonNullable<DielineResult['editorPieces']> {
    const of = (sleeve: boolean) => bounds(result.panels.filter((panel) => isSleeve(panel) === sleeve).map((panel) => panel.polygon));
    const [tray, sleeve] = [of(false), of(true)];
    const top = bounds([result.panels.find((panel) => panel.id === base)!.polygon]).minY - H;
    return [
        { part: 'tray', x: tray.minX, y: top, width: tray.width, height: Math.max(tray.maxY, sleeve.maxY) - top },
        { part: 'sleeve', x: sleeve.minX, y: sleeve.minY, width: sleeve.width, height: sleeve.height },
    ];
}
