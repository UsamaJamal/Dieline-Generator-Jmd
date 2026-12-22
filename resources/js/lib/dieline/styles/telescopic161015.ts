import type { BoxParams, Panel, Pt } from '../../../types/design';
import { arcPoints, pt } from '../geometry';
import { hinge } from './parts';

type SizeMode = 'manufacture' | 'inside' | 'outer';
type Dimensions = { length: number; width: number; baseWall: number; lidWall: number; earWidth: number };
type Profile = Dimensions & { t: number; relief: number };

// Measured on 161015 at 100 × 100 × 30 mm. The side crease relief is stock-specific.
const boards: Record<string, { t: number; relief: number }> = {
    'white-210g': { t: 0.27, relief: 0.12 },
    'white-250g': { t: 0.35, relief: 0.15 },
    'white-300g': { t: 0.42, relief: 0.17 },
    'white-350g': { t: 0.50, relief: 0.20 },
    'white-custom': { t: 0.50, relief: 0.20 },
    'kraft-custom': { t: 0.50, relief: 0.20 },
    'art-custom': { t: 0.50, relief: 0.20 },
    'kraft-190g': { t: 0.26, relief: 0.11 },
    'kraft-250g': { t: 0.33, relief: 0.13 },
    'kraft-350g': { t: 0.46, relief: 0.16 },
    'art-200g': { t: 0.20, relief: 0.10 },
    'art-350g': { t: 0.32, relief: 0.12 },
};
const manufacture: Dimensions = { length: 100, width: 100, baseWall: 30, lidWall: 23, earWidth: 33 };
const kraft250 = {
    inside: { length: 101.72, width: 101.06, baseWall: 30.4, lidWall: 23, earWidth: 34 },
    outer: { length: 94.74, width: 99.74, baseWall: 29.54, lidWall: 22, earWidth: 33 },
};

function profile(p: BoxParams, stock = p.telescopicStock ?? (p.telescopicWhite350Profile ? 'white-350g' : undefined),
    mode: SizeMode = p.telescopicSizeMode ?? 'manufacture'): Profile | undefined {
    if (p.style !== 'lid-base' || p.construction !== 'folding' || p.unit !== 'mm'
        || p.length !== 100 || p.width !== 100 || p.depth !== 30
        || p.flapSizes?.standard !== true || Object.entries(p.flapSizes).some(([k, v]) => k !== 'standard' && v !== undefined)
        || Object.values(p.options ?? {}).some(Boolean) || !stock) return;
    const board = boards[stock];
    if (!board || p.thickness !== board.t) return;
    if (mode === 'manufacture') return { ...board, ...manufacture };
    if (stock === 'kraft-250g' && (mode === 'inside' || mode === 'outer')) return { ...board, ...kraft250[mode] };
}

/** The editor may check a candidate selection before setting transient drawing fields. */
export function isTelescopic161015(p: BoxParams, stock?: string, mode?: SizeMode): boolean {
    return !!profile(p, stock, mode);
}

/** Coordinates relative to the top left of each nominal floor. The lid gains 5 mm
 * in each direction and is centred vertically with a 20 mm horizontal gap. */
function measuredTray(part: 'lid' | 'base', dims: Profile, stages: Record<string, [number, number]>): Panel[] {
    const lid = part === 'lid';
    const { t, relief, baseWall, lidWall, earWidth } = dims;
    const length = dims.length + (lid ? 5 : 0);
    const width = dims.width + (lid ? 5 : 0);
    const wall = lid ? lidWall : baseWall;
    const reach = wall * 2 - t;
    const baseReach = 2 * baseWall - t;
    const x0 = lid ? dims.length + 2 * baseReach + 20 + reach : baseReach;
    const y0 = lid ? baseReach - 2.5 : baseReach;
    const id = (s: string) => lid ? 'lid-' + s : s;
    const label = lid ? 'Lid' : 'Base';
    const panels: Panel[] = [];
    const turn = Math.PI / 2;
    const floor = [
        pt(0, -relief), pt(t, 0), pt(length - t, 0), pt(length, -relief),
        pt(length, width + relief), pt(length - t, width), pt(t, width), pt(0, width + relief),
    ];
    panels.push({
        id: id('base'), name: label + (lid ? ' Top' : ' Bottom'), part, side: 'outside', foldAngle: 0,
        polygon: floor.map(({ x, y }) => pt(x0 + x, y0 + y)),
    });

    // Mirror the back wall, left wall and back-left ear about the two centre lines.
    function add(key: string, parent: string, stage: string, points: Pt[], a: Pt, b: Pt, right: boolean, front: boolean) {
        const map = ({ x, y }: Pt) => pt(x0 + (right ? length - x : x), y0 + (front ? width - y : y));
        const inner = stage.startsWith('inner');
        panels.push({
            id: id(key), name: label + ' ' + key.replaceAll('-', ' '), part, parentId: id(parent),
            polygon: points.map(map), hinge: hinge(map(a), map(b)), foldStage: stages[stage],
            foldAngle: inner ? 180 : 90, side: inner || stage === 'ear' ? 'inside' : 'outside',
            ...(stage === 'inner-x' ? { stackLayer: -1 } : {}),
        });
    }

    const topWall = [
        pt(t, 0),
        ...arcPoints(pt(t, -wall), t, turn, 0, 8),
        ...arcPoints(pt(length - t, -wall), t, Math.PI, turn, 8),
        pt(length - t, 0),
    ];
    const topReturn = [pt(2 * t, -wall), pt(2 * t, -reach), pt(length - 2 * t, -reach), pt(length - 2 * t, -wall)];
    const sideWall = [pt(-wall, -relief), pt(0, -relief), pt(0, width + relief), pt(-wall, width + relief)];
    const sideReturn = [
        pt(-reach, 0), pt(-wall - t, 0), pt(-wall, -relief),
        pt(-wall, width + relief), pt(-wall - t, width), pt(-reach, width),
    ];
    // The H ears have two 4 mm rounds. F has a diagonal and a single 3 mm round.
    const outer = t - earWidth;
    const ear = [
        pt(t, 0), pt(0, -relief),
        ...(lid ? [pt(-wall, -relief), pt(outer, -relief - (5 - t)), ...arcPoints(pt(outer + 3, t - wall + 3), 3, Math.PI, 3 * turn, 16)]
            : [...arcPoints(pt(outer + 4, -relief - 4), 4, turn, Math.PI, 16), ...arcPoints(pt(outer + 4, t - wall + 4), 4, Math.PI, 3 * turn, 16)]),
        pt(t, -wall + t),
    ];
    for (const front of [false, true]) {
        const end = front ? 'front' : 'back';
        add(end, 'base', 'wall-y', topWall, pt(t, 0), pt(length - t, 0), false, front);
        add('inner-' + end, end, 'inner-y', topReturn, topReturn[0], topReturn[3], false, front);
        for (const right of [false, true]) {
            add('ear-' + end + (right ? '-right' : '-left'), end, 'ear', ear, ear[0], ear[ear.length - 1], right, front);
        }
    }
    for (const right of [false, true]) {
        const end = right ? 'right' : 'left';
        add(end, 'base', 'wall-x', sideWall, sideWall[1], sideWall[2], right, false);
        add('inner-' + end, end, 'inner-x', sideReturn, sideReturn[2], sideReturn[3], right, false);
    }
    return panels;
}

export function telescopic161015Panels(p: BoxParams, stages: Record<string, [number, number]>): Panel[] | undefined {
    const dims = profile(p);
    if (dims) return [...measuredTray('base', dims, stages), ...measuredTray('lid', dims, stages)];
}
