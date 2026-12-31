import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { askedBoard } from '../drawnBoard';
import { clamp, dims, hinge } from './parts';
import { tuckSnapLock156004Details, tuckSnapLock156004Dims, tuckSnapLock156004Shape } from './tuckSnapLock156004Rules';

/**
 * Pacdora 156004 "Tuck end box snap lock", Manufacture dimensions:
 * https://www.pacdora.com/dielines-detail/tuck-end-box-snap-lock-dieline-156004
 *
 * Centre column: tuck, lid with the slot for the snap tongue, front wall, base, back wall, snap flap; the tongue is cut
 * across the back wall and the snap flap. Ends: side walls on the front wall, dust flaps above them whose raised locks
 * go in the slots of the snap side flaps below, and glue panels on the back wall. Every size and allowance is in
 * tuckSnapLock156004Rules.ts, checked against Pacdora's knife at every size and board read (knife-156004.test.ts).
 *
 * Its thickest board goes by the size, 5 mm at most (boardRange.ts). Asked for more, Pacdora draws that board with the
 * slots of the one asked for (drawnBoard.ts). Details other than the defaults are drawn from what each names on the sheet.
 */
export const TUCK_SNAP_LOCK_156004 = {
    id: 156004,
    size: [162.5, 102, 82] as const,
    material: 'white-350g',
    thickness: 0.5,
    paperBleed: 3,
    corrugatedBleed: 5,
    flaps: { tuck: 28, dust: 22, snap: 15, glue: 15 },
    cutBounds: { width: 365.6, height: 495.2 },
    bleedBounds: { width: 371.6, height: 501.2 },
    corrugatedCutBounds: {
        'corrugated-n': { width: 364.5, height: 494.5 },
        'corrugated-f': { width: 363.9, height: 494.3 },
        'corrugated-e': { width: 364, height: 493.5 },
        'corrugated-b': { width: 361.5, height: 490 },
        'corrugated-c': { width: 359.5, height: 488.5 },
        'corrugated-be': { width: 359.5, height: 488.5 },
    },
} as const;

export function tuckSnapLockBleed(params: BoxParams): number {
    return resolveFlaps(params).bleed;
}

/** Straight pieces of a round: never more than 0.01 mm off it. */
const pieces = (r: number, turn: number) => Math.max(2, Math.ceil(((Math.abs(turn) * Math.PI) / 180) / (2 * Math.acos(Math.max(0, 1 - 0.01 / Math.max(r, 0.01))))));

/** Arc in sheet coordinates (y down): angles in degrees, 90 = downwards. */
function arc(cx: number, cy: number, r: number, from: number, to: number, steps = pieces(r, to - from)): Pt[] {
    return Array.from({ length: steps + 1 }, (_, i) => {
        const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
        return pt(cx + r * Math.cos(a), cy + r * Math.sin(a));
    });
}

/** Polyline segments along an arc, for relief cuts drawn as slits. */
function arcSlits(cx: number, cy: number, r: number, from: number, to: number) {
    const pts = arc(cx, cy, r, from, to, 8);
    return pts.slice(1).map((b, i) => hinge(pts[i], b));
}

export function tuckSnapLock156004Panels(params: BoxParams): Panel[] {
    const { L, W, D, t } = tuckSnapLock156004Dims(params);
    const [glueW, SL, snapSideDepth, tongue] = (({ glue, tuck, side, tongue: f }) => [glue[0], tuck[0], side[0], f[0]])(tuckSnapLock156004Details(params));
    const s = tuckSnapLock156004Shape(L, W, D, t, { glue: glueW, tuck: SL, side: snapSideDepth, tongue }, askedBoard(params));
    const corr = s.slots;

    const relief = t / 2; // side-wall hinge offset from centre column
    const inset = t; // back-wall / glue hinge inset
    const x0 = W - 1.5 * t + s.side; // centre column left
    const x1 = x0 + L; // centre column right
    const cx = x0 + L / 2;
    const yLid = SL - s.lid; // lid top edge
    const yFront = yLid + W; // front wall top / lid hinge
    const yBase = yFront + D; // base top / front hinge
    const yBack = yBase + W; // back wall top / base hinge
    const ySnap = yBack + D - s.low; // snap flap hinge
    const yEnd = ySnap + W - t; // sheet bottom

    const panels: Panel[] = [];
    const add = (p: Panel) => panels.push(p);

    // Base (root): the 162.5 x 102 floor the loop folds around.
    add({
        id: 'base', name: 'Base', polygon: rect(x0, yBase, L, W),
        foldAngle: 0, side: 'outside',
    });
    // Front wall 162.5 x 82, hinged to the base, relief diagonals to
    // the side-wall hinge ends.
    const wallTop = yFront + t;
    const wallBot = yBase - t;
    add({
        id: 'front', name: 'Front',
        polygon: [
            pt(x0 + relief, wallTop), pt(x0, yFront), pt(x1, yFront), pt(x1 - relief, wallTop),
            pt(x1 - relief, wallBot), pt(x1, yBase), pt(x0, yBase), pt(x0 + relief, wallBot),
        ],
        hinge: hinge(pt(x0, yBase), pt(x1, yBase)), parentId: 'base',
        foldAngle: 90, foldStage: [0.05, 0.3], side: 'outside',
        ...(params.options?.window ? { holes: [rect(x0 + L * 0.25, yFront + D * 0.3, L * 0.5, D * 0.35)] } : {}),
    });
    // Lid: rounded top corners and, on the tuck crease, the slot the snap tongue goes in, with the finger notch.
    const fingerR = s.finger;
    const cornerR = s.lidRound;
    const tabHalf = s.tabWidth / 2;
    const tongueHalf = s.tongueWidth / 2;
    // A paper board's slot is an open step: the crease ends where its slant crosses it.
    const slant = 1 / (1 + 2 * s.slot);
    const gapHalf = s.notchWidth / 2 - (corr ? s.slot : slant);
    const lidInner = corr ? gapHalf : s.notchWidth / 2 - 1;
    const stepY = SL - 2 * s.slot;
    const notchCy = corr ? SL : stepY;
    const tabBotY = SL + s.lid;
    add({
        id: 'top-lid', name: 'Lid',
        polygon: [
            pt(x0, yLid + cornerR),
            ...(cornerR ? arc(x0 + cornerR, yLid + cornerR, cornerR, 180, 270).slice(1) : []),
            pt(cx - tabHalf, yLid), pt(cx - tabHalf, stepY),
            pt(cx - lidInner, stepY),
            ...(corr
                ? arc(cx - lidInner, (stepY + notchCy) / 2, (notchCy - stepY) / 2, 270, 90, 8).slice(1)
                : [pt(cx - lidInner, notchCy)]),
            pt(cx - fingerR, notchCy),
            ...arc(cx, notchCy, fingerR, 180, 0).slice(1),
            pt(cx + lidInner, notchCy),
            ...(corr
                ? arc(cx + lidInner, (stepY + notchCy) / 2, (notchCy - stepY) / 2, 90, -90, 8).slice(1)
                : [pt(cx + lidInner, stepY)]),
            pt(cx + tabHalf, stepY), pt(cx + tabHalf, yLid),
            pt(x1 - cornerR, yLid),
            ...(cornerR ? arc(x1 - cornerR, yLid + cornerR, cornerR, 270, 360).slice(1) : []),
            pt(x1, yFront), pt(x0, yFront),
        ],
        // Board is continuous across the tuck fold-zone steps; on
        // corrugated the step line only cuts between the gap ends.
        // The lid edge inside the tuck tab's width is board-continuous
        // (DXF cuts only outside the tab and across the centre step),
        // so those stretches are bends, not cuts, on paper too.
        bends: corr ? [
            hinge(pt(cx - tabHalf, stepY), pt(cx - gapHalf, stepY)),
            hinge(pt(cx + gapHalf, stepY), pt(cx + tabHalf, stepY)),
        ] : [
            hinge(pt(cx - tabHalf, stepY), pt(cx - lidInner, stepY)),
            hinge(pt(cx + lidInner, stepY), pt(cx + tabHalf, stepY)),
        ],
        hinge: hinge(pt(x0, yFront), pt(x1, yFront)), parentId: 'front',
        foldAngle: 90, foldStage: [0.62, 0.76], side: 'outside',
    });
    // Tuck tab, top corners r5/9/13 by size; fold split by the
    // finger notch (DXF fold segments tab edge to gap end).
    const tabR = Math.min(s.tabRound, tabHalf, SL);
    const tuckFoldY = SL;
    add({
        id: 'top-tuck', name: 'Tuck Flap',
        polygon: corr ? [
            pt(cx - tabHalf, tabBotY),
            pt(cx - tabHalf, tabR),
            ...arc(cx - tabHalf + tabR, tabR, tabR, 180, 270).slice(1),
            pt(cx + tabHalf - tabR, 0),
            ...arc(cx + tabHalf - tabR, tabR, tabR, 270, 360).slice(1),
            pt(cx + tabHalf, tabBotY),
            pt(cx + gapHalf, tabBotY), pt(cx + gapHalf, notchCy),
            ...arc(cx + gapHalf, (stepY + notchCy) / 2, (notchCy - stepY) / 2, 90, -90, 8).slice(1),
            pt(cx - gapHalf, stepY),
            ...arc(cx - gapHalf, (stepY + notchCy) / 2, (notchCy - stepY) / 2, 270, 90, 8).slice(1),
            pt(cx - gapHalf, tabBotY),
        ] : [
            pt(cx - tabHalf, tabBotY),
            pt(cx - tabHalf, tabR),
            ...arc(cx - tabHalf + tabR, tabR, tabR, 180, 270).slice(1),
            pt(cx + tabHalf - tabR, 0),
            ...arc(cx + tabHalf - tabR, tabR, tabR, 270, 360).slice(1),
            pt(cx + tabHalf, tabBotY),
            pt(cx + tabHalf, SL), pt(cx + tabHalf, tabBotY), pt(cx + lidInner + 1, tabBotY), pt(cx + lidInner, notchCy),
            pt(cx - lidInner, notchCy), pt(cx - lidInner - 1, tabBotY), pt(cx - tabHalf, tabBotY), pt(cx - tabHalf, SL),
        ],
        hinge: corr
            ? hinge(pt(cx - tabHalf, tuckFoldY), pt(cx - gapHalf, tuckFoldY))
            : hinge(pt(cx - tabHalf, tuckFoldY), pt(cx + tabHalf, tuckFoldY)),
        ...(corr
            ? { creases: [hinge(pt(cx + gapHalf, tuckFoldY), pt(cx + tabHalf, tuckFoldY))] }
            : { hingeGaps: [{ a: pt(cx - gapHalf, tuckFoldY), b: pt(cx + gapHalf, tuckFoldY) }] }),
        bends: corr ? [
            hinge(pt(cx - tabHalf, tabBotY), pt(cx - gapHalf, tabBotY)),
            hinge(pt(cx + gapHalf, tabBotY), pt(cx + tabHalf, tabBotY)),
            hinge(pt(cx - gapHalf, notchCy), pt(cx - gapHalf, tabBotY)),
            hinge(pt(cx + gapHalf, notchCy), pt(cx + gapHalf, tabBotY)),
        ] : [
            hinge(pt(cx - tabHalf, tabBotY), pt(cx - lidInner - 1, tabBotY)),
            hinge(pt(cx + lidInner + 1, tabBotY), pt(cx + tabHalf, tabBotY)),
        ],
        parentId: 'top-lid', foldAngle: 90, foldStage: [0.76, 0.88], side: 'outside',
        // Slides down inside the back wall as the lid seats, instead of swinging through it.
        foldFollow: 'tuck', tuckInsertionClearance: 1, tuckInsertionRelease: 0.01,
    });
    // Back wall, inset a side, hinged to the base. On corrugated its
    // corners chamfer to the glue panel top/bottom edges (DXF
    // diagonals); paper keeps the plain rectangle.
    const glueTopY = yBack + t + s.low;
    const glueBotY = ySnap - t;
    add({
        id: 'back', name: 'Back',
        polygon: [
            pt(x0, yBack), pt(x1, yBack), pt(x1 - inset, glueTopY), pt(x1 - inset, ySnap),
            pt(x0 + inset, ySnap), pt(x0 + inset, glueTopY),
        ],
        hinge: hinge(pt(x0, yBack), pt(x1, yBack)), parentId: 'base',
        foldAngle: 90, foldStage: [0.05, 0.3], side: 'outside',
    });
    // Snap flap: wraps over the lid; thumb notch in the free edge, tongue cut across the hinge edge, and either side of
    // it the slot the tuck goes in.
    const snapInset = s.narrow / 2;
    const gapEnd = cx - (s.tabSlot / 2 - (corr ? s.slot : slant));
    const snapStepY = ySnap + 2 * s.slot;
    const diagOff = 1 - slant; // foot of a paper board's slant past the crease's end
    const tongueFoldY = ySnap - tongue;
    const tongueCutTopY = tongueFoldY - s.lid;
    const tongueTipY = ySnap + tongue;
    const tongueR = s.tongueRound;
    const reliefR = s.tongueRelief;
    const thumbR = s.thumb;
    add({
        id: 'snap-flap', name: 'Snap Flap',
        polygon: [
            pt(x0 + snapInset, ySnap),
            pt(gapEnd, ySnap),
            ...(corr
                ? arc(gapEnd, (ySnap + snapStepY) / 2, (snapStepY - ySnap) / 2, 270, 90, 8).slice(1)
                : [pt(gapEnd + diagOff, snapStepY)]),
            pt(cx - tongueHalf, snapStepY),
            pt(cx - tongueHalf, tongueTipY - tongueR),
            ...arc(cx - tongueHalf + tongueR, tongueTipY - tongueR, tongueR, 180, 90).slice(1),
            pt(cx + tongueHalf - tongueR, tongueTipY),
            ...arc(cx + tongueHalf - tongueR, tongueTipY - tongueR, tongueR, 90, 0).slice(1),
            pt(cx + tongueHalf, snapStepY),
            ...(corr
                ? [pt(2 * cx - gapEnd, snapStepY),
                    ...arc(2 * cx - gapEnd, (ySnap + snapStepY) / 2, (snapStepY - ySnap) / 2, 90, -90, 8).slice(1)]
                : [pt(2 * cx - gapEnd - diagOff, snapStepY), pt(2 * cx - gapEnd, ySnap)]),
            pt(x1 - snapInset, ySnap),
            pt(x1 - snapInset, yEnd),
            pt(cx + thumbR, yEnd),
            ...arc(cx, yEnd, thumbR, 0, -180).slice(1),
            pt(x0 + snapInset, yEnd),
        ],
        hinge: corr
            ? hinge(pt(x0 + snapInset, ySnap), pt(gapEnd, ySnap))
            : hinge(pt(x0 + snapInset, ySnap), pt(x1 - snapInset, ySnap)),
        ...(corr ? {
            creases: [
                hinge(pt(cx - tongueHalf, ySnap), pt(cx + tongueHalf, ySnap)),
                hinge(pt(2 * cx - gapEnd, ySnap), pt(x1 - snapInset, ySnap)),
            ],
        } : {
            hingeGaps: [
                { a: pt(gapEnd, ySnap), b: pt(cx - tongueHalf, ySnap) },
                { a: pt(cx + tongueHalf, ySnap), b: pt(2 * cx - gapEnd, ySnap) },
            ],
        }),
        ...(corr ? {
            bends: [
                hinge(pt(cx - tongueHalf - reliefR, ySnap), pt(cx - tongueHalf, ySnap)),
                hinge(pt(cx + tongueHalf, ySnap), pt(cx + tongueHalf + reliefR, ySnap)),
            ],
        } : {}),
        // Relief cuts at the crease gap ends: paper diagonal, on
        // corrugated the small semicircle plus the r5 arc where the
        // tongue side meets the crease.
        slits: corr ? [
            ...arcSlits(cx - tongueHalf, ySnap, reliefR, 180, 270),
            ...arcSlits(cx + tongueHalf, ySnap, reliefR, 270, 360),
        ] : [
            // Only down to the crease: from there the same slant is the flap's own edge.
            hinge(pt(gapEnd + diagOff - 1, ySnap - 1), pt(gapEnd, ySnap)),
            hinge(pt(2 * cx - gapEnd - diagOff + 1, ySnap - 1), pt(2 * cx - gapEnd, ySnap)),
        ],
        parentId: 'back', foldAngle: 90, foldStage: [0.5, 1], side: 'outside',
        // Held folded back out of the lid's path, then wraps over the seated lid last.
        foldCurve: [{ at: 0.24, angle: -70 }, { at: 0.76, angle: -70 }, { at: 1, angle: 90 }],
        // Wraps OVER the seated lid: negative layer lifts it outward, above the lid plane.
        stackLayer: -2,
    });
    // Snap tongue, cut across the back/snap boundary, hinged in the back.
    add({
        id: 'snap-tongue', name: 'Snap Tongue',
        polygon: [
            pt(cx - tongueHalf, tongueFoldY),
            pt(cx + tongueHalf, tongueFoldY),
            pt(cx + tongueHalf, tongueTipY - tongueR),
            ...arc(cx + tongueHalf - tongueR, tongueTipY - tongueR, tongueR, 0, 90).slice(1),
            pt(cx - tongueHalf + tongueR, tongueTipY),
            ...arc(cx - tongueHalf + tongueR, tongueTipY - tongueR, tongueR, 90, 180).slice(1),
        ],
        hinge: hinge(pt(cx - tongueHalf, tongueFoldY), pt(cx + tongueHalf, tongueFoldY)),
        slits: [
            hinge(pt(cx - tongueHalf, tongueCutTopY), pt(cx - tongueHalf, tongueFoldY)),
            hinge(pt(cx + tongueHalf, tongueCutTopY), pt(cx + tongueHalf, tongueFoldY)),
        ],
        parentId: 'back', foldAngle: 90, foldStage: [0.4, 0.52], side: 'outside',
        stackLayer: 1,
    });

    // Ends: build the left end from the DXF coordinates, mirror it
    // about the centre for the right end.
    const slotHalf = s.lock / 2;
    const centres = (mid: number) => Array.from({ length: s.locks }, (_, i) => mid + (i - (s.locks - 1) / 2) * s.pitch);
    const slotCentres = centres((x0 + relief) / 2);
    const creaseOff = s.off;
    const slotTopY = corr ? wallBot : wallBot - 1;
    const slotBotY = wallBot + creaseOff;
    const dustShoulderY = wallTop - (D - 3 * t) - creaseOff;
    const dustTabHalf = slotHalf - s.slant;
    const dustTabH = s.tab;
    const dustTabCentres = centres((x0 + t) / 2);
    const dustOuterX = t;
    const dustDiag = s.slant;
    const left: Panel[] = [
        {
            // Side wall hinged to the front wall; on paper the slot
            // notches its bottom edge, on corrugated the slot sits
            // wholly in the snap side flap below the crease.
            id: 'side-1', name: 'Side 1',
            polygon: corr ? [
                pt(0, wallTop), pt(x0 + relief, wallTop), pt(x0 + relief, wallBot), pt(0, wallBot),
            ] : [
                pt(0, wallTop), pt(x0 + relief, wallTop), pt(x0 + relief, wallBot),
                ...[...slotCentres].reverse().flatMap((c) => [
                    pt(c + slotHalf, wallBot), pt(c + slotHalf, slotTopY),
                    pt(c - slotHalf, slotTopY), pt(c - slotHalf, wallBot),
                ]),
                pt(0, wallBot),
            ],
            hinge: hinge(pt(x0 + relief, wallTop), pt(x0 + relief, wallBot)), parentId: 'front',
            bends: corr ? [] : slotCentres.map((c) => hinge(pt(c - slotHalf, slotTopY), pt(c + slotHalf, slotTopY))),
            foldAngle: 90, foldStage: [0.12, 0.34], side: 'outside',
        },
        {
            // Dust flap above the side wall: stepped top with raised
            // tab(s); corrugated board carries an extra crease
            // creaseOff above the hinge (DXF fold line).
            id: 'dust-1', name: 'Dust Flap 1',
            polygon: [
                pt(0, wallTop), pt(dustOuterX, wallTop - creaseOff), pt(dustOuterX, dustShoulderY),
                ...dustTabCentres.flatMap((c) => [
                    pt(c - dustTabHalf - dustDiag, dustShoulderY),
                    pt(c - dustTabHalf, dustShoulderY - dustTabH),
                    pt(c + dustTabHalf, dustShoulderY - dustTabH),
                    pt(c + dustTabHalf + dustDiag, dustShoulderY),
                ]),
                pt(x0, dustShoulderY),
                // DXF: right edge stops at the lid hinge, then the
                // relief diagonal to the side-wall hinge end (paper too).
                pt(x0, yFront), pt(x0 + relief, wallTop),
            ],
            hinge: hinge(pt(0, wallTop), pt(x0 + relief, wallTop)), parentId: 'side-1',
            ...(corr ? { creases: [hinge(pt(dustOuterX, wallTop - creaseOff), pt(x0, wallTop - creaseOff))] } : {}),
            foldAngle: 90, foldStage: [0.52, 0.62], side: 'outside',
        },
        {
            // Snap side flap below the side wall; the slot(s) on its
            // crease receive the dust tab(s).
            id: 'snap-side-1', name: 'Snap Side Flap 1',
            polygon: [
                pt(0, wallBot),
                ...slotCentres.flatMap((c) => [
                    pt(c - slotHalf, wallBot), pt(c - slotHalf, slotBotY),
                    pt(c + slotHalf, slotBotY), pt(c + slotHalf, wallBot),
                ]),
                pt(x0 + relief, wallBot), pt(x0, yBase),
                pt(x0, wallBot + snapSideDepth),
                pt(relief, wallBot + snapSideDepth), pt(relief, yBase),
            ],
            hinge: corr
                ? hinge(pt(0, wallBot), pt(slotCentres[0] - slotHalf, wallBot))
                : hinge(pt(0, wallBot), pt(x0 + relief, wallBot)),
            ...(corr
                ? {
                    creases: [
                        ...slotCentres.slice(0, -1).map((c, i) =>
                            hinge(pt(c + slotHalf, wallBot), pt(slotCentres[i + 1] - slotHalf, wallBot))),
                        hinge(pt(slotCentres[slotCentres.length - 1] + slotHalf, wallBot), pt(x0 + relief, wallBot)),
                    ],
                }
                : { hingeGaps: slotCentres.map((c) => ({ a: pt(c - slotHalf, wallBot), b: pt(c + slotHalf, wallBot) })) }),
            parentId: 'side-1', foldAngle: 90, foldStage: [0.36, 0.52], side: 'outside',
        },
        {
            // Inner glue side panel hinged to the back wall.
            id: 'glue-1', name: 'Glue Side Panel 1',
            polygon: [
                pt(x0 + inset - glueW, glueTopY), pt(x0 + inset, glueTopY), pt(x0 + inset, ySnap),
                pt(x0, glueBotY), pt(x0 + inset - glueW, glueBotY),
            ],
            hinge: hinge(pt(x0 + inset, glueTopY), pt(x0 + inset, ySnap)), parentId: 'back',
            foldAngle: 90, foldStage: [0.34, 0.5], side: 'inside',
        },
    ];
    const mirrorPt = (q: Pt): Pt => pt(2 * cx - q.x, q.y);
    for (const panel of left) {
        panels.push(panel);
        panels.push({
            ...panel,
            id: panel.id.replace('-1', '-2'),
            name: panel.name.replace(' 1', ' 2'),
            polygon: panel.polygon.map(mirrorPt).reverse(),
            hinge: panel.hinge ? hinge(mirrorPt(panel.hinge.a), mirrorPt(panel.hinge.b)) : undefined,
            hingeGaps: panel.hingeGaps?.map((g) => hinge(mirrorPt(g.a), mirrorPt(g.b))),
            bends: panel.bends?.map((g) => hinge(mirrorPt(g.a), mirrorPt(g.b))),
            creases: panel.creases?.map((g) => hinge(mirrorPt(g.a), mirrorPt(g.b))),
            slits: panel.slits?.map((g) => hinge(mirrorPt(g.a), mirrorPt(g.b))),
            parentId: panel.parentId?.replace('-1', '-2'),
        });
    }
    return panels;
}

export function generateTuckSnapLock(params: BoxParams): DielineResult {
    const { L, W, D } = tuckSnapLock156004Dims(params), { t } = dims(params);
    const f = resolveFlaps(params);
    const result = buildDielineResult(tuckSnapLock156004Panels(params), {
        bleed: clamp(f.bleed, 0, 15),
        tidyBleed: true,
        sizes: {
            inner: { length: Math.max(1, L - t), width: Math.max(1, W - t), depth: Math.max(1, D - t) },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + t, width: W + t, depth: D + t },
            foldOffset: t,
        },
    });
    return { ...result, dxfBleed: result.bleedPath.length > 0 };
}
