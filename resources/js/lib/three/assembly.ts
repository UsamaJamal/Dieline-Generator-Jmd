import { Quaternion, Vector3 } from 'three';
import type { BoxStyle, DielineResult } from '../../types/design';
import { extractPart } from '../dieline';
import { bounds } from '../dieline/geometry';
import { SHOULDER_WRAP_WALL } from '../dieline/styles/rigid-shoulder';
import { foldedBounds, restingTurn } from './foldShape';
import { styleOrientation, toWorld } from './foldTree';

/**
 * How the 3D view puts a box together (Dev 3). Each piece is one dieline (a whole folding
 * box, or one part of a rigid box), folded by `fold` (0 = flat, 1 = folded), turned by
 * `orientation` and moved to `position` (world mm, Y up, box centred on the origin, on the
 * ground at y = 0). `key` matches the editor's texture surfaces.
 */
export type AssemblyPiece = {
    key: string;
    result: DielineResult;
    fold: number;
    orientation: Quaternion;
    position: [number, number, number];
    /** Optional material thickness in millimetres for assemblies with layered materials. */
    thickness?: number;
    /** Texture surface to paint it with, when that is not its own `key` (a part of a combined sheet: 'main'). */
    surface?: string;
    /** Optional hinge rotation applied around a world pivot (e.g. rigid book cover or magnetic lid). */
    hingeRotation?: {
        pivot: [number, number, number];
        axis: [number, number, number];
        angle: number;
    };
};

/** Extra height the lid rises when the box is fully open, on top of its own depth (mm). */
export const LID_LIFT_EXTRA = 40;

/** Maximum opening angle (degrees) for hinged rigid lids (book & magnetic styles). */
export const BOOK_OPEN_DEG = 115;
export const MAGNETIC_OPEN_DEG = 105;

const partCache = new WeakMap<DielineResult, Map<string, DielineResult>>();

/** Caches part extraction per DielineResult so 60fps open/close animation never re-runs Clipper. */
function cachedPart(result: DielineResult, part: string): DielineResult {
    let byPart = partCache.get(result);
    if (!byPart) {
        byPart = new Map();
        partCache.set(result, byPart);
    }
    let extracted = byPart.get(part);
    if (!extracted) {
        extracted = extractPart(result, part);
        byPart.set(part, extracted);
    }
    return extracted;
}

function centred(result: DielineResult, orientation: Quaternion, floor: number): [number, number, number] {
    const box = foldedBounds(result.panels, 1, orientation);
    const c = box.getCenter(new Vector3());
    return [-c.x, floor - box.min.y, -c.z];
}

/**
 * @param progress the Open / Close slider: folding boxes fold with it; rigid boxes are always
 *                 assembled and the slider animates the lid/drawer (1 = closed, 0 = open).
 * @param board    board thickness in mm (panels are extruded outwards by it).
 */
export function buildAssembly(style: BoxStyle | undefined, result: DielineResult, progress: number, board: number): AssemblyPiece[] {
    const p = Math.max(0, Math.min(1, progress));

    if (!result.parts?.length) {
        // A box that bends (a pillow box) rests on the middle of its bowed face, whatever its bulge.
        const orientation = styleOrientation(style).multiply(restingTurn(result.panels, p));
        const floor = result.foldPlane === 'center' ? board / 2 : board;
        return [{ key: 'main', result, fold: p, orientation, position: centred(result, orientation, floor) }];
    }

    const none = new Quaternion();
    const pieces: AssemblyPiece[] = [];

    // Dev 1's rigid styles (Sprint 3): built from their real dielines (lib/dieline/styles/rigid-extra.ts).
    if (style === 'rigid-drawer' && result.parts.includes('drawer') && result.parts.includes('sleeve')) {
        return drawerAssembly(result, p, board);
    }
    if (style === 'rigid-shoulder' && result.parts.includes('sleeve-a') && result.parts.includes('lid')) {
        return shoulderAssembly(result, p, board);
    }
    if (style === 'rigid-book' && result.parts.includes('lid') && result.parts.includes('base')) {
        return bookAssembly(result, p, board);
    }
    if (style === 'rigid-magnetic' && result.parts.includes('lid') && result.parts.includes('base')) {
        return magneticAssembly(result, p, board);
    }
    if (style === 'rigid-lid-base' && result.parts.includes('lid') && result.parts.includes('base')) {
        return telescopicAssembly(result, p, board);
    }
    if (style === 'drawer' && result.parts.includes('drawer') && result.parts.includes('sleeve')) {
        return foldingDrawerAssembly(result, p, board);
    }

    // Generic drawer: the sleeve stays fixed while its tray slides out as progress -> 0.
    if (style === 'rigid-drawer' || (result.parts.includes('sleeve') && (result.parts.includes('drawer') || result.parts.includes('tray')))) {
        const sleeve = cachedPart(result, 'sleeve');
        const sleeveBounds = foldedBounds(sleeve.panels, 1, none);
        const sleeveDepth = sleeveBounds.max.z - sleeveBounds.min.z;
        const sleevePos = centred(sleeve, none, board);
        pieces.push({ key: 'sleeve', result: sleeve, fold: 1, orientation: none, position: sleevePos });

        const drawerKey = result.parts.includes('drawer') ? 'drawer' : 'tray';
        const drawer = cachedPart(result, drawerKey);
        const drawerBasePos = centred(drawer, none, board + 0.5);
        const slideZ = (1 - p) * sleeveDepth * 0.78;
        pieces.push({
            key: drawerKey,
            result: drawer,
            fold: 1,
            orientation: none,
            position: [drawerBasePos[0], drawerBasePos[1], drawerBasePos[2] + slideZ],
        });

        if (result.parts.includes('liner')) {
            const liner = cachedPart(result, 'liner');
            const linerPos = centred(liner, none, board + 0.8);
            pieces.push({
                key: 'liner',
                result: liner,
                fold: 1,
                orientation: none,
                position: [linerPos[0], linerPos[1], linerPos[2] + slideZ],
            });
        }
        return pieces;
    }

    const base = cachedPart(result, 'base');
    const baseLocal = foldedBounds(base.panels, 1);
    const basePos = centred(base, none, board);
    const baseTop = basePos[1] + baseLocal.max.y;
    const baseWidth = baseLocal.max.x - baseLocal.min.x;
    const baseDepth = baseLocal.max.z - baseLocal.min.z;
    pieces.push({ key: 'base', result: base, fold: 1, orientation: none, position: basePos });

    if (result.parts.includes('tray') && style === 'rigid-shoulder') {
        const tray = cachedPart(result, 'tray');
        pieces.push({ key: 'tray', result: tray, fold: 1, orientation: none, position: centred(tray, none, board + 0.3) });
    }

    if (result.parts.includes('liner')) {
        const liner = cachedPart(result, 'liner');
        // On the base floor (the floor panel's inner face is at y = board).
        pieces.push({ key: 'liner', result: liner, fold: 1, orientation: none, position: centred(liner, none, board + 0.3) });
    }

    if (result.parts.includes('lid')) {
        const lid = cachedPart(result, 'lid');
        // The lid wrap folds top-down; flip it over so the top faces up and the walls hang down.
        const flip = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
        const box = foldedBounds(lid.panels, 1, flip);
        const c = box.getCenter(new Vector3());
        const lidHeight = box.max.y - box.min.y;
        const closedPos: [number, number, number] = [-c.x, baseTop - box.max.y, -c.z];

        if (style === 'rigid-book') {
            // Book cover swings open around the left spine edge.
            const angle = ((1 - p) * BOOK_OPEN_DEG * Math.PI) / 180;
            pieces.push({
                key: 'lid',
                result: lid,
                fold: 1,
                orientation: flip,
                position: closedPos,
                hingeRotation: {
                    pivot: [-baseWidth / 2, baseTop, 0],
                    axis: [0, 0, 1],
                    angle,
                },
            });
        } else if (style === 'rigid-magnetic') {
            // Magnetic closure flap swings open around the back hinge edge.
            const angle = -(((1 - p) * MAGNETIC_OPEN_DEG * Math.PI) / 180);
            pieces.push({
                key: 'lid',
                result: lid,
                fold: 1,
                orientation: flip,
                position: closedPos,
                hingeRotation: {
                    pivot: [0, baseTop, -baseDepth / 2],
                    axis: [1, 0, 0],
                    angle,
                },
            });
        } else {
            const lift = (1 - p) * (lidHeight + LID_LIFT_EXTRA);
            // Closed: the inside of the lid top rests on the base rim.
            pieces.push({ key: 'lid', result: lid, fold: 1, orientation: flip, position: [closedPos[0], closedPos[1] + lift, closedPos[2]] });
        }
    }
    return pieces;
}

/** Keep the cover bottom and spine fixed while the top opens at its actual crease. */
function magneticAssembly(result: DielineResult, progress: number, board: number): AssemblyPiece[] {
    const none = new Quaternion();
    const surface = result.combinedSheet ? { surface: 'main' } : {};
    const part = (key: string) => sheetPart(result, key);
    const cover = part('lid');
    const top = cover.panels.find((panel) => panel.id === 'lid-top');
    const back = cover.panels.find((panel) => panel.id === 'lid-back');
    const bottom = cover.panels.find((panel) => panel.id === 'lid-bottom');
    if (!top || !back?.hinge || !bottom?.hinge) return [];

    // The side turn-ins cross the flap, top, spine and bottom creases. Split them at
    // those creases for 3D so each section follows the panel it is glued to.
    const flap = cover.panels.find((panel) => panel.id === 'lid-flap');
    const cuts = [flap?.hinge?.a.y, back.hinge.a.y, bottom.hinge.a.y];
    const clipY = (polygon: typeof top.polygon, edge: number, keepAbove: boolean) => {
        const inside = (y: number) => keepAbove ? y >= edge : y <= edge;
        return polygon.flatMap((point, index) => {
            const previous = polygon[(index + polygon.length - 1) % polygon.length];
            const a = inside(previous.y);
            const b = inside(point.y);
            const cross = () => {
                const t = (edge - previous.y) / (point.y - previous.y);
                return { x: previous.x + t * (point.x - previous.x), y: edge };
            };
            if (a && b) return [point];
            if (a && !b) return [cross()];
            if (!a && b) return [cross(), point];
            return [];
        });
    };
    const panels = cover.panels.flatMap((panel) => {
        if ((panel.id === 'lid-turnin-left' || panel.id === 'lid-turnin-right') && panel.hinge && cuts.every((cut) => cut !== undefined)) {
            const [a, b, c] = cuts as number[];
            const sections = [
                { parent: 'lid-flap', min: -Infinity, max: a },
                { parent: 'lid-top', min: a, max: b },
                { parent: 'lid-back', min: b, max: c },
                { parent: 'lid-bottom', min: c, max: Infinity },
            ];
            return sections.flatMap(({ parent, min, max }, index) => {
                let polygon = panel.polygon;
                if (Number.isFinite(min)) polygon = clipY(polygon, min, true);
                if (Number.isFinite(max)) polygon = clipY(polygon, max, false);
                if (polygon.length < 3) return [];
                const y0 = Math.min(...polygon.map((point) => point.y));
                const y1 = Math.max(...polygon.map((point) => point.y));
                return [{ ...panel, id: `${panel.id}-${index}`, parentId: parent, polygon, hinge: { a: { x: panel.hinge!.a.x, y: y0 }, b: { x: panel.hinge!.b.x, y: y1 } }, creases: undefined }];
            });
        }
        if (panel.id === 'lid-bottom') return { ...panel, parentId: undefined, hinge: undefined, foldAngle: 0 };
        if (panel.id === 'lid-back') return { ...panel, parentId: 'lid-bottom', hinge: bottom.hinge, foldAngle: 90 };
        if (panel.id === 'lid-top') return { ...panel, parentId: 'lid-back', hinge: back.hinge, foldAngle: 90 - (1 - progress) * MAGNETIC_OPEN_DEG };
        if (panel.id === 'lid-flap') return { ...panel, foldAngle: 90 * progress };
        return panel;
    });
    // The final two corners are inset turn-in points, so averaging vertices shifts
    // the cover away from the tray. The straight bottom panel ends at the first
    // outer corner after its rear hinge.
    const minX = Math.min(...bottom.polygon.map((point) => point.x));
    const maxX = Math.max(...bottom.polygon.map((point) => point.x));
    const rearY = bottom.hinge.a.y;
    const frontY = bottom.polygon[2].y;
    const coverPos: [number, number, number] = [(minX + maxX) / 2, board, -(rearY + frontY) / 2];
    const base = part('base');
    const baseFloor = 2 * board;
    const pieces: AssemblyPiece[] = [
        { key: 'base', ...surface, result: base, fold: 1, orientation: none, position: centred(base, none, baseFloor) },
    ];
    if (result.parts?.includes('liner')) {
        const liner = part('liner');
        pieces.push({ key: 'liner', ...surface, result: liner, fold: 1, orientation: none, position: centred(liner, none, baseFloor + 0.3) });
    }
    pieces.push({ key: 'lid', ...surface, result: { ...cover, panels }, fold: 1, orientation: none, position: coverPos });
    return pieces;
}

/**
 * Pacdora 161015 Telescopic 3D choreography (4 clean, collision-free steps):
 * - Step 1 (0 -> 0.45): Lid (left) and Base (right) stay separated on the ground and fold
 *   into their complete 3D tray shapes.
 * - Step 2 (0.45 -> 0.65): Still separated left/right, Lid lifts and flips 180° in its own lane.
 * - Step 3 (0.65 -> 0.82): Base slides to center; already-flipped Lid slides above Base at lidOpenPos.
 * - Step 4 (0.82 -> 1.0): Lid lowers straight down onto Base until fully closed.
 */
function telescopicAssembly(result: DielineResult, p: number, board: number): AssemblyPiece[] {
    const none = new Quaternion();
    const flipAxis = new Vector3(0, 0, 1);
    const flip = new Quaternion().setFromAxisAngle(flipAxis, -Math.PI);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const lerp3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t),
        lerp(a[2], b[2], t),
    ];
    const smooth = (t: number) => t * t * (3 - 2 * t);
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

    const STEP1_END = 0.45;
    const STEP2_END = 0.65;
    const STEP3_END = 0.82;
    const foldP = smooth(clamp01(p / STEP1_END));
    const flipP = smooth(clamp01((p - STEP1_END) / (STEP2_END - STEP1_END)));
    const alignP = smooth(clamp01((p - STEP2_END) / (STEP3_END - STEP2_END)));
    const closeP = smooth(clamp01((p - STEP3_END) / (1 - STEP3_END)));

    const base = cachedPart(result, 'base');
    const lid = cachedPart(result, 'lid');

    // Side-by-side ground layout (Lid on left, Base on right, 20 mm gap).
    const lidFlatBox = foldedBounds(lid.panels, 0, none);
    const baseFlatBox = foldedBounds(base.panels, 0, none);
    const lidFlatW = lidFlatBox.max.x - lidFlatBox.min.x;
    const baseFlatW = baseFlatBox.max.x - baseFlatBox.min.x;
    const gap = 20;
    const totalW = lidFlatW + gap + baseFlatW;
    const lidFlatC = lidFlatBox.getCenter(new Vector3());
    const baseFlatC = baseFlatBox.getCenter(new Vector3());
    const lidGroundPos: [number, number, number] = [-totalW / 2 + lidFlatW / 2 - lidFlatC.x, board - lidFlatBox.min.y, -lidFlatC.z];
    const baseGroundPos: [number, number, number] = [totalW / 2 - baseFlatW / 2 - baseFlatC.x, board - baseFlatBox.min.y, -baseFlatC.z];

    // Closed 3D positions.
    const baseLocal = foldedBounds(base.panels, 1, none);
    const baseClosedPos = centred(base, none, board);
    const baseTop = baseClosedPos[1] + baseLocal.max.y;

    const lidBox = foldedBounds(lid.panels, 1, flip);
    const lidC = lidBox.getCenter(new Vector3());
    const lidHeight = lidBox.max.y - lidBox.min.y;
    const lidClosedPos: [number, number, number] = [-lidC.x, baseTop - lidBox.max.y, -lidC.z];
    const lidOpenPos: [number, number, number] = [lidClosedPos[0], lidClosedPos[1] + lidHeight + LID_LIFT_EXTRA, lidClosedPos[2]];
    const lidFlippedLeftPos: [number, number, number] = [lidGroundPos[0], lidOpenPos[1], lidGroundPos[2]];

    let lidOri = none;
    let lidPos: [number, number, number];
    let basePos: [number, number, number];
    if (p <= STEP1_END) {
        lidOri = none;
        lidPos = lidGroundPos;
        basePos = baseGroundPos;
    } else if (p <= STEP2_END) {
        // Stand Lid vertically (-90°) and roll clockwise (-180° around Z) toward Base on the right.
        basePos = baseGroundPos;
        lidOri = new Quaternion().setFromAxisAngle(flipAxis, -Math.PI * flipP);
        const arcLift = Math.sin(flipP * Math.PI) * ((lidBox.max.x - lidBox.min.x) * 0.35);
        const linear = lerp3(lidGroundPos, lidFlippedLeftPos, flipP);
        lidPos = [linear[0], linear[1] + arcLift, linear[2]];
    } else if (p <= STEP3_END) {
        // Already flipped and high above Base: slide Base and Lid horizontally to center.
        basePos = lerp3(baseGroundPos, baseClosedPos, alignP);
        lidOri = flip;
        lidPos = lerp3(lidFlippedLeftPos, lidOpenPos, alignP);
    } else {
        basePos = baseClosedPos;
        lidOri = flip;
        lidPos = lerp3(lidOpenPos, lidClosedPos, closeP);
    }

    return [
        { key: 'base', result: base, fold: foldP, orientation: none, position: basePos },
        { key: 'lid', result: lid, fold: foldP, orientation: lidOri, position: lidPos },
    ];
}

/** Folding drawer box: slider share for folding the drawer, the sleeve, and sliding the sleeve on. */
export const DRAWER_STEPS = { trayEnd: 0.62, sleeveFold: [0.3, 0.66], slide: [0.68, 1] } as const;

/**
 * Folding drawer box, like the reference video: the drawer folds up first (walls and corner
 * gussets, then the inner walls front, ends, back) while the sleeve folds into a tube beside it on
 * the right; then the sleeve slides along the length over the drawer until it covers it.
 */
function foldingDrawerAssembly(result: DielineResult, p: number, board: number): AssemblyPiece[] {
    const none = new Quaternion();
    const surface = result.combinedSheet ? { surface: 'main' } : {};
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const smooth = (t: number) => t * t * (3 - 2 * t);
    const phase = ([a, b]: readonly [number, number]) => smooth(clamp01((p - a) / (b - a)));

    const tray = sheetPart(result, 'drawer');
    const sleeve = sheetPart(result, 'sleeve');
    // Inside the sleeve the drawer stands on the sleeve's floor board.
    const trayPos = centred(tray, none, 2 * board + 0.3);
    const sleevePos = centred(sleeve, none, board);
    // Beside the flat drawer, clear of it, until it slides on.
    const flatTray = foldedBounds(tray.panels, 0, none);
    const tube = foldedBounds(sleeve.panels, 1, none);
    const aside = (flatTray.max.x - flatTray.min.x) / 2 + 40 + (tube.max.x - tube.min.x) / 2;
    const slide = (1 - phase(DRAWER_STEPS.slide)) * aside;
    return [
        { key: 'drawer', ...surface, result: tray, fold: clamp01(p / DRAWER_STEPS.trayEnd), orientation: none, position: trayPos },
        { key: 'sleeve', ...surface, result: sleeve, fold: phase(DRAWER_STEPS.sleeveFold), orientation: none, position: [sleevePos[0] + slide, sleevePos[1], sleevePos[2]] },
    ];
}

/**
 * Rigid drawer: the sleeve has a closed far end and an open drawer-entry mouth; the tray meets
 * its lip when closed and slides fully clear through that mouth as the box opens.
 */
function drawerAssembly(result: DielineResult, p: number, board: number): AssemblyPiece[] {
    const none = new Quaternion();
    const sleeve = cachedPart(result, 'sleeve');
    const sleeveWithBack = (() => {
        const endBlank = cachedPart(result, 'sleeve-board').panels.find((panel) => panel.id === 'sboard-end');
        const floor = sleeve.panels.find((panel) => panel.id === 'sleeve-face-1');
        if (!endBlank || !floor) return sleeve;

        // Close the far end, leaving the near end as the drawer-entry mouth.
        const blankBox = bounds([endBlank.polygon]);
        const floorBox = bounds([floor.polygon]);
        const endX = floorBox.minX;
        const endY = floorBox.minY + (floorBox.height - blankBox.height) / 2;
        const endPanel: Panel = {
            ...endBlank,
            id: 'sleeve-back',
            name: 'Sleeve Back End',
            part: 'sleeve',
            polygon: endBlank.polygon.map((point) => ({
                x: endX + point.x - blankBox.minX,
                y: endY + point.y - blankBox.minY,
            })),
            parentId: floor.id,
            hinge: { a: { x: endX, y: endY }, b: { x: endX, y: endY + blankBox.height } },
            foldAngle: 90,
        };
        return { ...sleeve, panels: [...sleeve.panels, endPanel] };
    })();
    const drawer = cachedPart(result, 'drawer');
    // Sleeve floor board spans y 0..board; the drawer's outer bottom rests just above it.
    const sleevePos = centred(sleeve, none, board);
    const drawerFloor = 2 * board + 0.3;
    const drawerPos = centred(drawer, none, drawerFloor);
    const sleeveBounds = foldedBounds(sleeveWithBack.panels, 1);
    const drawerBox = foldedBounds(drawer.panels, 1);
    // Align the tray's entry wall with the sleeve mouth when closed, then slide it out through
    // that same end with enough travel to leave a clear gap at the open endpoint.
    const sleeveMouth = sleeveBounds.min.x + sleevePos[0];
    const drawerEntry = drawerBox.min.x + drawerPos[0];
    const closedOffsetX = sleeveMouth - drawerEntry;
    const drawerLength = drawerBox.max.x - drawerBox.min.x;
    const openTravel = drawerLength + Math.max(board * 2, drawerLength * 0.5);
    const slide = -(1 - p) * openTravel;
    const pieces: AssemblyPiece[] = [
        { key: 'sleeve', result: sleeveWithBack, fold: 1, orientation: none, position: sleevePos },
        {
            key: 'drawer',
            result: drawer,
            fold: 1,
            orientation: none,
            position: [drawerPos[0] + closedOffsetX + slide, drawerPos[1], drawerPos[2]],
        },
    ];
    if (result.parts?.includes('liner')) {
        const liner = cachedPart(result, 'liner');
        const linerPos = centred(liner, none, drawerFloor + 0.3);
        pieces.push({
            key: 'liner',
            result: liner,
            fold: 1,
            orientation: none,
            position: [linerPos[0] + closedOffsetX + slide, linerPos[1], linerPos[2]],
        });
    }
    return pieces;
}

/**
 * Shoulder & neck box: the base stands on the ground, the two L-shaped neck boards stand on its
 * floor (one turned 180° so together they close a rectangle) and rise above it, and the lid rests
 * on the neck's top edge, leaving a band of neck showing. Opening lifts the lid.
 */
function shoulderAssembly(result: DielineResult, p: number, board: number): AssemblyPiece[] {
    const none = new Quaternion();
    const part = (key: string) => sheetPart(result, key);
    const surface = result.combinedSheet ? { surface: 'main' } : {};
    const base = part('base');
    const basePos = centred(base, none, board);
    const pieces: AssemblyPiece[] = [{ key: 'base', ...surface, result: base, fold: 1, orientation: none, position: basePos }];

    // The neck wraps are drawn with their turn-ins at the top of the sheet: stand them up with that
    // edge on top (sheet -y up), on the base floor (its inner face at y = board).
    const upright = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
    const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI).multiply(upright);
    let neckTop = board;
    for (const [key, orientation] of [
        ['a', upright],
        ['b', turned],
    ] as const) {
        const piece = part(`sleeve-${key}`);
        const position = centred(piece, orientation, board);
        neckTop = Math.max(neckTop, position[1] + foldedBounds(piece.panels, 1, orientation).max.y);
        pieces.push({ key: `sleeve-${key}`, ...surface, result: piece, fold: 1, orientation, position });
    }

    const lid = part('lid');
    const flip = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
    const lidBox = foldedBounds(lid.panels, 1, flip);
    const c = lidBox.getCenter(new Vector3());
    const lift = (1 - p) * (lidBox.max.y - lidBox.min.y + LID_LIFT_EXTRA);
    // The wraps' walls stand for the boards' outside heights but sit on their inner faces, so the
    // base's rim shows (board + wrap allowance) too high and the lid's walls hang as much too low.
    // Raising the lid by both keeps the band of neck between them true to size (the lid's inside
    // top then clears the neck's edge, out of sight).
    const band = 2 * (board + SHOULDER_WRAP_WALL);
    pieces.push({ key: 'lid', ...surface, result: lid, fold: 1, orientation: flip, position: [-c.x, neckTop + band - lidBox.max.y + lift, -c.z] });
    return pieces;
}

/** A part of a rigid box. On a combined sheet it keeps its place on it, to be painted from the whole sheet. */
function sheetPart(result: DielineResult, part: string): DielineResult {
    return result.combinedSheet ? inPlacePart(result, part) : cachedPart(result, part);
}

const inPlaceCache = new WeakMap<DielineResult, Map<string, DielineResult>>();

/** One part's panels where they lie on the whole sheet, so the whole sheet's texture fits them. */
function inPlacePart(result: DielineResult, part: string): DielineResult {
    let byPart = inPlaceCache.get(result);
    if (!byPart) {
        byPart = new Map();
        inPlaceCache.set(result, byPart);
    }
    let piece = byPart.get(part);
    if (!piece) {
        piece = { ...result, panels: result.panels.filter((panel) => panel.part === part) };
        byPart.set(part, piece);
    }
    return piece;
}

/**
 * Book box: the cover's back board lies under the tray, the spine stands at one end and the
 * front cover closes over the top. Opening swings only the front cover about the spine.
 */
function bookAssembly(result: DielineResult, p: number, board: number): AssemblyPiece[] {
    const none = new Quaternion();
    const part = (key: string) => sheetPart(result, key);
    const surface = result.combinedSheet ? { surface: 'main' } : {};
    const base = part('base');
    // The tray stands on the back board (board thick), so its outer bottom is at y = board.
    const basePos = centred(base, none, 2 * board);
    const pieces: AssemblyPiece[] = [{ key: 'base', ...surface, result: base, fold: 1, orientation: none, position: basePos }];
    if (result.parts?.includes('liner')) {
        const liner = part('liner');
        pieces.push({ key: 'liner', ...surface, result: liner, fold: 1, orientation: none, position: centred(liner, none, 2 * board + 0.3) });
    }

    const cover = part('lid');
    // Closed: front cover at 90° to the spine (flat over the tray); open: swung past upright.
    const frontAngle = 90 - (1 - p) * BOOK_OPEN_DEG;
    const panels = cover.panels.map((panel) => (panel.id === 'lid-front' ? { ...panel, foldAngle: frontAngle } : panel));
    const back = panels.find((panel) => panel.id === 'lid-back');
    const centre = new Vector3();
    if (back) {
        for (const q of back.polygon) centre.add(toWorld(q));
        centre.divideScalar(back.polygon.length);
    }
    // The back board's inner face (local y = 0) sits at y = board, centred under the tray.
    pieces.push({ key: 'lid', ...surface, result: { ...cover, panels }, fold: 1, orientation: none, position: [-centre.x, board, -centre.z] });
    return pieces;
}
