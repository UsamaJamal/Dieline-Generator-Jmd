import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { asTuckEnd, resolveFlaps } from '../flaps';
import { pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { applyArcOverlapReference } from './arcOverlapReference';
import { applyPartyFavorReference } from './partyFavorReference';
import { bottomPanels, roundedRect, slot, withWindow } from './options';
import {
    AUTO_LOCK_TOP,
    autoLockDustFlap,
    autoLockGlueFlap,
    clamp,
    cornerRelief,
    dims,
    DOWN,
    edgeWithThumbNotch,
    fillet,
    type DustShape,
    flap,
    hinge,
    LEFT,
    pacdoraDustFlap,
    pacdoraLidPolygon,
    pacdoraTuckFlap,
    TUCK_DROP,
    TUCK_INSET,
    TUCK_NICK,
    tuckShoulderSlits,
    UP,
} from './parts';

/**
 * Tuck end cartons (folding boxboard). Inside size: length (front panel width),
 * width (side panel width) and depth (height). Layout, origin at the back panel's top-left:
 *
 *            [top tuck]
 *            [top lid ] [dust]            [dust]
 *    [glue]  [  back  ] [side 1] [ front ] [side 2]
 *            [bot lid*]  [dust]  [bot lid*] [dust]
 *
 * Reverse tuck: top lid on the back, bottom lid on the front.
 * Straight tuck: both lids on the front.
 *
 * Options: `bottom` swaps the tuck bottom for a snap lock or auto lock bottom; `hangTab`
 * grows a two-ply hang tab with a euro slot out of the back panel (the top lid moves to the
 * front); `window` cuts a window in the front panel.
 *
 * `flapSizes` sets the flaps' sizes and gives them Pacdora's shapes; without it they
 * are drawn as before, so saved designs stay as they are.
 */
export function tuckEndPanels(params: BoxParams, mode: 'reverse' | 'straight'): Panel[] {
    const { L, W, t, ...size } = dims(params);
    const options = params.options ?? {};
    const bottom = options.bottom ?? 'tuck';
    const hang = !!options.hangTab;

    // The auto lock bottom box follows Pacdora's auto lock dieline all round (AUTO_LOCK_TOP).
    const pac = bottom === 'auto-lock';
    const set = params.flapSizes || options.cosmeticsJar
        ? {
            ...resolveFlaps(params),
            ...(options.buttonholeFaceCream
                ? { lockNotch: params.flapSizes?.lockNotch ?? 0.5, lockRadius: params.flapSizes?.lockRadius ?? 0.5 }
                : {}),
        }
        : null;
    const shaped = pac || !!set;
    const glue = options.partyFavor ? Math.max(1, (set?.glue ?? 25) - 0.5) : set ? set.glue : pac ? clamp(W * AUTO_LOCK_TOP.glue, 8, 16) : clamp(W * 0.3, 8, 14);
    // Pacdora's allowances: the lid's crease sits a little above the other walls' tops, and the
    // last side wall is a little narrower so the glue joint does not bulge.
    const raise = set ? set.dustOffset : pac ? AUTO_LOCK_TOP.lidRaise : 0;
    // The macaron box's height is that of its front, between the lids' creases: the other walls are lower.
    const macaron = params.style === 'macaron';
    const D = macaron ? size.D - 2 * raise : size.D;
    /** How far the creases beside the front run on past the side walls' ends, to the lids'. */
    const frontOver = macaron ? raise : 0;
    const W2 = macaron ? W - clamp(t, 0.3, 1) : pac ? W - AUTO_LOCK_TOP.side2Trim : W;
    const glueTaper = options.partyFavor ? Math.min(W * 15 / 160, D / 4) : set ? glue * Math.tan((set.glueAngle * Math.PI) / 180) : Math.min(glue * 0.25, D / 8);
    const tuck = set ? set.tuck : pac ? Math.min(clamp(W * AUTO_LOCK_TOP.tuck, 8, 15), D / 2) : Math.min(clamp(W * 0.35, 8, 25), D / 2);
    const shoulder = set ? set.lock : pac ? Math.min(AUTO_LOCK_TOP.shoulder, L * 0.08) : Math.min(6, L * 0.07);
    const drop = set ? set.lockOffset : pac ? AUTO_LOCK_TOP.drop : TUCK_DROP;
    const nick = set ? set.lockNotch : pac ? AUTO_LOCK_TOP.nick : TUCK_NICK;
    const tuckRadius = set ? set.tuckRadius : pac ? Math.min(AUTO_LOCK_TOP.radius, tuck * 0.55) : Math.min(11, tuck * 0.7);
    // Pacdora measures the tuck from its crease; pacdoraTuckFlap from the lid's top edge.
    const tuckHeight = shaped ? tuck - drop : tuck;
    const dust = set ? set.dust : pac ? Math.min(W * AUTO_LOCK_TOP.dust, L * 0.45) : Math.min(L * 0.45, W * 0.9);
    const corner = set ? cornerRelief(set.dustRelief, set.dustOffset) : { standOff: AUTO_LOCK_TOP.dustRelief, dip: [] };
    const dustShape: DustShape | undefined = set
        ? {
            angle: set.dustAngle,
            radius: set.dustRadius,
            gap: set.dustGap,
            foot: set.dustFoot,
            shoulder: pt(set.dustShoulderWidth, set.dustShoulderHeight),
            lidFoot: pt(set.dustLidGap, set.dustLidFoot),
            lidTop: set.dustLidTop,
            standOff: corner.standOff,
        }
        : undefined;
    const dustGap = dustShape?.gap ?? AUTO_LOCK_TOP.dustGap;
    const tab = set?.hangTab ?? clamp(D * 0.3, 25, 50);
    const euro = { width: set?.hangHoleWidth ?? Math.min(L * 0.4, 32), height: set?.hangHoleHeight ?? 8 };

    const xBack = 0;
    const xSide1 = L;
    const xFront = L + W;
    const xSide2 = 2 * L + W;

    // Straight tuck (and hang-tab reverse tuck) places the top lid on the front panel, matching Pacdora.
    const topParent = hang || mode === 'straight' ? 'front' : 'back';
    const xTop = topParent === 'front' ? xFront : xBack;
    const lidY = -raise;
    // Reverse tuck: the bottom lid is on the other long panel from the top lid; straight: the same one.
    const bottomOn = mode === 'reverse' ? (topParent === 'back' ? 'front' : 'back') : topParent;
    /** A long wall, carried on to the creases of the lids it has. */
    const longWall = (id: 'back' | 'front', x: number) => {
        const top = topParent === id ? lidY : 0;
        return rect(x, top, L, D - top + (set && bottom === 'tuck' && bottomOn === id ? raise : 0));
    };
    /** Whether side wall `n`'s corner at the lid's end of its dust flap is next to that lid's wall. */
    const nextToLid = (n: string, lidOn: 'back' | 'front') => !(n === '2' && lidOn === 'back');
    const lidAtStart = (n: string, lidOn: 'back' | 'front') => (lidOn === 'back') === (n === '1');
    /** A side wall, with the round reliefs at the corners next to the lids. */
    const sideWall = (n: '1' | '2', x: number, w: number): Pt[] => {
        const bite = (lidOn: 'back' | 'front', start: boolean) =>
            corner.dip.length && nextToLid(n, lidOn) && lidAtStart(n, lidOn) === start ? corner.dip.map((q) => pt(start ? x + q.x : x + w - q.x, q.y)) : [];
        const low = (points: Pt[]) => (bottom === 'tuck' ? points.map((q) => pt(q.x, D - q.y)) : []);
        return [
            ...[pt(x, 0), ...bite(topParent, true), ...bite(topParent, false).reverse(), pt(x + w, 0)],
            ...[pt(x + w, D), ...low(bite(bottomOn, false)), ...low(bite(bottomOn, true)).reverse(), pt(x, D)],
        ];
    };

    const back: Panel = {
        id: 'back',
        name: 'Back',
        polygon: hang ? rect(xBack, -tab, L, D + tab + (set && bottom === 'tuck' && bottomOn === 'back' ? raise : 0)) : longWall('back', xBack),
        hinge: hinge(pt(xSide1, 0), pt(xSide1, D)),
        parentId: 'side-1',
        foldAngle: 90,
        side: 'outside',
    };
    if (hang) {
        back.holes = [slot(xBack + L / 2, -tab / 2, euro.width, euro.height)];
    }

    const panels: Panel[] = [
        back,
        {
            id: 'side-1',
            name: 'Side 1',
            polygon: sideWall('1', xSide1, W),
            hinge: hinge(pt(xFront, -frontOver), pt(xFront, D + frontOver)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: options.buttonholeFaceCream && topParent !== 'front'
                ? [...edgeWithThumbNotch(pt(xFront, 0), pt(xFront + L, 0), DOWN, 9, 24), pt(xFront + L, D), pt(xFront, D)]
                : longWall('front', xFront),
            foldAngle: 0,
            side: 'outside',
        },
        {
            id: 'side-2',
            name: 'Side 2',
            polygon: sideWall('2', xSide2, W2),
            hinge: hinge(pt(xSide2, -frontOver), pt(xSide2, D + frontOver)),
            parentId: 'front',
            foldAngle: 90,
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: pac ? autoLockGlueFlap(glue, D, set?.glueAngle) : flap(pt(0, 0), pt(0, D), LEFT, glue, glueTaper),
            hinge: pac ? hinge(pt(0, 0), pt(0, D - AUTO_LOCK_TOP.glueFoot)) : hinge(pt(0, 0), pt(0, D)),
            parentId: 'back',
            foldAngle: 90,
            side: 'inside',
        },
        {
            id: 'top-lid',
            name: 'Top Lid',
            polygon: pacdoraLidPolygon(pt(xTop, lidY), pt(xTop + L, lidY), UP, W, shoulder, drop, set?.lockRadius),
            hinge: hinge(pt(xTop, lidY), pt(xTop + L, lidY)),
            parentId: topParent,
            foldAngle: 90,
            side: 'outside',
            slits: tuckShoulderSlits(pt(xTop, lidY - W), pt(xTop + L, lidY - W), UP, shoulder, drop, nick, set?.lockRadius),
        },
        {
            id: 'top-tuck',
            name: 'Top Tuck',
            polygon: pacdoraTuckFlap(
                ...([pt(xTop, lidY - W), pt(xTop + L, lidY - W), UP, tuckHeight, tuckRadius] as const),
                ...([set?.tuckGap ?? TUCK_INSET, shoulder, drop, set?.tuckAngle, set?.lockRadius] as const),
            ),
            hinge: hinge(pt(xTop + shoulder, lidY - W + drop), pt(xTop + L - shoulder, lidY - W + drop)),
            parentId: 'top-lid',
            foldAngle: 90,
            side: 'inside',
        },
    ];

    /** A dust flap in Pacdora's shape on side wall `n`, off the crease at `y`; `lidOn` is the wall the lid there hangs on. */
    const shapedDust = (n: string, y: number, out: Pt, lidOn: 'back' | 'front'): Pick<Panel, 'polygon' | 'hinge'> => {
        const x = n === '1' ? xSide1 : xSide2;
        const w = n === '2' ? W2 : W;
        const lidAtA = lidAtStart(n, lidOn);
        // The lid's end of the flap stands off the wall corner when the lid's wall is next to it.
        const standOff = nextToLid(n, lidOn);
        const relief = standOff ? corner.standOff : 0;
        // The macaron box's narrower last wall already leaves its dust flap's gap.
        const gap = macaron ? Math.max(0, dustGap - (W - w)) : dustGap;
        const shape = macaron && dustShape ? { ...dustShape, gap } : dustShape;
        return {
            polygon: autoLockDustFlap(pt(x, y), pt(x + w, y), out, dust, lidAtA, standOff, shape),
            hinge: lidAtA ? hinge(pt(x + relief, y), pt(x + w - gap, y)) : hinge(pt(x + gap, y), pt(x + w - relief, y)),
        };
    };

    const walls = { back: xBack, side1: xSide1, front: xFront, side2: xSide2 };
    const tuckShape = set ? { reach: tuck, radius: tuckRadius, shoulder, drop, nick, inset: set.tuckGap, lean: set.tuckAngle, slitRadius: set.lockRadius, raise } : undefined;
    const autoShape =
        set && pac
            ? {
                hook: set.autoHook,
                hookRadius: set.autoRadius,
                step: set.autoStep,
                lean: set.autoAngle,
                gap: set.autoGap,
                tabEdge: set.autoTabGap,
                tabRadius: set.autoTabRadius,
                sideLean: set.autoSideAngle,
                notch: set.autoRelief,
            }
            : undefined;
    const bottoms = bottomPanels(bottom, walls, L, W, D, t, bottomOn, W2, options.partyFavor ? W * 32 / 160 : undefined, tuckShape, autoShape, !!(options.buttonholeFaceCream || options.partyFavor), options.partyFavor ? W * 21 / 160 : undefined, options.partyFavor ? W * 8 / 160 : undefined).map((panel) =>
        !panel.id.startsWith('bottom-dust-')
            ? panel
            : set
                ? { ...panel, ...shapedDust(panel.id.slice(-1), D, DOWN, bottomOn) }
                : { ...panel, polygon: panel.polygon.map((p) => pt(p.x, D + (p.y - D) * 0.85)) },
    );
    if (bottom === 'tuck') {
        // Keep the original panel order (lid, tuck, then dust flaps after the top ones).
        panels.push(...bottoms.filter((p) => !p.id.startsWith('bottom-dust')));
    }

    // Dust flaps on both side panels, top and bottom.
    for (const [sideId, x] of [
        ['side-1', xSide1],
        ['side-2', xSide2],
    ] as const) {
        const n = sideId.slice(-1);
        const lidAtA = (topParent === 'back' && n === '1') || (topParent === 'front' && n === '2');
        panels.push({
            id: `top-dust-${n}`,
            name: `Top Dust Flap ${n}`,
            ...(shaped
                ? shapedDust(n, 0, UP, topParent)
                : {
                    polygon: pacdoraDustFlap(pt(x, 0), pt(x + W, 0), UP, dust * 0.85, lidAtA, hang ? 1.5 : 0),
                    hinge: hinge(pt(x, 0), pt(x + W, 0)),
                }),
            parentId: sideId,
            foldAngle: 92,
            side: 'inside',
        });
        if (bottom === 'tuck') panels.push(bottoms.find((p) => p.id === `bottom-dust-${n}`)!);
    }
    if (bottom !== 'tuck') panels.push(...bottoms);

    if (hang) {
        // Second ply of the hang tab, folded down behind the first and glued.
        panels.push({
            id: 'hang-tab',
            name: 'Hang Tab (inner ply)',
            polygon: rect(xBack, -2 * tab, L, tab),
            hinge: hinge(pt(xBack, -tab), pt(xBack + L, -tab)),
            parentId: 'back',
            foldAngle: 180,
            side: 'inside',
            holes: [slot(xBack + L / 2, -1.5 * tab, euro.width, euro.height)],
        });
    }

    const timed = panels.map(withTiming(bottom, hang));
    if (macaron) {
        // A sixth of the front's width and a ninth of its height in from its edges.
        const window = roundedRect(xFront + L / 6, lidY + size.D / 9, (L * 2) / 3, (size.D * 7) / 9, 2);
        return timed.map((p) => (p.id === 'front' ? { ...p, holes: [window] } : p));
    }
    return withWindow(timed, 'front', options.window);
}

/** Pacdora-aligned 0–25% tube stages when paired with a snap-lock bottom (bottom spans 25–75%). */
const SNAP_LOCK_TUCK_STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.08],
    back: [0.05, 0.14],
    front: [0.05, 0.14],
    glue: [0.12, 0.2],
    'side-2': [0.17, 0.25],
    'top-dust-1': [0.75, 0.875],
    'top-dust-2': [0.75, 0.875],
    'top-tuck': [0.83, 0.91],
    'top-lid': [0.875, 1],
};

/**
 * Auto lock (crash lock) bottom box, assembled the way the real carton is made and used, seen from
 * below with the front wall on top:
 *
 *   0–15%    the walls fold into a tube;
 *   16–26%   the front long flap folds right in, flat against the inside of its wall;
 *   26–36%   the back long flap the same;
 *   36–42%   each long flap's glue tab folds back on its 45° crease, where the glue goes;
 *   42–47%   both side flaps fold right in against their walls;
 *   48–57%   the tube is folded flat (the back and side 2 creases fold right over, the other two
 *            open out), pressing each side flap onto the glue tab next to it: the flat carton;
 *   60–73%   the flat carton is opened: the bottom swings down from inside and locks by itself;
 *   75–100%  the top closes (dust flaps, tuck, lid).
 *
 * From the flat carton on the bottom follows the corners (`Panel.foldLink`, crashLockAngles in
 * three/foldTree.ts). The four walls share one stage so they stay a closed tube while flattening.
 */
export const AUTO_LOCK_TIMES = {
    tube: 0.15,
    glue: { front: [0.16, 0.26], back: [0.26, 0.36], tabs: [0.36, 0.42], sides: [0.42, 0.47] },
    flatten: [0.48, 0.57],
    open: [0.6, 0.73],
} as const;

const AUTO_LOCK_WALL_STAGE: [number, number] = [0, AUTO_LOCK_TIMES.open[1]];

/** Where global time `t` falls in a stage's eased progress (keyframes of a foldCurve). */
const easedAt = ([start, end]: readonly [number, number], t: number) => {
    const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return x * x * (3 - 2 * x);
};

/** A wall: shut into the tube over [from, to], then flattened to `flat` and opened again. */
function autoLockWall(from: number, to: number, flat: number): Pick<Panel, 'foldStage' | 'foldCurve'> {
    const at = (t: number) => easedAt(AUTO_LOCK_WALL_STAGE, t);
    const [f0, f1] = AUTO_LOCK_TIMES.flatten;
    return {
        foldStage: [...AUTO_LOCK_WALL_STAGE],
        foldCurve: [
            ...(from > 0 ? [{ at: at(from), angle: 0 }] : []),
            { at: at(to), angle: 90 },
            { at: at(f0), angle: 90 },
            { at: at(f1), angle: flat },
            { at: at(AUTO_LOCK_TIMES.open[0]), angle: flat },
        ],
    };
}

const [FLAT_FROM, FLAT] = AUTO_LOCK_TIMES.flatten;
type LinkRole = NonNullable<Panel['foldLink']>['role'];
/** Driven by the corner's linkage once the carton is flat (and while it is opened). */
const linked = (corner: string, role: LinkRole, from: number = FLAT) => ({ foldLink: { corner, role, from } });

const { glue: GLUE } = AUTO_LOCK_TIMES;
/** A long flap folded right in, its glue tab folded back after, its hook flat with it. */
const longFlap = (id: 'front' | 'back', corner: string): Record<string, Partial<Panel>> => ({
    [`bottom-${id}`]: { foldStage: [...GLUE[id]], foldAngle: 180, ...linked(corner, 'flap-in') },
    [`bottom-${id}-glue-tab`]: { foldStage: [...GLUE.tabs], foldAngle: -180, ...linked(corner, 'tab-in') },
    [`bottom-${id}-hook`]: { foldStage: [...GLUE[id]], ...linked(corner, 'hook', FLAT_FROM) },
});

const AUTO_LOCK_MOTION: Record<string, Partial<Panel>> = {
    ...Object.fromEntries(Object.entries(SNAP_LOCK_TUCK_STAGES).map(([id, stage]) => [id, { foldStage: stage }])),
    // The back and side 2 creases fold right over when the tube is flattened, side 1's and the glue
    // joint open out straight.
    'side-1': autoLockWall(0, 0.05, 0),
    back: autoLockWall(0.03, 0.09, 180),
    glue: autoLockWall(0.07, 0.12, 0),
    'side-2': autoLockWall(0.1, 0.15, 180),
    ...longFlap('front', 'side-2'),
    ...longFlap('back', 'back'),
    'bottom-side-1': { foldStage: [...GLUE.sides], foldAngle: 180, ...linked('back', 'side-in') },
    'bottom-side-2': { foldStage: [...GLUE.sides], foldAngle: 180, ...linked('side-2', 'side-in') },
};

/**
 * Fold timing for the panels the shared tuck stages (TUCK_STAGES) do not cover: the hang tab's
 * second ply is glued down at the factory while the sheet is still flat, and a self-locking
 * bottom closes in 25%–75% (Pacdora 102010 snap lock, Pacdora auto lock).
 */
function withTiming(bottom: string, hang: boolean) {
    return (p: Panel): Panel => {
        if (p.id === 'hang-tab') return { ...p, foldStage: [0, 0.08], foldBiasDeg: -0.3 };
        if (hang && p.id === 'top-tuck') return { ...p, foldFollow: 'tuck', foldBiasDeg: 0.45 };
        if (p.id === 'top-tuck' || p.id === 'bottom-tuck') return { ...p, foldFollow: 'tuck-insert' };
        if (bottom === 'snap-lock') {
            return SNAP_LOCK_TUCK_STAGES[p.id] ? { ...p, foldStage: [...SNAP_LOCK_TUCK_STAGES[p.id]] } : p;
        }
        if (bottom === 'auto-lock') {
            return AUTO_LOCK_MOTION[p.id] ? { ...p, ...structuredClone(AUTO_LOCK_MOTION[p.id]) } : p;
        }
        return p;
    };
}

function tuckEnd(params: BoxParams, mode: 'reverse' | 'straight'): DielineResult {
    const bleed = params.flapSizes?.bleed === undefined ? undefined : resolveFlaps(params).bleed;
    const panels = tuckEndPanels(params, mode);
    if (params.options?.arcOverlap) {
        const { L, W, D, t } = dims(params);
        const walls = ['back', 'side-1', 'front', 'side-2'] as const;
        const widths = [L, W, L, W], starts = [0, L, L + W, 2 * L + W];
        const net = panels.filter(p => ['back', 'side-1', 'front', 'side-2', 'glue'].includes(p.id)).map((p) => {
            if (p.id === 'side-2') {
                const left = starts[3], right = left + W, inset = Math.min(4.5, W / 4), rise = Math.min(4.5, D / 4);
                return { ...p, polygon: [pt(left, 0), pt(right - inset, 0), pt(right, rise), pt(right, D - rise), pt(right - inset, D), pt(left, D)] };
            }
            if (p.id !== 'glue') return p;
            // GT is the 5 mm end taper, not the width of this full-height flap.
            const reach = Math.max(1, W - 2 * t);
            const taper = Math.min(5, D / 4), radius = Math.min(6, reach / 2);
            const outline = [pt(0, 0), pt(-reach, taper), pt(-reach, D - taper), pt(0, D)];
            return { ...p, polygon: fillet(fillet(outline, 2, radius, 8), 1, radius, 8) };
        });
        for (let i = 0; i < walls.length; i++) for (const upper of [true, false]) {
            const x = starts[i], w = widths[i], y = upper ? 0 : D, sign = upper ? -1 : 1;
            const reach = i === 0 ? W * 59.5 / 62 : i === 2 ? W : W * 55 / 62;
            const inset = i === 0 ? 0 : Math.min(i === 2 ? 1 : 4.5, w / 4);
            const left = x + inset, right = x + w - inset;
            let polygon: Pt[] = [pt(left, y)];
            if (i === 0) {
                const r = Math.min(reach, w / 2);
                for (let j = 0; j <= 10; j++) { const a = Math.PI - j * Math.PI / 20; polygon.push(pt(x + r + r * Math.cos(a), y + sign * r * Math.sin(a))); }
                for (let j = 0; j <= 10; j++) { const a = Math.PI / 2 - j * Math.PI / 20; polygon.push(pt(x + w - r + r * Math.cos(a), y + sign * r * Math.sin(a))); }
            } else polygon.push(pt(left, y + sign * reach), pt(right, y + sign * reach));
            polygon.push(pt(right, y));
            if (i !== 0) {
                const radius = Math.min(i === 2 ? 3 : 6, reach / 2, (right - left) / 4);
                polygon = fillet(fillet(polygon, 2, radius, 8), 1, radius, 8);
            }
            net.push({ id: `arc-${upper ? 'top' : 'bottom'}-${i}`, name: i === 0 ? 'Curved end flap' : 'End flap', polygon, parentId: walls[i], hinge: hinge(pt(left,y),pt(right,y)), foldAngle:90, side:'outside' });
        }
        // The cuts between adjacent flaps finish in a round relief just inside the wall.
        // Suppress the straight wall edge across each relief and add the curved cut instead.
        const flapInset = (index: number) => index === 0 ? 0 : Math.min(index === 2 ? 1 : 4.5, widths[index] / 4);
        for (let i = 1; i < walls.length; i++) for (const upper of [true, false]) {
            const joint = starts[i], y = upper ? 0 : D, direction = upper ? 1 : -1;
            const left = joint - flapInset(i - 1), right = joint + flapInset(i);
            const radius = (right - left) / 2, centre = (right + left) / 2;
            const curve = Array.from({ length: 13 }, (_, j) => {
                const angle = Math.PI - Math.PI * j / 12;
                return pt(centre + radius * Math.cos(angle), y + direction * radius * Math.sin(angle));
            });
            const prev = net.find(p => p.id === walls[i - 1])!, next = net.find(p => p.id === walls[i])!;
            if (left < joint) prev.bends = [...(prev.bends ?? []), { a: pt(left, y), b: pt(joint, y) }];
            if (right > joint) next.bends = [...(next.bends ?? []), { a: pt(joint, y), b: pt(right, y) }];
            next.slits = [...(next.slits ?? []), ...curve.slice(1).map((b, j) => ({ a: curve[j], b }))];
        }
        return applyArcOverlapReference(buildDielineResult(net, { bleed: bleed ?? 5, tidyBleed: true }), params);
    }
    if (params.options?.partyFavor) {
        const { L, W } = dims(params);
        const walls = ['back', 'side-1', 'front', 'side-2'] as const;
        const widths = [L, W, L, W];
        const starts = [0, L, L + W, 2 * L + W];
        const top = panels.filter(p => !p.id.startsWith('top-'));
        walls.forEach((wall, i) => {
            const x = starts[i], w = widths[i], shoulder = w * .5;
            // The circular lobes extend slightly past their endpoints. Reserve
            // room for that overhang as well as a visible gap between panels.
            const gap = Math.min(3, w * .025), tilt = 0.25, halfLobe = (w - 2 * gap) / 4;
            const radius = halfLobe / Math.cos(tilt);
            // At the 160 mm reference size the heart rises 199.38 mm from the wall.
            const rise = w * 1.246125;
            const centerY = -rise + radius;
            const edgeY = centerY + radius * Math.sin(tilt);
            const slitHalf = Math.min(1, w * .01), mid = x + w / 2;
            let polygon: Pt[] = [pt(x, 0), pt(x + w * .25, -shoulder), pt(x + gap, edgeY)];
            for (let j = 1; j <= 64; j++) {
                const a = Math.PI - tilt + Math.PI * j / 64;
                const px = x + gap + halfLobe + radius * Math.cos(a);
                if (i % 2 && px > mid - slitHalf) continue;
                polygon.push(pt(px, centerY + radius * Math.sin(a)));
            }
            const valleyY = centerY - radius * Math.sin(tilt), slitEnd = -w * .69;
            if (i % 2) {
                polygon.push(pt(mid - slitHalf, valleyY));
                polygon.push(pt(mid - slitHalf, slitEnd - slitHalf));
                for (let j = 0; j <= 12; j++) {
                    const a = Math.PI - Math.PI * j / 12;
                    polygon.push(pt(mid + slitHalf * Math.cos(a), slitEnd - slitHalf + slitHalf * Math.sin(a)));
                }
                polygon.push(pt(mid + slitHalf, valleyY));
            }
            for (let j = 0; j <= 64; j++) {
                const a = Math.PI + tilt + Math.PI * j / 64;
                if (i % 2 && j === 0) continue;
                const px = x + gap + 3 * halfLobe + radius * Math.cos(a);
                if (i % 2 && px < mid + slitHalf) continue;
                polygon.push(pt(px, centerY + radius * Math.sin(a)));
            }
            polygon.push(pt(x + w * .75, -shoulder), pt(x + w, 0));
            // Smooth the two joins where each outer arc meets its sloping side.
            polygon = fillet(polygon, polygon.length - 3, Math.min(3, w * .02), 8);
            polygon = fillet(polygon, 2, Math.min(3, w * .02), 8);
            const cornerRadius = Math.min(0.8, w * .005);
            polygon = fillet(polygon, polygon.length - 2, cornerRadius, 6);
            polygon = fillet(polygon, 1, cornerRadius, 6);
            top.push({ id: `party-heart-${i}`, name: 'Heart closure', polygon, hinge: hinge(pt(x, 0), pt(x + w, 0)), parentId: wall, foldAngle: 90, side: 'outside', creases: [{ a: pt(x + w * .25 + cornerRadius, -shoulder), b: pt(x + w * .75 - cornerRadius, -shoulder) }], ...(i % 2 ? {} : { holes: [roundedRect(mid - slitHalf, -w * .8, slitHalf * 2, w * .6, slitHalf, 8)] }) });
        });
        // The diamonds between the hearts are board too. Their boundary stays a
        // cut, so they are separate faces rather than extra fold lines.
        for (let i = 0; i < 3; i++) {
            const joint = starts[i + 1], left = widths[i], right = widths[i + 1];
            const edge = (w: number) => {
                const gap = Math.min(3, w * .025), tilt = .25;
                const radius = (w - 2 * gap) / (4 * Math.cos(tilt));
                return { gap, y: -w * 1.246125 + radius * (1 + Math.sin(tilt)) };
            };
            const a = edge(left), b = edge(right);
            top.push({ id: `party-between-${i}`, name: 'Board between heart flaps', polygon: [pt(joint, 0), pt(joint - left * .25, -left * .5), pt(joint - a.gap, a.y), pt(joint + b.gap, b.y), pt(joint + right * .25, -right * .5)], bends: [{ a: pt(joint - a.gap, a.y), b: pt(joint + b.gap, b.y) }], parentId: walls[i + 1], foldAngle: 0, side: 'outside' });
        }
        return applyPartyFavorReference(buildDielineResult(top, { bleed: bleed ?? 3, tidyBleed: true }), params);
    }
    return buildDielineResult(panels, { bleed, tidyBleed: bleed !== undefined });
}

export const generateReverseTuck = (params: BoxParams): DielineResult => tuckEnd(params, 'reverse');

export const generateStraightTuck = (params: BoxParams): DielineResult => tuckEnd(params, 'straight');

/** Tuck top, auto (crash) lock bottom: Pacdora's auto lock bottom box (10501002). */
export const generateAutoBottom = (params: BoxParams): DielineResult => tuckEnd(asTuckEnd(params), 'reverse');

/**
 * Macaron box (Pacdora 10263003, from its 60 × 60 × 180 mm sheet in 0.5 mm board: 252.5 × 324.5 mm flat): a
 * straight tuck end carton with a long window in its front. Inside and outside as Pacdora gives them.
 */
export function generateMacaron(asked: BoxParams): DielineResult {
    const params = asTuckEnd(asked);
    const { L, W, D, t } = dims(params);
    const bleed = resolveFlaps(params).bleed;
    const size = (wall: number, height = wall) => ({ length: round(L + wall), width: round(W + wall), depth: round(D + height) });
    return buildDielineResult(tuckEndPanels(params, 'straight'), {
        bleed,
        tidyBleed: asked.flapSizes?.bleed !== undefined,
        sizes: { inner: size(-t - 0.1, -3 * t - 0.1), knife: size(0), outer: size(t - 0.1), foldOffset: round(resolveFlaps(params).dustOffset) },
    });
}
