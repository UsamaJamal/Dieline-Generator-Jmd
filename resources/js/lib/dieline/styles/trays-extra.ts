import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, roundedRect, slot } from './options';
import { clamp, dims, DOWN, flap, hinge, LEFT, RIGHT, UP } from './parts';

export function selfLockTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const tabH = Math.max(2 * t, 3);
    const tabW = clamp(L * 0.12, 8, 30);
    const tabChamfer = tabH * 0.4;
    const inner = D - tabH;
    const corner = Math.min(L * 0.4, D * 2);
    const cornerTaper = Math.min(corner * 0.3, D * 0.3);
    const slotH = Math.max(2 * t, 2);
    const tabXs = [L * 0.25 - tabW / 2, L * 0.75 - tabW / 2];

    const innerWall = (id: 'back' | 'front', rim: number, dir: 1 | -1): Panel => {
        const free = rim + dir * inner;
        const tip = free + dir * tabH;
        const tabs = tabXs.flatMap((x) => [pt(x, free), pt(x + tabChamfer, tip), pt(x + tabW - tabChamfer, tip), pt(x + tabW, free)]);
        const polygon: Pt[] = [pt(t, rim), pt(t, free), ...tabs, pt(L - t, free), pt(L - t, rim)];
        return {
            id: `inner-${id}`,
            name: `Inner ${id === 'back' ? 'Back' : 'Front'} Wall`,
            polygon,
            hinge: hinge(pt(t, rim), pt(L - t, rim)),
            parentId: id,
            foldAngle: 180,
            foldStage: id === 'back' ? [0.62, 0.81] : [0.81, 1],
            side: 'inside',
        };
    };

    const slots = tabXs.flatMap((x) => [rect(x - 0.5, t, tabW + 1, slotH), rect(x - 0.5, W - t - slotH, tabW + 1, slotH)]);

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside', holes: slots },
        {
            id: 'back',
            name: 'Back',
            polygon: rect(0, -D, L, D),
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: rect(0, W, L, D),
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.42, 0.62],
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left',
            polygon: rect(-D, 0, D, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right',
            polygon: rect(L, 0, D, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.25],
            side: 'outside',
        },
        innerWall('back', -D, -1),
        innerWall('front', W + D, 1),
    ];

    const corners: [string, 'left' | 'right', number, number, Pt][] = [
        ['left-back', 'left', 0, -D, UP],
        ['left-front', 'left', 0, -D, DOWN],
        ['right-back', 'right', L, L + D, UP],
        ['right-front', 'right', L, L + D, DOWN],
    ];

    for (const [id, parentId, xBase, xRim, out] of corners) {
        const y = out === UP ? 0 : W;
        panels.push({
            id: `corner-${id}`,
            name: `Corner Flap ${id.replace('-', ' ')}`,
            polygon: flap(pt(xBase, y), pt(xRim, y), out, corner, 0, cornerTaper),
            hinge: hinge(pt(xBase, y), pt(xRim, y)),
            parentId,
            foldAngle: 90,
            foldStage: [0.18, 0.42],
            side: 'inside',
        });
    }

    return panels;
}

export function generateSelfLockTray(params: BoxParams): DielineResult {
    return buildDielineResult(selfLockTrayPanels(params));
}

/**
 * Bakery box with window laid out like Pacdora's (bakery_box, 200 × 150 × 51 mm). The base sits
 * in the middle. The back wall carries the lid, which carries a liner folding under it and a lock
 * tab. The front wall carries a band and a raised platform on three legs. The two side walls are
 * double, folding down over the corner wings. Length runs across the sheet and width down it.
 *
 *            [ liner (window)      ]
 *            [ lid (window) + tab  ]
 *     [wing] [ back                ] [wing]
 *  [in][side][ base                ][side][in]
 *     [wing] [ front (slot on top) ] [wing]
 *            [ band                ]
 *        [leg][ platform           ][leg]
 *            [ leg                 ]
 *
 * The four wings hook together in pairs along each side: each has a notch half the wall's height
 * deep, the back ones from the top and the front ones from the bottom. The lock tab tucks through
 * the slot on the crease between the front wall and its band. The front and side walls are 0.8 mm
 * lower than the back, under the lid's hinge.
 */
const BAKERY = {
    inset: 0.5,
    drop: 0.8,
    sideShort: 1.3,
    sideChamfer: 2.5,
    wingTop: 1.3,
    wingBottom: 3,
    wingChamfer: 3.5,
    wingFoot: 0.84,
    earW: 30,
    notchW: 19.3,
    cornerR: 8,
    bandInset: 1.3,
    legAngle: 15,
    tabW: 50,
    tabH: 25,
    tabFlare: 2,
    tabNeck: 1.5,
    tabCorner: 2.5,
    tabR: 8,
    slotExtra: 2,
    linerInset: 1,
    linerChamfer: 3,
    linerShort: 1.5,
    windowW: 0.665,
    windowH: 2 / 3,
    windowR: 13,
    windowGrow: 1.5,
} as const;

/** Points of a round of radius r joining the lines prev → c and c → next. */
function fillet(prev: Pt, c: Pt, next: Pt, r: number, segments: number): Pt[] {
    const unit = (p: Pt) => {
        const len = Math.hypot(p.x - c.x, p.y - c.y);
        return pt((p.x - c.x) / len, (p.y - c.y) / len);
    };
    const a = unit(prev);
    const b = unit(next);
    const half = Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y))) / 2;
    const d = r / Math.tan(half);
    const bis = Math.hypot(a.x + b.x, a.y + b.y);
    const centre = pt(c.x + ((a.x + b.x) / bis) * (r / Math.sin(half)), c.y + ((a.y + b.y) / bis) * (r / Math.sin(half)));
    const start = Math.atan2(c.y + a.y * d - centre.y, c.x + a.x * d - centre.x);
    let end = Math.atan2(c.y + b.y * d - centre.y, c.x + b.x * d - centre.x);
    if (end - start > Math.PI) end -= 2 * Math.PI;
    if (start - end > Math.PI) end += 2 * Math.PI;
    return arcPoints(centre, r, start, end, segments);
}

/** Where the polyline first crosses y = level, and the index of the point before the crossing. */
function crossing(line: Pt[], level: number): { at: Pt; index: number } | null {
    for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        if ((a.y - level) * (b.y - level) > 0 || a.y === b.y) continue;
        const k = (level - a.y) / (b.y - a.y);
        return { at: pt(a.x + (b.x - a.x) * k, level), index: i - 1 };
    }
    return null;
}

export function hingedLidTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const B = BAKERY;
    const cx = L / 2;
    const back = D;
    const low = D - B.drop;

    // Corner wings, drawn in (u along from the hinge, h up from the base) and then put on the sheet.
    const hLow = B.wingBottom;
    const hHigh = D - B.wingTop;
    const notchEnd = (W + 0.6) / 2;
    const earW = Math.min(B.earW, W * 0.2);
    const earR = Math.min(earW / 2, (hHigh - hLow) / 2);
    const notchStart = notchEnd - Math.min(B.notchW, W * 0.13);
    const wingLen = notchEnd + earW;
    const cornerR = Math.min(B.cornerR, (hHigh - hLow) / 4, earW / 2);
    const mid = D / 2 - 0.65;
    const wing = (x: number, dir: 1 | -1, yBase: number, up: 1 | -1, notchTop: boolean): Panel['polygon'] => {
        const put = (u: number, h: number) => pt(x + dir * u, yBase + up * h);
        const ear = (c: Pt, from: number, to: number, segments: number) => arcPoints(c, earR, from, to, segments).map((q) => put(q.x, q.y));
        const top = notchTop ? back - B.inset : low;
        const foot = [put(B.wingChamfer, hLow), put(0.13, B.wingFoot), put(0, B.wingFoot)];
        if (notchTop) {
            return [
                put(0, top),
                put(B.wingChamfer, hHigh),
                put(notchStart, hHigh),
                put(notchEnd - 0.87, mid - 0.29),
                put(notchEnd, mid + 0.05),
                ...ear(pt(notchEnd + earR, hHigh - earR), Math.PI, 0, 24),
                ...arcPoints(pt(wingLen - cornerR, hLow + cornerR), cornerR, 0, -Math.PI / 2, 8).map((q) => put(q.x, q.y)),
                ...foot,
            ];
        }
        return [
            put(0, top),
            put(B.wingChamfer, hHigh),
            ...arcPoints(pt(wingLen - cornerR, hHigh - cornerR), cornerR, Math.PI / 2, 0, 8).map((q) => put(q.x, q.y)),
            ...ear(pt(notchEnd + earR, hLow + earR), 0, -Math.PI, 24),
            put(notchEnd, mid - 0.05),
            put(notchEnd - 0.87, mid + 0.27),
            put(notchStart, hLow),
            ...foot,
        ];
    };
    const wingPanel = (id: string, name: string, x: number, dir: 1 | -1, wall: 'back' | 'front', stage: [number, number]): Panel => {
        const isBack = wall === 'back';
        const yBase = isBack ? 0 : W;
        const up = isBack ? -1 : 1;
        return {
            id,
            name,
            polygon: wing(x, dir, yBase, up, isBack),
            hinge: hinge(pt(x, yBase + up * B.wingFoot), pt(x, yBase + up * (isBack ? back - B.inset : low))),
            parentId: wall,
            foldAngle: 90,
            foldStage: stage,
            side: 'inside',
        };
    };

    // A wall's bottom corners step in to the wings' feet.
    const wallFoot = (y: number, up: 1 | -1, right: boolean) => {
        const x = right ? L : 0;
        const s = right ? -1 : 1;
        const pts = [pt(x, y), pt(x + s * (B.inset - 0.13), y + up * B.wingFoot), pt(x + s * B.inset, y + up * B.wingFoot)];
        return right ? pts.reverse() : pts;
    };

    // Lid, lock tab and liner.
    const lidFront = -back - (W - B.inset);
    const lidCy = (lidFront - back) / 2;
    const tabW = Math.min(B.tabW, L * 0.25);
    const tabH = Math.min(B.tabH, D / 2 - 0.5);
    const tabR = Math.min(B.tabR, tabW / 2 - B.tabCorner - 1, tabH / 2);
    const neck = (s: 1 | -1) => pt(cx + s * (tabW / 2 + B.tabFlare), lidFront - B.tabNeck);
    const corner = (s: 1 | -1) => pt(cx + s * (tabW / 2 - B.tabCorner), lidFront - tabH);
    const tabOutline: Pt[] = [
        pt(cx - tabW / 2, lidFront),
        neck(-1),
        ...fillet(neck(-1), corner(-1), corner(1), tabR, 8),
        ...fillet(corner(-1), corner(1), neck(1), tabR, 8),
        neck(1),
        pt(cx + tabW / 2, lidFront),
    ];

    const hasWindow = !!params.options?.window;
    const winW = L * B.windowW;
    const winH = W * B.windowH;
    const winR = Math.min(B.windowR, winW / 6, winH / 6);
    const lidWindow = hasWindow ? [roundedRect(cx - winW / 2, lidCy - winH / 2, winW, winH, winR, 16)] : undefined;

    // The liner's window: the lid's, mirrored about the lid's front crease and 1.5 mm larger all round.
    const linerTop = lidFront - (W - B.linerShort);
    const near = 2 * lidFront - (lidCy - winH / 2) + B.windowGrow;
    const far = 2 * lidFront - (lidCy + winH / 2) - B.windowGrow;
    const [wx0, wx1] = [cx - winW / 2 - B.windowGrow, cx + winW / 2 + B.windowGrow];
    const linerSides: Pt[] = [
        pt(L - B.inset, lidFront),
        pt(L - B.linerInset, lidFront - B.linerChamfer),
        pt(L - B.linerInset, linerTop),
        pt(B.linerInset, linerTop),
        pt(B.linerInset, lidFront - B.linerChamfer),
        pt(B.inset, lidFront),
    ];
    // The tab reaches into the liner's window: the two openings are one, the liner a frame open at the tab.
    const left = hasWindow ? crossing(tabOutline, near) : null;
    const right = hasWindow ? crossing([...tabOutline].reverse(), near) : null;
    const reaches = !!left && !!right && left.at.x > wx0 && right.at.x < wx1;
    const linerPolygon: Pt[] = reaches
        ? [
              ...tabOutline.slice(0, left.index + 1),
              left.at,
              pt(wx0, near),
              pt(wx0, far),
              pt(wx1, far),
              pt(wx1, near),
              right.at,
              ...tabOutline.slice(tabOutline.length - 1 - right.index),
              ...linerSides,
          ]
        : [...tabOutline, ...linerSides];
    const linerHoles = hasWindow && !reaches && near - far > 10 ? [rect(wx0, far, wx1 - wx0, near - far)] : undefined;

    // Front: the slot for the lock tab sits on the crease between the wall and its band, half in each.
    const top = W + low;
    const hw = tabW / 2 + B.slotExtra;
    const slotUnder = [
        pt(cx - hw + 0.11, top),
        pt(cx - hw + 0.29, top - 0.71),
        pt(cx - hw + 1, top - 1),
        pt(cx + hw - 0.9, top - 1),
        pt(cx + hw - 0.04, top - 0.29),
        pt(cx + hw, top),
    ];
    const slotOver = [
        pt(cx - hw + 0.11, top),
        pt(cx - hw + 0.04, top + 0.29),
        pt(cx - hw + 0.9, top + 1),
        pt(cx + hw - 1, top + 1),
        pt(cx + hw - 0.53, top + 0.88),
        pt(cx + hw, top),
    ];
    const band = D / 2 + 0.5;
    const platTop = top + band;
    const platD = W - B.drop;
    const platX0 = B.bandInset;
    const platX1 = L - B.bandInset;
    const legH = low - band - B.inset;
    const legTaper = legH * Math.tan((B.legAngle * Math.PI) / 180);
    const PLATFORM_STAGE: [number, number] = [0.5, 0.72];

    // Side walls: the outer wall as high as the front, the inner one folding down over the wings.
    // It stops a hair short of flat (its free edge 0.3 mm in), so it closes on the wings' face
    // instead of through it, and is drawn three boards in, inside both wings.
    const sideFold = 180 - (Math.asin(0.3 / (D - B.sideShort)) * 180) / Math.PI;
    const innerSide = (x: number, dir: 1 | -1): Pt[] => [
        pt(x, 0),
        pt(x + dir * B.sideChamfer, B.inset),
        pt(x + dir * (D - B.sideShort), B.inset),
        pt(x + dir * (D - B.sideShort), W - B.inset),
        pt(x + dir * B.sideChamfer, W - B.inset),
        pt(x, W),
    ];

    return [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back',
            name: 'Back Wall',
            polygon: [...wallFoot(0, -1, false), pt(B.inset, -back), pt(L - B.inset, -back), ...wallFoot(0, -1, true)],
            hinge: hinge(pt(0, 0), pt(L, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.12],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front Wall',
            polygon: [...wallFoot(W, 1, false), pt(B.inset, top), ...slotUnder, pt(L - B.inset, top), ...wallFoot(W, 1, true)],
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.12],
            side: 'outside',
        },
        wingPanel('back-wing-left', 'Back Lock Wing Left', B.inset, -1, 'back', [0.12, 0.2]),
        wingPanel('back-wing-right', 'Back Lock Wing Right', L - B.inset, 1, 'back', [0.12, 0.2]),
        wingPanel('front-wing-left', 'Front Lock Wing Left', B.inset, -1, 'front', [0.18, 0.26]),
        wingPanel('front-wing-right', 'Front Lock Wing Right', L - B.inset, 1, 'front', [0.18, 0.26]),
        {
            id: 'left',
            name: 'Left Wall',
            polygon: rect(-low, 0, low, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.26, 0.38],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right Wall',
            polygon: rect(L, 0, low, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.26, 0.38],
            side: 'outside',
        },
        {
            id: 'left-outer',
            name: 'Left Lock Wall',
            polygon: innerSide(-low, -1),
            hinge: hinge(pt(-low, 0), pt(-low, W)),
            parentId: 'left',
            foldAngle: sideFold,
            foldStage: [0.38, 0.5],
            side: 'inside',
            stackLayer: -3,
        },
        {
            id: 'right-outer',
            name: 'Right Lock Wall',
            polygon: innerSide(L + low, 1),
            hinge: hinge(pt(L + low, 0), pt(L + low, W)),
            parentId: 'right',
            foldAngle: sideFold,
            foldStage: [0.38, 0.5],
            side: 'inside',
            stackLayer: -3,
        },
        {
            id: 'front-neck',
            name: 'Front Fold-Over Band',
            polygon: [
                pt(B.inset, top),
                ...slotOver,
                pt(L - B.inset, top),
                pt(platX1, top + B.inset),
                pt(platX1, platTop),
                pt(platX0, platTop),
                pt(platX0, top + B.inset),
            ],
            hinge: hinge(pt(B.inset, top), pt(L - B.inset, top)),
            // The slot breaks the crease: a 'bend' hinge draws none, these two halves do.
            hingeKind: 'bend',
            creases: [hinge(pt(B.inset, top), slotUnder[0]), hinge(pt(cx + hw, top), pt(L - B.inset, top))],
            parentId: 'front',
            foldAngle: 180,
            foldStage: PLATFORM_STAGE,
            foldCurve: [
                { at: 0.25, angle: 0 },
                { at: 0.65, angle: 180 },
            ],
            side: 'inside',
            stackLayer: -2,
        },
        {
            id: 'front-platform',
            name: 'Inner Display Platform',
            polygon: rect(platX0, platTop, platX1 - platX0, platD),
            hinge: hinge(pt(platX0, platTop), pt(platX1, platTop)),
            parentId: 'front-neck',
            foldAngle: -90,
            foldStage: PLATFORM_STAGE,
            foldCurve: [
                { at: 0.25, angle: 0 },
                { at: 0.65, angle: -180 },
            ],
            side: 'outside',
        },
        {
            id: 'front-platform-left',
            name: 'Platform Leg Left',
            polygon: flap(pt(platX0, platTop + B.inset), pt(platX0, platTop + platD), LEFT, legH, legTaper),
            hinge: hinge(pt(platX0, platTop + B.inset), pt(platX0, platTop + platD)),
            parentId: 'front-platform',
            foldAngle: 90,
            foldStage: PLATFORM_STAGE,
            foldCurve: [{ at: 0.25, angle: 90 }],
            side: 'inside',
            stackLayer: 2,
        },
        {
            id: 'front-platform-right',
            name: 'Platform Leg Right',
            polygon: flap(pt(platX1, platTop + B.inset), pt(platX1, platTop + platD), RIGHT, legH, legTaper),
            hinge: hinge(pt(platX1, platTop + B.inset), pt(platX1, platTop + platD)),
            parentId: 'front-platform',
            foldAngle: 90,
            foldStage: PLATFORM_STAGE,
            foldCurve: [{ at: 0.25, angle: 90 }],
            side: 'inside',
            stackLayer: 2,
        },
        {
            id: 'front-platform-back',
            name: 'Platform Leg Back',
            polygon: flap(pt(platX0, platTop + platD), pt(platX1, platTop + platD), DOWN, legH, legTaper),
            hinge: hinge(pt(platX0, platTop + platD), pt(platX1, platTop + platD)),
            parentId: 'front-platform',
            foldAngle: 90,
            foldStage: PLATFORM_STAGE,
            // Folded flat under the platform while it stands, it keeps pointing down as the
            // platform swings in, so its edge never reaches past the back wall.
            foldCurve: [
                { at: 0.25, angle: 180 },
                { at: 0.65, angle: 180 },
            ],
            side: 'inside',
        },
        {
            id: 'lid',
            name: 'Lid',
            polygon: rect(B.inset, lidFront, L - 2 * B.inset, W - B.inset),
            hinge: hinge(pt(B.inset, -back), pt(L - B.inset, -back)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.8, 0.95],
            side: 'outside',
            ...(lidWindow ? { holes: lidWindow } : {}),
        },
        {
            id: 'lid-inner',
            name: 'Lid Liner',
            polygon: linerPolygon,
            hinge: hinge(pt(B.inset, lidFront), pt(L - B.inset, lidFront)),
            parentId: 'lid',
            foldAngle: 180,
            foldStage: [0.72, 0.8],
            side: 'inside',
            stackLayer: -1,
            ...(linerHoles ? { holes: linerHoles } : {}),
        },
        {
            id: 'lid-tab',
            name: 'Lid Lock Tab',
            polygon: tabOutline,
            hinge: hinge(pt(cx - tabW / 2, lidFront), pt(cx + tabW / 2, lidFront)),
            parentId: 'lid',
            foldAngle: 90,
            foldFollow: 'tuck',
            foldStage: [0.85, 1],
            side: 'inside',
        },
    ];
}

export function generateHingedLidTray(params: BoxParams): DielineResult {
    return buildDielineResult(hingedLidTrayPanels(params));
}

/**
 * Counter display tray laid out like Pacdora's (display_tray_box, 312 × 202 × 101 mm): the base
 * in the middle, a low front wall (half the height) and a full back wall, each a double wall
 * (outer wall, a 5 mm top band, an inner wall whose two lock tabs go down through slots on the
 * base's crease), and two side walls sloping from the front's height to the full height halfway
 * back, each with a corner flap at either end that folds in between the outer and inner walls.
 * Length runs front to back (the base's long side), width across.
 *
 *            [inner front + tabs]
 *            [ band             ]
 *     [flap] [ front (low)      ] [flap]
 *    [ side ][ base             ][ side ]
 *     [flap] [ back             ] [flap]
 *            [ band             ]
 *            [inner back + tabs ]
 */
const DISPLAY = {
    /** Relief round at each side's corner flaps, the inset of flaps and inner walls, the chamfers. */
    relief: 1.5,
    /** Top band of the double walls: the gap between outer and inner wall. */
    band: 5,
    /** The inner walls stop this much short of their outer wall's height (then the tabs). */
    innerShort: 2.25,
    tabH: 3.75,
    tabW: 36,
    tabChamfer: 1.5,
    /** Lock tabs and their slots, either side of the middle. */
    tabOffset: 40,
    slotW: 40,
    slotH: 5,
    /** Corner flaps reach this share of the width along their wall. */
    flapReach: 79.5 / 202,
} as const;

export function displayPanels(params: BoxParams): Panel[] {
    const { L: Y, W: X, D } = dims(params);
    const { relief: R, band, tabH, tabChamfer: tc } = DISPLAY;
    // The front wall is half the height; the sides slope up from it to the full height halfway back.
    const H = Math.min(D, D / 2 + 0.5);
    const slopeEnd = Y / 2 - 0.5;
    const flapLen = Math.min(DISPLAY.flapReach * X, X / 2 - R);
    const tabOffset = Math.min(DISPLAY.tabOffset, X * 0.2);
    const tabW = Math.min(DISPLAY.tabW, X * 0.18);
    const slotW = tabW + DISPLAY.slotW - DISPLAY.tabW;
    const tabCentres = [X / 2 - tabOffset, X / 2 + tabOffset];

    const slots = tabCentres.flatMap((cx) => [
        slot(cx, DISPLAY.slotH / 2, slotW, DISPLAY.slotH),
        slot(cx, Y - DISPLAY.slotH / 2, slotW, DISPLAY.slotH),
    ]);

    /** Outer wall, band and inner wall (with its tabs) on the base edge y = edge, going out by dir. */
    const doubleWall = (id: 'front' | 'back', name: string, edge: number, height: number, dir: 1 | -1, stages: [number, number][]): Panel[] => {
        const rim = edge + dir * height;
        const fold = rim + dir * band;
        const free = fold + dir * (height - DISPLAY.innerShort);
        const tip = free + dir * tabH;
        // Band and inner wall turn in together like hands do it: the inner wall swings down inside,
        // then, the band settling, its tabs go straight down the middle of the slots. Angles in
        // the section across the wall: the band at b from upright, the inner wall a further g, its
        // tab tips (reach from the band's edge) kept over the slot's middle for the last third.
        const reach = height - DISPLAY.innerShort + tabH;
        const lean = Math.atan((band - DISPLAY.slotH / 2) / height);
        const overSlot = band - reach * Math.sin(lean);
        const deg = (r: number) => (r * 180) / Math.PI;
        const innerAt = (b: number) => 180 - deg(Math.asin((overSlot - band * Math.sin((b * Math.PI) / 180)) / reach)) - b;
        const frames = [60, 70, 80].map((b, i) => ({ at: 0.5 + i / 6, band: b, inner: innerAt(b) }));
        const tabs = tabCentres.flatMap((cx) => [
            pt(cx - tabW / 2 - tc, free),
            pt(cx - tabW / 2, tip),
            pt(cx + tabW / 2, tip),
            pt(cx + tabW / 2 + tc, free),
        ]);
        return [
            {
                id,
                name,
                polygon: rect(0, Math.min(edge, rim), X, height),
                hinge: hinge(pt(0, edge), pt(X, edge)),
                parentId: 'base',
                foldAngle: 90,
                foldStage: stages[0],
                side: 'outside',
            },
            {
                id: `${id}-band`,
                name: `${name} Top Band`,
                polygon: [pt(0, rim), pt(X, rim), pt(X - R, fold), pt(R, fold)],
                hinge: hinge(pt(0, rim), pt(X, rim)),
                parentId: id,
                foldAngle: 90,
                foldStage: stages[1],
                foldCurve: frames.map(({ at, band: angle }) => ({ at, angle })),
                side: 'outside',
            },
            {
                id: `inner-${id}`,
                name: `Inner ${name}`,
                polygon: [pt(R, fold), pt(R, free), ...tabs, pt(X - R, free), pt(X - R, fold)],
                hinge: hinge(pt(R, fold), pt(X - R, fold)),
                parentId: `${id}-band`,
                // Leaning in a touch, so its tabs go down the middle of the slots, not along their edge.
                foldAngle: 90 + deg(lean),
                foldStage: stages[1],
                foldCurve: frames.map(({ at, inner: angle }) => ({ at, angle })),
                side: 'inside',
            },
        ];
    };

    // Left side and its corner flaps; the right side is its mirror image.
    const front = pt(-R, 0);
    const back = pt(-R, Y);
    const leftSide: Pt[] = [
        pt(0, 0),
        pt(0, Y),
        ...arcPoints(back, R, 0, -Math.PI / 2, 4).slice(1),
        pt(-D, Y - R),
        pt(-D, slopeEnd),
        pt(-H, R),
        ...arcPoints(front, R, Math.PI / 2, 0, 4).slice(0, -1),
    ];
    const leftFront: Pt[] = [pt(-H, R), pt(-H + R, 0), pt(-H + R, -flapLen), pt(-2 * R, -flapLen), ...arcPoints(front, R, Math.PI, Math.PI / 2, 4)];
    const leftBack: Pt[] = [
        ...arcPoints(back, R, -Math.PI / 2, -Math.PI, 4),
        pt(-2 * R, Y + flapLen),
        pt(-D + R, Y + flapLen),
        pt(-D + R, Y),
        pt(-D, Y - R),
    ];
    const mirror = (poly: Pt[]) => poly.map((q) => pt(X - q.x, q.y)).reverse();
    const mirrorSeg = (a: Pt, b: Pt) => hinge(pt(X - b.x, b.y), pt(X - a.x, a.y));

    const sides: Panel[] = (['left', 'right'] as const).flatMap((side) => {
        const right = side === 'right';
        const poly = (p: Pt[]) => (right ? mirror(p) : p);
        const seg = (a: Pt, b: Pt) => (right ? mirrorSeg(a, b) : hinge(a, b));
        const name = right ? 'Right' : 'Left';
        return [
            {
                id: side,
                name,
                polygon: poly(leftSide),
                hinge: seg(pt(0, 0), pt(0, Y)),
                parentId: 'base',
                foldAngle: 90,
                foldStage: [0, 0.25],
                side: 'outside',
            },
            {
                id: `corner-front-${side}`,
                name: `Corner Flap Front ${name}`,
                polygon: poly(leftFront),
                hinge: seg(pt(-H, R), pt(-R, R)),
                parentId: side,
                foldAngle: 90,
                foldStage: [0.25, 0.42],
                side: 'inside',
            },
            {
                id: `corner-back-${side}`,
                name: `Corner Flap Back ${name}`,
                polygon: poly(leftBack),
                hinge: seg(pt(-D, Y - R), pt(-R, Y - R)),
                parentId: side,
                foldAngle: 90,
                foldStage: [0.25, 0.42],
                side: 'inside',
            },
        ] satisfies Panel[];
    });

    return [
        { id: 'base', name: 'Base', polygon: rect(0, 0, X, Y), foldAngle: 0, side: 'outside', holes: slots },
        ...sides,
        // The back's double wall turns in first, then the front's, each locking over the corner flaps.
        ...doubleWall('back', 'Back', Y, D, 1, [
            [0.42, 0.6],
            [0.6, 0.8],
        ]),
        ...doubleWall('front', 'Front', 0, H, -1, [
            [0.42, 0.6],
            [0.8, 1],
        ]),
    ];
}

export function generateDisplay(params: BoxParams): DielineResult {
    return buildDielineResult(displayPanels(params));
}

/**
 * Box insert laid out like Pacdora's (insert with circular holes, 300 × 200 × 60 mm): a top with
 * a grid of holes and a plain wall on each side, standing as legs under it, with no corner flaps.
 * Each wall stops 1 mm short of the top's corners, and a 1 mm quarter round is cut out of each
 * corner where the creases meet. A hole is 0.6 of the smaller grid cell across, with half a hole
 * between holes (never wider apart than a cell), the grid centred on the top.
 */
const INSERT = { inset: 1, relief: 1, hole: 0.6, gap: 0.5, segments: 48 } as const;

export function insertPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const grid = params.options?.holes ?? { rows: 2, cols: 3, shape: 'round' as const };
    const rows = clamp(Math.round(grid.rows), 1, 12);
    const cols = clamp(Math.round(grid.cols), 1, 12);
    const cellL = L / cols;
    const cellW = W / rows;
    const size = Math.min(cellL, cellW) * INSERT.hole;
    const stepX = Math.min(size * (1 + INSERT.gap), cellL);
    const stepY = Math.min(size * (1 + INSERT.gap), cellW);
    const holes: Pt[][] = [];

    if (size >= 5) {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cx = L / 2 + (c - (cols - 1) / 2) * stepX;
                const cy = W / 2 + (r - (rows - 1) / 2) * stepY;
                holes.push(
                    grid.shape === 'square'
                        ? roundedRect(cx - size / 2, cy - size / 2, size, size, size * 0.12)
                        : circle(cx, cy, size / 2, INSERT.segments),
                );
            }
        }
    }

    const i = INSERT.inset;
    // Corner reliefs, each turning round the corner on the top's side, the outline running clockwise.
    const relief = (x: number, y: number, from: number) => arcPoints(pt(x, y), INSERT.relief, from, from - Math.PI / 2, 4);
    const wall = (id: string, name: string, polygon: Pt[], a: Pt, b: Pt, stage: [number, number]): Panel => ({
        id,
        name,
        polygon,
        hinge: hinge(a, b),
        parentId: 'base',
        foldAngle: 90,
        foldStage: stage,
        side: 'outside',
    });

    return [
        {
            id: 'base',
            name: 'Top',
            polygon: [...relief(0, 0, Math.PI / 2), ...relief(L, 0, Math.PI), ...relief(L, W, (3 * Math.PI) / 2), ...relief(0, W, 0)],
            foldAngle: 0,
            side: 'outside',
            holes,
        },
        wall('back', 'Back', rect(i, -D, L - 2 * i, D), pt(i, 0), pt(L - i, 0), [0, 0.5]),
        wall('front', 'Front', rect(i, W, L - 2 * i, D), pt(i, W), pt(L - i, W), [0, 0.5]),
        wall('left', 'Left', rect(-D, i, D, W - 2 * i), pt(0, i), pt(0, W - i), [0.5, 1]),
        wall('right', 'Right', rect(L, i, D, W - 2 * i), pt(L, i), pt(L, W - i), [0.5, 1]),
    ];
}

export function generateInsert(params: BoxParams): DielineResult {
    return buildDielineResult(insertPanels(params));
}
