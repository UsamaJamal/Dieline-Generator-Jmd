import { isInsert310016 } from './insert310016';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { insertDetails } from '../constructionFlaps';
import { resolveFlaps } from '../flaps';
import { arcPoints, polygonToPath, pt, rect, segmentToPath, translate } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import { display171002Stock } from './display171002Stock';
import { buildDielineResult } from '../result';
import { circle, roundedRect, slot } from './options';
import { dims, DOWN, flap, hinge, LEFT, RIGHT } from './parts';
import { generatePizzaBox } from './pizza';
import { bakeryProfile, bakeryWhite350Bleed } from './bakery156221';
import { bakery156221Board, bakery156221Row, bakery156221Sheet } from './bakery156221Editor';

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
 * lower than the back, under the lid's hinge. The flap sizes are in flapSpecs.ts.
 */
const BAKERY = {
    inset: 0.5,
    drop: 0.8,
    wingTop: 1.3,
    wingBottom: 3,
    wingChamfer: 3.5,
    wingFoot: 0.84,
    bandInset: 1.3,
    tabFlare: 2,
    tabNeck: 1.5,
    tabCorner: 2.5,
    slotExtra: 2,
    linerInset: 1,
    linerChamfer: 3,
    windowW: 0.665,
    windowH: 2 / 3,
    windowR: 13,
    windowGrow: 1.5,
} as const;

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

function crossing(line: Pt[], level: number): { at: Pt; index: number } | null {
    for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        if ((a.y - level) * (b.y - level) > 0 || a.y === b.y) continue;
        const k = (level - a.y) / (b.y - a.y);
        return { at: pt(a.x + (b.x - a.x) * k, level), index: i - 1 };
    }
    return null;
}

// 156221, measured on the new White 350 preset only. A custom 0.5 mm
// board does not establish the same cutting rule.
function bakeryRelief(params: BoxParams) {
    return params.construction === 'folding' && params.unit === 'mm'
        && Object.entries(params.options ?? {}).every(([k, v]) => !v || k === 'window')
        && params.measuredPaperPreset && params.measuredEditorStock === 'white-350g'
        && bakeryProfile(params)?.t === .5;
}

export function hingedLidTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const m = bakeryProfile(params);
    const relieved = bakeryRelief(params);
    const B = m ? { ...BAKERY, inset: m.inset, linerInset: 2*m.inset, wingTop: D - m.wingTop, wingFoot: m.inset,
        bandInset: m.platformInset } : { ...BAKERY };
    // In another size than the measured one, what the board moves from White 350.
    const own = m ? undefined : bakery156221Board(params);
    if (own) Object.assign(B, { inset: B.inset + own.inset, linerInset: B.linerInset + 2 * own.inset, bandInset: B.bandInset + own.bandInset });
    const flaps = resolveFlaps(params);
    // The catalogue's box keeps its fine curves at every size: the print margin follows them.
    const fine = relieved || (!!params.measuredPaperPreset && !!params.options?.window);
    const cx = L / 2;
    const back = D;
    const low = m?.low ?? D - B.drop + (own?.low ?? 0);
    const sideHeight = m?.sideHeight ?? D - B.drop + (own?.sideHeight ?? 0);

    const hLow = B.wingBottom;
    const hHigh = D - B.wingTop;
    const notchEnd = m?.notchEnd ?? (W + 0.6) / 2 + (own?.notchEnd ?? 0);
    const earW = flaps.wing;
    const earR = Math.min(earW / 2, (hHigh - hLow) / 2);
    const notchStart = m?.notchStart ?? notchEnd - flaps.wingNotch;
    const wingLen = notchEnd + earW;
    const cornerR = flaps.wingRadius;
    const mid = D / 2 - 0.65;
    const wing = (x: number, dir: 1 | -1, yBase: number, up: 1 | -1, notchTop: boolean): Panel['polygon'] => {
        const put = (u: number, h: number) => pt(x + dir * u, yBase + up * h);
        const ear = (c: Pt, from: number, to: number, segments: number) => arcPoints(c, earR, from, to, segments).map((q) => put(q.x, q.y));
        const top = notchTop ? back - B.inset : low;
        // A 0.5 mm relief links the diagonal wing foot to the quarter
        // circle cut into the wall below. Its centre lies on the side score.
        const foot = relieved ? [put(B.wingChamfer, hLow),
            ...arcPoints(pt(B.inset, B.wingFoot), B.inset, Math.atan2(.421932788, -.268277323), Math.PI, 10)
                .map(p => put(p.x, p.y))]
            : m ? [put(B.wingChamfer, hLow), put(0, B.wingFoot)]
            : [put(B.wingChamfer, hLow), put(0.13, B.wingFoot), put(0, B.wingFoot)];
        const tip = m ? arcPoints(pt(notchEnd - m.t, notchTop ? m.rearEnd : m.frontEnd), m.t,
            notchTop ? m.rearAngle : 0, notchTop ? 0 : m.frontAngle, 12).map(p => put(p.x, p.y)) : undefined;
        if (notchTop) {
            return [
                put(0, top),
                put(B.wingChamfer, hHigh),
                put(notchStart, hHigh),
                ...(tip ?? [put(notchEnd - .87, mid - .29), put(notchEnd, mid + .05)]),
                ...ear(pt(notchEnd + earR, hHigh - earR), Math.PI, 0, fine ? 64 : 24),
                ...arcPoints(pt(wingLen - cornerR, hLow + cornerR), cornerR, 0, -Math.PI / 2, fine ? 24 : 8).map((q) => put(q.x, q.y)),
                ...foot,
            ];
        }
        return [
            put(0, top),
            put(B.wingChamfer, hHigh),
            ...arcPoints(pt(wingLen - cornerR, hHigh - cornerR), cornerR, Math.PI / 2, 0, fine ? 24 : 8).map((q) => put(q.x, q.y)),
            ...ear(pt(notchEnd + earR, hLow + earR), 0, -Math.PI, fine ? 64 : 24),
            ...(tip ?? [put(notchEnd, mid - .05), put(notchEnd - .87, mid + .27)]),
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

    const wallFoot = (y: number, up: 1 | -1, right: boolean) => {
        const x = right ? L : 0;
        const s = right ? -1 : 1;
        if (relieved) {
            const corner = arcPoints(pt(x, y + up * B.wingFoot), B.inset, -up * Math.PI / 2,
                right ? -up * Math.PI : 0, 12);
            return right ? corner.reverse() : corner;
        }
        if (m) {
            const corner = [pt(x, y), pt(x + s * B.inset, y + up * B.wingFoot)];
            return right ? corner.reverse() : corner;
        }
        const pts = [pt(x, y), pt(x + s * (B.inset - 0.13), y + up * B.wingFoot), pt(x + s * B.inset, y + up * B.wingFoot)];
        return right ? pts.reverse() : pts;
    };

    const lidFront = m?.lidFront ?? -back - (W - BAKERY.inset) + (own?.lidFront ?? 0);
    const lidCy = (lidFront - back) / 2;
    const { lidTabWidth: tabW, lidTab: tabH, lidTabRadius: tabR } = flaps;
    const neck = (s: 1 | -1) => pt(cx + s * (tabW / 2 + B.tabFlare), lidFront - B.tabNeck);
    const corner = (s: 1 | -1) => pt(cx + s * (tabW / 2 - B.tabCorner), lidFront - tabH);
    const tabOutline: Pt[] = [
        pt(cx - tabW / 2, lidFront),
        neck(-1),
        ...fillet(neck(-1), corner(-1), corner(1), tabR, fine ? 24 : 8),
        ...fillet(corner(-1), corner(1), neck(1), tabR, fine ? 24 : 8),
        neck(1),
        pt(cx + tabW / 2, lidFront),
    ];

    const hasWindow = !!params.options?.window;
    const winW = L * B.windowW;
    const winH = W * B.windowH;
    const winR = Math.min(B.windowR, winW / 6, winH / 6);
    const lidWindow = hasWindow ? [roundedRect(cx - winW / 2, lidCy - winH / 2, winW, winH, winR, fine ? 32 : 16)] : undefined;

    const linerTop = lidFront - (m?.liner ?? flaps.liner + (own?.liner ?? 0));
    const near = m ? m.windowStart + 103 : 2 * lidFront - (lidCy - winH / 2) + B.windowGrow;
    const far = m?.windowStart ?? 2 * lidFront - (lidCy + winH / 2) - B.windowGrow;
    const [wx0, wx1] = [cx - winW / 2 - B.windowGrow, cx + winW / 2 + B.windowGrow];
    const linerSides: Pt[] = [
        pt(L - B.inset, lidFront),
        pt(L - B.linerInset, lidFront - B.linerChamfer),
        pt(L - B.linerInset, linerTop),
        pt(B.linerInset, linerTop),
        pt(B.linerInset, lidFront - B.linerChamfer),
        pt(B.inset, lidFront),
    ];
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

    const top = W + low;
    const hw = tabW / 2 + B.slotExtra;
    const splitSlot = (sign: number) => {
        const radius = Math.min(1, 2 * dims(params).t);
        const left = arcPoints(pt(cx - hw + radius, top), radius, Math.PI, Math.PI - sign * Math.PI / 2, 10);
        const right = arcPoints(pt(cx + hw - radius, top), radius, sign * Math.PI / 2, 0, 10);
        return [...left, ...right];
    };
    const slotUnder = m ? splitSlot(-1) : [
        pt(cx - hw + 0.11, top),
        pt(cx - hw + 0.29, top - 0.71),
        pt(cx - hw + 1, top - 1),
        pt(cx + hw - 0.9, top - 1),
        pt(cx + hw - 0.04, top - 0.29),
        pt(cx + hw, top),
    ];
    const slotOver = m ? splitSlot(1) : [
        pt(cx - hw + 0.11, top),
        pt(cx - hw + 0.04, top + 0.29),
        pt(cx - hw + 0.9, top + 1),
        pt(cx + hw - 1, top + 1),
        pt(cx + hw - 0.53, top + 0.88),
        pt(cx + hw, top),
    ];
    const band = m?.band ?? flaps.platform + (own?.band ?? 0);
    const platTop = top + band;
    const platD = m?.platformDepth ?? W - B.drop + (own?.platformDepth ?? 0);
    const platX0 = B.bandInset;
    const platX1 = L - B.bandInset;
    const legH = m?.legH ?? D - B.drop - flaps.platform - BAKERY.inset + (own?.legH ?? 0);
    const legTaper = legH * Math.tan((flaps.legAngle * Math.PI) / 180);
    const PLATFORM_STAGE: [number, number] = [0.5, 0.72];

    const innerWall = m?.innerWall ?? flaps.innerWall + (own?.innerWall ?? 0);
    const chamfer = m?.innerChamfer ?? flaps.innerChamfer;
    const offset = m?.sideOffset ?? B.inset;
    const sideFold = 180 - (Math.asin(0.3 / innerWall) * 180) / Math.PI;
    const innerSide = (x: number, dir: 1 | -1): Pt[] => [
        pt(x, 0),
        pt(x + dir * chamfer, offset),
        pt(x + dir * innerWall, offset),
        pt(x + dir * innerWall, W - offset),
        pt(x + dir * chamfer, W - offset),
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
            foldStage: [0.06, 0.22],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front Wall',
            polygon: [...wallFoot(W, 1, false), pt(B.inset, top), ...slotUnder, pt(L - B.inset, top), ...wallFoot(W, 1, true)],
            hinge: hinge(pt(0, W), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.06, 0.22],
            side: 'outside',
        },
        wingPanel('back-wing-left', 'Back Lock Wing Left', B.inset, -1, 'back', [0, 0.06]),
        wingPanel('back-wing-right', 'Back Lock Wing Right', L - B.inset, 1, 'back', [0, 0.06]),
        wingPanel('front-wing-left', 'Front Lock Wing Left', B.inset, -1, 'front', [0, 0.06]),
        wingPanel('front-wing-right', 'Front Lock Wing Right', L - B.inset, 1, 'front', [0, 0.06]),
        {
            id: 'left',
            name: 'Left Wall',
            polygon: rect(-sideHeight, 0, sideHeight, W),
            hinge: hinge(pt(0, 0), pt(0, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.26, 0.38],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right Wall',
            polygon: rect(L, 0, sideHeight, W),
            hinge: hinge(pt(L, 0), pt(L, W)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.26, 0.38],
            side: 'outside',
        },
        {
            id: 'left-outer',
            name: 'Left Lock Wall',
            polygon: innerSide(-sideHeight, -1),
            hinge: hinge(pt(-sideHeight, 0), pt(-sideHeight, W)),
            parentId: 'left',
            foldAngle: sideFold,
            foldStage: [0.38, 0.5],
            side: 'inside',
            stackLayer: -3,
        },
        {
            id: 'right-outer',
            name: 'Right Lock Wall',
            polygon: innerSide(L + sideHeight, 1),
            hinge: hinge(pt(L + sideHeight, 0), pt(L + sideHeight, W)),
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
            foldCurve: [
                { at: 0.25, angle: 180 },
                { at: 0.65, angle: 180 },
            ],
            side: 'inside',
        },
        {
            id: 'lid',
            name: 'Lid',
            polygon: rect(B.inset, lidFront, L - 2 * B.inset, -back - lidFront),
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
    if (!params.options?.window) return generatePizzaBox(params);
    const measured = bakery156221Row(params);
    if (measured) return bakery156221Sheet(hingedLidTrayPanels(params), measured, resolveFlaps(params).bleed);
    const sheet = buildDielineResult(hingedLidTrayPanels(params), { bleed: resolveFlaps(params).bleed, tidyBleed: params.flapSizes?.bleed !== undefined });
    if (bakeryProfile(params)?.t === .5) sheet.bleedPath = bakeryWhite350Bleed();
    if (bakeryRelief(params)) {
        sheet.dxfBleed = true;
        // The two folded wings sit between each side and its inner return.
        // Keep the original knife score and wrap the return over one board.
        for (const p of sheet.panels) {
            if (p.id !== 'left-outer' && p.id !== 'right-outer') continue;
            p.hingeKind = 'bend';
            p.bendSpan = [0, Math.PI * .5];
            delete p.stackLayer;
        }
    }
    return sheet;
}

const DISPLAY = {
    relief: 1.5,
    band: 5,
    innerShort: 2.25,
    tabH: 3.75,
    tabW: 36,
    tabChamfer: 1.5,
    tabOffset: 40,
    slotW: 40,
    slotH: 5,
    flapReach: 79.5 / 202,
} as const;

export function displayPanels(params: BoxParams): Panel[] {
    const { L: Y, W: X, D } = dims(params);
    const grade = display171002Stock(params);
    const { relief: R, band, tabH, tabChamfer: tc, slotH, innerShort } = grade ?? DISPLAY;
    const H = grade?.frontH ?? Math.min(D, D / 2 + 0.5);
    const slopeEnd = grade?.slopeEnd ?? Y / 2 - 0.5;
    const flapLen = grade?.flapLen ?? Math.min(DISPLAY.flapReach * X, X / 2 - R);
    const tabOffset = grade?.tabOffset ?? Math.min(DISPLAY.tabOffset, X * 0.2);
    const tabW = grade?.tabW ?? Math.min(DISPLAY.tabW, X * 0.18);
    const slotW = grade?.slotW ?? tabW + DISPLAY.slotW - DISPLAY.tabW;
    const tabCentres = [X / 2 - tabOffset, X / 2 + tabOffset];
    const arcSteps = grade ? 32 : 4;
    const lock = (cx: number, y: number) => grade
        ? roundedRect(cx - slotW / 2, y, slotW, slotH, grade.slotRadius, arcSteps)
        : slot(cx, y + slotH / 2, slotW, slotH);
    const slots = tabCentres.flatMap((cx) => [lock(cx, 0), lock(cx, Y - slotH)]);

    // Paperboard has four open cuts shared by the end walls and the base.
    // Corrugated stocks have four closed holes and an extra rim at each end.
    const locks = (y: number, direction: number) => tabCentres.flatMap(cx => [
        pt(cx - slotW / 2, y),
        pt(cx - slotW / 2 + (grade?.slotRadius ?? 0), y + direction * slotH),
        pt(cx + slotW / 2 - (grade?.slotRadius ?? 0), y + direction * slotH),
        pt(cx + slotW / 2, y),
    ]);
    const base = grade?.openLocks ? [
        pt(0, 0), ...locks(0, 1), pt(X, 0), pt(X, Y), ...locks(Y, -1).reverse(), pt(0, Y),
    ] : rect(0, 0, X, Y);

    const doubleWall = (id: 'front' | 'back', name: string, edge: number, height: number, dir: 1 | -1, stages: [number, number][]): Panel[] => {
        const rim = edge + dir * height;
        const fold = rim + dir * band;
        const free = fold + dir * (height - innerShort);
        const tip = free + dir * tabH;
        const reach = height - innerShort + tabH;
        const lean = Math.atan((band - slotH / 2) / height);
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
        const inset = grade?.inset ?? R;
        const inner = [pt(inset, fold), pt(inset, free), ...tabs, pt(X - inset, free), pt(X - inset, fold)];
        if (grade?.openLocks) return [
            {
                id, name,
                polygon: [pt(0, edge), ...locks(edge, -dir), pt(X, edge), pt(X, rim), pt(0, rim)],
                hinge: hinge(pt(0, edge), pt(X, edge)),
                hingeGaps: tabCentres.map(cx => hinge(pt(cx - slotW / 2, edge), pt(cx + slotW / 2, edge))),
                parentId: 'base', foldAngle: 90, foldStage: stages[0], side: 'outside',
            },
            {
                id: `inner-${id}`, name: `Inner ${name}`,
                polygon: [pt(0, rim), ...inner, pt(X, rim)],
                hinge: hinge(pt(0, rim), pt(X, rim)),
                parentId: id, foldAngle: 180, foldStage: stages[1], side: 'inside',
            },
        ];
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
                polygon: [pt(0, rim), pt(X, rim), pt(X - inset, fold), pt(inset, fold)],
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
                polygon: inner,
                hinge: hinge(pt(inset, fold), pt(X - inset, fold)),
                parentId: `${id}-band`,
                foldAngle: 90 + deg(lean),
                foldStage: stages[1],
                foldCurve: frames.map(({ at, inner: angle }) => ({ at, angle })),
                side: 'inside',
            },
        ];
    };

    // Thick boards set the side crease back farther than the relief radius.
    const offset = grade?.sideOffset ?? R;
    const setback = offset - R;
    // Very thin art paper uses square corners without relief arcs.
    const front = pt(-R, setback);
    const back = pt(-R, Y - setback);
    const leftSide: Pt[] = [
        pt(0, setback),
        pt(0, Y - setback),
        ...(R ? arcPoints(back, R, 0, -Math.PI / 2, arcSteps).slice(1) : []),
        pt(-D, Y - offset),
        pt(-D, slopeEnd),
        pt(-H, offset),
        ...(R ? arcPoints(front, R, Math.PI / 2, 0, arcSteps).slice(0, -1) : []),
    ];
    const wing = grade?.wingInset ?? 2 * R;
    const angle = grade?.wingAngle ?? 0;
    const leftFront: Pt[] = [
        pt(-H, offset), ...(offset ? [pt(-H + offset, 0)] : []), pt(-H + offset, -flapLen), pt(-wing, -flapLen),
        ...(grade ? [pt(-wing, offset - wing)] : []),
        ...(R ? arcPoints(front, R, Math.PI - angle, Math.PI / 2, arcSteps) : [front]),
    ];
    const leftBack: Pt[] = [
        ...(R ? arcPoints(back, R, -Math.PI / 2, -Math.PI + angle, arcSteps) : [back]),
        ...(grade ? [pt(-wing, Y + wing - offset)] : []),
        pt(-wing, Y + flapLen),
        pt(-D + offset, Y + flapLen),
        ...(offset ? [pt(-D + offset, Y)] : []),
        pt(-D, Y - offset),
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
                hinge: seg(pt(0, setback), pt(0, Y - setback)),
                parentId: 'base',
                foldAngle: 90,
                foldStage: [0, 0.25],
                side: 'outside',
            },
            {
                id: `corner-front-${side}`,
                name: `Corner Flap Front ${name}`,
                polygon: poly(leftFront),
                hinge: seg(pt(-H, offset), pt(-R, offset)),
                parentId: side,
                foldAngle: 90,
                foldStage: [0.25, 0.42],
                foldCurve: [
                    { at: 0.25, angle: 0 },
                    { at: 0.33, angle: 45 },
                    { at: 0.42, angle: 90 },
                ],
                side: 'inside',
            },
            {
                id: `corner-back-${side}`,
                name: `Corner Flap Back ${name}`,
                polygon: poly(leftBack),
                hinge: seg(pt(-D, Y - offset), pt(-R, Y - offset)),
                parentId: side,
                foldAngle: 90,
                foldStage: [0.25, 0.42],
                foldCurve: [
                    { at: 0.25, angle: 0 },
                    { at: 0.33, angle: 45 },
                    { at: 0.42, angle: 90 },
                ],
                side: 'inside',
            },
        ] satisfies Panel[];
    });

    return [
        { id: 'base', name: 'Base', polygon: base, foldAngle: 0, side: 'outside', ...(grade?.openLocks ? {} : { holes: slots }) },
        ...sides,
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
    const panels = displayPanels(params);
    const grade = display171002Stock(params);
    if (!grade) return buildDielineResult(panels, { bleed: 5 });
    const bleed = params.flapSizes?.bleed ?? grade.bleedMm;
    const sheet = buildDielineResult(panels, { bleed });
    // At zero relief the corner scores and the base scores are collinear.
    // Keep them separate at the wall corners, as in the 0.2 mm art drawing.
    if (grade.openLocks && grade.relief === 0) {
        sheet.creasePaths = sheet.panels.flatMap(panel => {
            if (!panel.hinge) return [];
            const edge = panel.hinge;
            const gaps = panel.hingeGaps ?? [];
            const starts = [edge.a, ...gaps.map(g => g.b)];
            const ends = [...gaps.map(g => g.a), edge.b];
            return starts.map((a, i) => segmentToPath(hinge(a, ends[i])));
        });
    }
    // The measured print margin bridges the corner slots. For explicit bleed
    // changes the regular offset still follows the measured cutting shape.
    if (grade.bleed && bleed === grade.bleedMm) {
        const margin = svgPathToPolylines(grade.bleed, { precise: true })[0].pts;
        sheet.bleedPath = polygonToPath(translate(margin, -bleed, -bleed));
    }
    return { ...sheet, dxfBleed: true };
}

/**
 * Box insert laid out like Pacdora's (insert with circular holes, 300 × 200 × 60 mm): a top with
 * a grid of holes and a plain wall on each side, standing as legs under it, with no corner flaps.
 * Each wall stops 1 mm short of the top's corners, and a 1 mm quarter round is cut out of each
 * corner where the creases meet. A hole is 0.6 of the smaller grid cell across, with half a hole
 * between holes (never wider apart than a cell), the grid centred on the top.
 */
export function insertPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const grid = params.options?.holes ?? { rows: 2, cols: 3, shape: 'round' as const };
    const f = insertDetails(params);
    const measured = isInsert310016(params);
    const rows = f.rows.value;
    const cols = f.cols.value;
    const size = grid.shape === 'square' ? f.holeSize.value : f.holeRadius.value * 2;
    const stepX = cols > 1 ? (L - 2 * f.marginX.value - size) / (cols - 1) : 0;
    const stepY = rows > 1 ? (W - 2 * f.marginY.value - size) / (rows - 1) : 0;
    const holes: Pt[][] = [];

    if (size >= 5) {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cx = L / 2 + (c - (cols - 1) / 2) * stepX;
                const cy = W / 2 + (r - (rows - 1) / 2) * stepY;
                holes.push(
                    grid.shape === 'square'
                        ? roundedRect(cx - size / 2, cy - size / 2, size, size, size * 0.12)
                        : circle(cx, cy, size / 2, measured ? 192 : 48),
                );
            }
        }
    }

    const i = f.relief.value;
    // Corner reliefs, each turning round the corner on the top's side, the outline running clockwise.
    const relief = (x: number, y: number, from: number) => arcPoints(pt(x, y), i, from, from - Math.PI / 2, measured ? 16 : 4);
    // Transform only the two free corners. The full crease stays attached to the top.
    const shapeWall = (polygon: Pt[], a: Pt, b: Pt) => {
        const taper = f.wallTaper.value;
        const radius = f.wallRadius.value;
        if (!taper && !radius) return polygon;
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const slope = Math.atan(taper / D);
        const inset = taper + radius * Math.tan((Math.PI / 2 - slope) / 2);
        const arc = radius ? arcPoints(pt(inset, D - radius), radius, Math.PI - slope, Math.PI / 2, 6) : [pt(taper, D)];
        const local = [pt(0, 0), ...arc, ...arc.slice().reverse().map(q => pt(length - q.x, q.y)), pt(length, 0)];
        const cx = (polygon[0].x + polygon[2].x) / 2;
        const cy = (polygon[0].y + polygon[2].y) / 2;
        const nx = a.x === b.x ? Math.sign(cx - a.x) : 0;
        const ny = a.y === b.y ? Math.sign(cy - a.y) : 0;
        const points = local.map(q => pt(a.x + q.x * (b.x - a.x) / length + q.y * nx, a.y + q.x * (b.y - a.y) / length + q.y * ny));
        return ny - nx > 0 ? points.reverse() : points;
    };
    const wall = (id: string, name: string, polygon: Pt[], a: Pt, b: Pt, stage: [number, number]): Panel => ({
        id,
        name,
        polygon: shapeWall(polygon, a, b),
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
    if (isInsert310016(params)) {
        const sheet = buildDielineResult(insertPanels(params), { bleed: insertDetails(params).bleed.value });
        return { ...sheet, dxfBleed: true };
    }
    return buildDielineResult(insertPanels(params), { bleed: params.flapSizes?.bleed === undefined ? undefined : insertDetails(params).bleed.value });
}
