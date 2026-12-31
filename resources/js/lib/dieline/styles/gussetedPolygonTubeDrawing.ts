import type { Pt } from '@/types/design';
import { glueStep } from '../pacdoraSteps';

/**
 * Pacdora 181230, "Gusseted polygonal tube box with integrated lid": the size rules and the lines.
 * Every number is read off Pacdora's own page (docs/pacdora-reverse-engineering/gusseted-polygon-tube-181230.md).
 *
 * The box is a regular prism of `sides` walls. `L` is the way from a wall to the middle of its floor (the polygon's
 * inner radius), so a wall is 2 L tan(180 / sides) wide. Along the top each wall carries a square of board L high that
 * closes on the middle of the lid, with one slanting crease that folds its spare corner away (the gusset). Along the
 * bottom one wall carries the whole floor and the others a dust flap each.
 */

const DEG = Math.PI / 180;
const at = (x: number, y: number): Pt => ({ x, y });

/** What the board changes. */
export type GussetedPolygonTubeBoard = {
    t: number;
    /** How much narrower the last wall is: it closes the ring over the glue flap. */
    last: number;
    bleedMm: number;
};

export type GussetedPolygonTubeRules = {
    L: number; H: number; sides: number;
    /** Half a corner's turn, in radians: also how far a dust flap's ends lean in. */
    half: number;
    /** A wall's width, crease to crease. */
    side: number;
    glue: number; glueAngle: number; lidGlueAngle: number;
    dust: number;
};

/** A wall's width for the way from wall to middle. */
export const polygonTubeSide = (L: number, sides: number) => 2 * L * Math.tan(Math.PI / sides);

export const POLYGON_TUBE_SIDES = { base: 5, min: 3, max: 9 } as const;

/**
 * The deepest dust flap: its lean goes in by less than two fifths of L. In whole millimetres and never the full one:
 * with four sides L 60 allows 23, 62.5 allows 24, 65 allows 25, 100 allows 39 and 500 allows 199.
 */
export const polygonTubeDustMax = (L: number, sides: number) => Math.ceil(0.4 * L / Math.tan(Math.PI / sides) - 1e-9) - 1;

/**
 * The dust flap a box has when nobody set one: its lean goes in by a third of L, down to the whole millimetre, 10 at least
 * unless the box takes less (8 at L 15). Read at 24 lengths from 15 to 1000. Pacdora fixes the flaps the moment the number of sides is
 * changed, so another number of sides keeps the five-sided box's flap, up to what it allows (60: 27 deep, 13 with three sides).
 */
export function polygonTubeDust(L: number, sides: number) {
    const five = Math.floor(L / 3 / Math.tan(Math.PI / POLYGON_TUBE_SIDES.base) + 1e-9);
    return Math.min(Math.max(10, five), polygonTubeDustMax(L, POLYGON_TUBE_SIDES.base), polygonTubeDustMax(L, sides));
}

/**
 * The glue flap's own width: the steps Pacdora takes by half the way round the walls as drawn, the last one's shortfall taken
 * off (on 0.5 mm: 13 at L 34.47 and 16 at 34.49, 19 at 82.65 and 25 at 82.67), of the five-sided box as the dust flap is.
 */
export const polygonTubeGlue = (L: number, board: Pick<GussetedPolygonTubeBoard, 'last'>) =>
    glueStep((polygonTubeSide(L, POLYGON_TUBE_SIDES.base) * POLYGON_TUBE_SIDES.base - board.last) / 2);

/** The widest glue flap: 1 mm short of the last wall it lies on (85.69 at L 60, 15.82 at L 15 with six sides). */
export const polygonTubeGlueMax = (L: number, sides: number, board: Pick<GussetedPolygonTubeBoard, 'last'>) => polygonTubeSide(L, sides) - board.last - 1;

/**
 * The steepest end of a glue flap: 45 degrees, or less where its two ends would come within 2 mm of each other. `reach` is the
 * height for the flap beside the wall, the length for the one beside the lid (35.71 at height 25 and 16 wide, 7.64 at 85.69 wide;
 * 18.7 at length 60 and 85.69 wide). On a low, wide box the usual 15 degrees come down to it too (200 x 25).
 */
export const polygonTubeGlueAngleMax = (reach: number, glue: number) => Math.min(45, Math.atan((reach - 2) / 2 / glue) / DEG);

export function gussetedPolygonTubeRules(L: number, H: number, board: GussetedPolygonTubeBoard, sides: number = POLYGON_TUBE_SIDES.base): GussetedPolygonTubeRules {
    const glue = Math.min(polygonTubeGlue(L, board), polygonTubeGlueMax(L, sides, board));
    return {
        L, H, sides, half: Math.PI / sides, side: polygonTubeSide(L, sides),
        glue, glueAngle: Math.min(15, polygonTubeGlueAngleMax(H, glue)), lidGlueAngle: Math.min(15, polygonTubeGlueAngleMax(L, glue)),
        dust: polygonTubeDust(L, sides),
    };
}

/**
 * The three-sided floor's corners (right end, tip, left end) to the last digit, by Pacdora's own sums in its own order; do not
 * tidy them. The floor starts half a wall left of its wall's middle and is turned about its own middle by 120 degrees, each
 * corner from the drawn one before it; its right end is where the last wall's dust flap ends, walked from that wall's right
 * crease. All 90 numbers of the 15 floors read on the page come out equal.
 */
export function triangleFloor({ L, H, side, glue, dust }: GussetedPolygonTubeRules, { last }: Pick<GussetedPolygonTubeBoard, 'last'>): [Pt, Pt, Pt] {
    // The page draws the glue flap in whole hundredths, one held by its limit too.
    const middle = at(Math.round(glue * 100) / 100 + 1.5 * side, H + L + L), foot = H + L;
    const [cos, sin] = [Math.cos((2 * Math.PI) / 3), Math.sin((2 * Math.PI) / 3)];
    const turned = (p: Pt): Pt => {
        const [x, y] = [p.x - middle.x, p.y - middle.y];
        return at(middle.x + (x * cos - y * sin), middle.y + (x * sin + y * cos));
    };
    const tip = turned(turned(at(middle.x - side / 2, foot))), left = turned(tip);
    const wall = side - last, lean = dust / Math.tan(Math.PI / 6);
    return [at(middle.x + side / 2 + wall - lean - (wall - 2 * lean) - lean, foot), tip, left];
}

/**
 * Whether the print edge under a three-sided floor ends in a point. The tip has 60 degrees, exactly where Pacdora's print edge
 * changes from a point to a square end (1 + u.v against 0.5, `u` and `v` the ways of the two edges), so the last digit decides.
 */
export function triangleFloorPointed(rules: GussetedPolygonTubeRules, board: Pick<GussetedPolygonTubeBoard, 'last'>): boolean {
    const [right, tip, left] = triangleFloor(rules, board);
    const way = (a: Pt, b: Pt): Pt => {
        const [x, y] = [b.x - a.x, b.y - a.y], f = 1 / Math.sqrt(x * x + y * y);
        return at(x * f, y * f);
    };
    const [u, v] = [way(right, tip), way(tip, left)];
    return 1 + (u.x * v.x + u.y * v.y) >= 0.5;
}

type Line = { a: Pt; b: Pt };

export type GussetedPolygonTubeDrawing = {
    rules: GussetedPolygonTubeRules;
    width: number; height: number;
    /** Every cut once: the sheet's edge from the floor round to the floor again, and the floor's own edge. */
    cut: Pt[][];
    /** The page's own closed run: an edge that a dust flap shares with the floor is gone along twice. */
    run: Pt[];
    /** The same without the glue flaps, which carry no print. */
    printed: Pt[];
    creases: Line[];
    /** The wall that carries the floor, counted from the glue flap (0 first). */
    floorWall: number;
    faces: { walls: Pt[][]; lids: Pt[][]; gussets: Pt[][]; dusts: (Pt[] | null)[]; floor: Pt[]; glue: Pt[]; lidGlue: Pt[] };
};

export function gussetedPolygonTubeDrawing(rules: GussetedPolygonTubeRules, board: GussetedPolygonTubeBoard): GussetedPolygonTubeDrawing {
    const { L, H, sides, half, side, glue, dust } = rules;
    const foot = L + H;
    // The walls' creases, left to right; the last wall ends short.
    const X = Array.from({ length: sides + 1 }, (_, i) => glue + i * side - (i === sides ? board.last : 0));
    const floorWall = Math.floor(sides / 2);

    /* The floor: a regular polygon hanging on its wall, from the crease's right end round to its left end. */
    const floor: Pt[] = [at(X[floorWall + 1], foot)];
    for (let i = 1; i < sides - 1; i++) {
        const last = floor[i - 1];
        floor.push(at(last.x + side * Math.cos(2 * half * i), last.y + side * Math.sin(2 * half * i)));
    }
    floor.push(at(X[floorWall], foot));

    /*
     * The dust flaps: ends leaning in by half a corner. From six sides the floor stands over the flaps beside it: there
     * their near end is the floor's first edge, drawn on to the flap's full depth even where that edge is shorter.
     */
    const lean = dust * Math.tan(half), near = dust * Math.max(Math.tan(half), 1 / Math.tan(2 * half));
    const inset = (nearFloor: boolean) => (nearFloor && sides > 3 ? near : lean);
    const dusts = X.slice(0, sides).map((x, i): Pt[] | null => i === floorWall ? null : [
        at(x, foot), at(X[i + 1], foot),
        at(X[i + 1] - inset(i === floorWall - 1), foot + dust), at(x + inset(i === floorWall + 1), foot + dust),
    ]);

    /* The two glue flaps on the first wall's free edge: beside the lid and beside the wall. */
    const drop = (angle: number) => glue * Math.tan(angle * DEG);
    const [lidDrop, wallDrop] = [drop(rules.lidGlueAngle), drop(rules.glueAngle)];
    const lidGlue = [at(glue, 0), at(glue, L), at(0, L - lidDrop), at(0, lidDrop)];
    const wallGlue = [at(glue, L), at(glue, foot), at(0, foot - wallDrop), at(0, L + wallDrop)];

    /* Clockwise on the sheet: lid edge, last wall, dust flaps from the right, floor, the other dust flaps, glue flaps. */
    const flapRun = (from: number, to: number) => Array.from({ length: from - to }, (_, k) => dusts[from - 1 - k]!).flatMap(([a, b, c, d]) => [b, c, d, a]);
    const right = flapRun(sides, floorWall + 1), left = flapRun(floorWall, 0);
    const head = [at(glue, 0), at(X[sides], 0)];
    // With both ends square the two are one flap: Pacdora then draws no cut between them.
    const glueRun = lidDrop < 1e-9 && wallDrop < 1e-9 ? [at(0, foot), at(0, 0)] : [wallGlue[2], wallGlue[3], wallGlue[0], lidGlue[2], lidGlue[3]];
    const tidy = (points: Pt[]) => points.filter((q, i) => i === 0 || Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y) > 1e-6);
    const printed = tidy([...head, ...right, ...floor, ...left]);
    const run = [...printed, ...glueRun];
    let cut = [run];
    if (sides >= 6) {
        // The stretch of the floor's edge that is a flap's edge too is cut once, with the floor.
        const reach = Math.hypot(near, dust);
        const beyond = (points: Pt[]) => (reach > side + 1e-6 ? points : []);
        const [first, last] = [floor[1], floor[sides - 2]];
        cut = [[...beyond([last]), ...left.slice(1), ...glueRun, ...head, ...right.slice(0, -1), ...beyond([first])], floor];
        if (left.length) cut[0] = tidy(cut[0]);
    }

    /* Creases, and the faces between them. */
    const creases: Line[] = [];
    const walls: Pt[][] = [], lids: Pt[][] = [], gussets: Pt[][] = [];
    for (let i = 0; i < sides; i++) {
        const [x, e] = [X[i], X[i + 1]], middle = x + side / 2;
        creases.push({ a: at(x, 0), b: at(x, L) }, { a: at(x, L), b: at(x, foot) }, { a: at(x, L), b: at(e, L) }, { a: at(x, foot), b: at(e, foot) }, { a: at(x, L), b: at(middle, 0) });
        walls.push([at(x, L), at(e, L), at(e, foot), at(x, foot)]);
        lids.push([at(x, L), at(middle, 0), at(e, 0), at(e, L)]);
        gussets.push([at(x, L), at(x, 0), at(middle, 0)]);
    }
    return {
        rules, width: X[sides], height: Math.max(...run.map((q) => q.y)), cut, run, printed, creases, floorWall,
        faces: { walls, lids, gussets, dusts, floor, glue: wallGlue, lidGlue },
    };
}
