import type { Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect } from '../geometry';
import { clamp, hinge } from './parts';
import { type VslotCoverCorner, vslotCoverWrapWall } from './vslotCover';

/** Wrap paper allowance on the tray face, both sides together (mm). */
export const WRAP_FACE = 0.7;
/** Wrap paper allowance on the tray wall height (mm). */
export const WRAP_WALL = 0.3;
/** Side walls' wrap stops this short of the front/back walls (mm). */
const SIDE_INSET = 0.5;
/** Ear top edge stops this short of the tray face (mm); its diagonal runs at 45 degrees. */
const EAR_TOP_INSET = 2.5;
/** The ear diagonal and side-wall chamfer meet this far inside the wall edge (mm). */
const CORNER_OFFSET = 0.15;

/** What a tray wrap goes by: see VslotFrame36018006Sizes. */
export type VslotTraySizes = { L: number; W: number; D: number; rim: number; turnIn: number; ear: number; corner?: VslotCoverCorner;
    /** The wrap's wall, where the two trays are the same sheet (36018006). */
    wrapWall?: number;
};

const mirrorX = (poly: Pt[], x: number): Pt[] => poly.map((q) => pt(2 * x - q.x, q.y)).reverse();
const mirrorY = (poly: Pt[], y: number): Pt[] => poly.map((q) => pt(q.x, 2 * y - q.y)).reverse();
const seg = (a: Pt, b: Pt) => ({ a, b });

/**
 * Wrap for one tray half (bottom or top; the DXF sheets are identical):
 * face in the middle, front/back walls with corner ears and rim tails,
 * side walls inset 0.5, every wall with its rim strip and turn-in.
 * Local origin at the face's top-left corner, editor y down.
 */
export function trayWrap(part: 'base' | 'lid', s: VslotTraySizes, wallHeight: number = s.D): Panel[] {
    const A = s.L + WRAP_FACE;
    const B = s.W + WRAP_FACE;
    const h = s.wrapWall ?? (s.corner ? vslotCoverWrapWall(part, wallHeight) : wallHeight + WRAP_WALL);
    const rim = s.rim;
    const T = s.turnIn;
    const R = s.corner ? s.corner.reliefR : Math.max(0.5, rim - 1); // relief radius: r1 at 36018006's t = 1 (rim t + 1)
    const c = s.corner?.sideInset ?? SIDE_INSET;
    const earTop = s.corner?.earTopInset ?? EAR_TOP_INSET;
    const o = CORNER_OFFSET;
    const ear = s.corner ? s.ear : clamp(s.ear, 2, Math.max(2, A / 2 - 1));
    const id = (name: string) => `${part}-${name}`;
    const label = (name: string) => `${part === 'lid' ? 'Lid' : 'Base'} ${name}`;
    const face = part === 'lid' ? 'top' : 'bottom';
    const wall = (key: string, name: string, polygon: Pt[], a: Pt, b: Pt, bends?: { a: Pt; b: Pt }[]): Panel => ({
        id: id(key), name: label(name), polygon,
        hinge: hinge(a, b), parentId: id(face), foldAngle: 90, side: 'outside', part,
        ...(bends ? { bends } : {}),
    });

    // Side wall (left): inset c from the front/back walls, chamfered to a
    // point o inside the face corner. Mirrored for the right wall.
    const leftWall = [
        pt(0, 0), pt(-o, 0), pt(-o - c, c), pt(-h, c),
        pt(-h, B - c), pt(-o - c, B - c), pt(-o, B), pt(0, B),
    ];
    // Side turn-in: rim strip with an r = t rounded corner, turn-in proper
    // inset c + R from the face edges (45.8..98.5 against the 44.3..100 face).
    const arc = (cx: number, cy: number, a0: number, a1: number) =>
        arcPoints(pt(cx, cy), R, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180, 10);
    const leftTurnIn = [
        pt(-h, c), pt(-h - (rim - R), c),
        ...arc(-h - (rim - R), c + R, -90, -180).slice(1),
        pt(-h - rim - T, c + R), pt(-h - rim - T, B - c - R),
        ...arc(-h - (rim - R), B - c - R, 180, 90),
        pt(-h, B - c),
    ];
    // Front turn-in: corner relief arc into the rim strip, then a diagonal
    // out to the side edge rim + R past the rim fold.
    const frontTurnIn = [
        pt(0, B + h), pt(0, B + h + (rim - R)),
        ...arc(R, B + h + (rim - R), 180, 90).slice(1),
        pt(0, B + h + rim + R), pt(0, B + h + rim + T),
        pt(A, B + h + rim + T), pt(A, B + h + rim + R),
        pt(A - R, B + h + rim),
        ...arc(A - R, B + h + (rim - R), 90, 0).slice(1),
        pt(A, B + h),
    ];
    // Corner ear on the front wall's left edge and its rim tail.
    const frontLeftEar = [
        pt(-ear, B + h), pt(0, B + h), pt(0, B), pt(-o, B),
        pt(-o - earTop, B + earTop), pt(-ear, B + earTop),
    ];
    const frontLeftTail = s.corner
        ? [pt(-ear, B + h), pt(0, B + h), pt(0, B + h + s.corner.earTailStart), pt(-s.corner.earTailDepth, B + h + s.corner.earTailDepth)]
        : [pt(-ear, B + h), pt(0, B + h), pt(0, B + h + 0.5), pt(-1.5, B + h + 1.5)];

    const panels: Panel[] = [
        { id: id(face), name: label(face === 'top' ? 'Top' : 'Bottom'), polygon: rect(0, 0, A, B), foldAngle: 0, side: 'outside', part },
        wall('back', 'Back', rect(0, -h, A, h), pt(0, 0), pt(A, 0)),
        wall('front', 'Front', rect(0, B, A, h), pt(0, B), pt(A, B)),
        // The 0.15 stubs from the chamfer apex to the face corner lie on the
        // front/back fold lines and are not cut in the DXF.
        wall('left', 'Left', leftWall, pt(0, 0), pt(0, B), [seg(pt(-o, 0), pt(0, 0)), seg(pt(-o, B), pt(0, B))]),
        wall('right', 'Right', mirrorX(leftWall, A / 2), pt(A, 0), pt(A, B),
            [seg(pt(A + o, 0), pt(A, 0)), seg(pt(A + o, B), pt(A, B))]),
    ];

    const turnIns: [string, Pt[], Pt, Pt, { a: Pt; b: Pt }][] = [
        ['front', frontTurnIn, pt(0, B + h), pt(A, B + h), seg(pt(R, B + h + rim), pt(A - R, B + h + rim))],
        ['back', mirrorY(frontTurnIn, B / 2), pt(0, -h), pt(A, -h), seg(pt(R, -h - rim), pt(A - R, -h - rim))],
        ['left', leftTurnIn, pt(-h, c), pt(-h, B - c), seg(pt(-h - rim, c + R), pt(-h - rim, B - c - R))],
        ['right', mirrorX(leftTurnIn, A / 2), pt(A + h, c), pt(A + h, B - c), seg(pt(A + h + rim, c + R), pt(A + h + rim, B - c - R))],
    ];
    for (const [key, polygon, a, b, rimCrease] of turnIns) {
        panels.push({
            id: id(`turnin-${key}`), name: label(`Turn-in ${key}`), polygon,
            hinge: hinge(a, b), parentId: id(key),
            // Over the rim and down the inside of the wall: one 180 degree
            // turn in 3D, the rim crease drawn.
            foldAngle: 180, side: 'inside', creases: [rimCrease], part,
        });
    }

    const corners: [string, string, (q: Pt[]) => Pt[], (q: Pt) => Pt][] = [
        ['front-left', 'front', (q) => q, (q) => q],
        ['front-right', 'front', (q) => mirrorX(q, A / 2), (q) => pt(A - q.x, q.y)],
        ['back-left', 'back', (q) => mirrorY(q, B / 2), (q) => pt(q.x, B - q.y)],
        ['back-right', 'back', (q) => mirrorX(mirrorY(q, B / 2), A / 2), (q) => pt(A - q.x, B - q.y)],
    ];
    for (const [key, parent, poly, at] of corners) {
        const earId = id(`ear-${key}`);
        panels.push({
            id: earId, name: label(`Corner ear ${key.replace('-', ' ')}`),
            polygon: poly(frontLeftEar),
            hinge: hinge(at(pt(0, B)), at(pt(0, B + h))),
            parentId: id(parent), foldAngle: 90, side: 'inside', part,
            // The stub from the ear diagonal's apex to the wall corner lies
            // on the face fold line and is not cut in the DXF.
            bends: [seg(at(pt(-o, B)), at(pt(0, B)))],
        });
        panels.push({
            id: id(`ear-${key}-tail`), name: label(`Corner ear ${key.replace('-', ' ')} tail`),
            polygon: poly(frontLeftTail),
            hinge: hinge(at(pt(-ear, B + h)), at(pt(0, B + h))),
            parentId: earId, faceOf: earId, foldAngle: 90, side: 'inside', part,
        });
    }
    return panels;
}
