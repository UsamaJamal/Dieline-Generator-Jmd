import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { bounds, pt } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * Four-sided corner flip-top box (Pacdora 151240). One half was read at 96 sizes and boards (project/knife,
 * Manufacture, 2026-12-30: fixtures/dielines/knife-151240.json); the rules in fourSided151240Specs carry Pacdora's
 * own Details codes. Before that it was built on signed-in DXFs of 120 mm cubes at 0.5 and 0.8 mm and of 72 and
 * 180 mm cubes (tests/fixtures/pacdora-151240-*.dxf); they agree.
 *
 * The DXF holds TWO identical halves, the second offset (+30, -60) mm from the first (they overlap in Pacdora's own
 * layout). Each half is a flip-top tray:
 * - Centre L x W floor, a wall D - t deep on all four sides.
 * - At every corner two flaps wrap the vertical corner: a gusset hinged on the side wall's end edge (reach C1, step C)
 *   and a long tapered flap on the front/back wall's side edge, joined by the diagonal crease from the floor corner.
 * - The lid on the back wall's top edge: side wings F wide with tips A long, the front tuck F + t deep, and an end
 *   strip (F2) that folds back up so its tabs lock through the gaps in the lid/tuck crease.
 * - 1 mm diagonal relief nicks at the four floor corners; bleed 3 mm on paperboard, 5 mm on corrugated, editable.
 *
 * Not offered: Pacdora's FC, OF and R. Steps between the sizes read are noted where they are taken.
 */
export const FOUR_SIDED_CORNER_151240_REFERENCE = {
    size: [120, 120, 120] as const,
    thickness: 0.5,
    overall: { width: 389, height: 603 },
    bleedOverall: { width: 395, height: 609 },
    bleed: 3,
    cornerFlap: 17.5,
    tuck: 30.5,
    nFlute: { thickness: 0.8, overall: { width: 388.4, height: 603.9 }, half: { width: 358.4, height: 543.9 }, bleedOverall: { width: 398.4, height: 613.9 }, bleed: 5, tuck: 30.8 },
    // Cube DXFs at t = 0.5: one half and locking strip + tabs per size.
    cubes: [
        { size: 72, half: { width: 215, height: 327 }, tuck: 18.5, lockStrip: 20 },
        { size: 120, half: { width: 359, height: 543 }, tuck: 30.5, lockStrip: 32 },
        { size: 180, half: { width: 539, height: 813 }, tuck: 45.5, lockStrip: 47 },
    ],
    partOffset: { x: 30, y: -60 },
};

/** What Pacdora's 151240 takes for a board; it draws nothing thicker than 0.8 mm. */
export function fourSided151240Board(asked: number) {
    const t = Math.min(0.8, asked), e = 1e-9;
    return {
        t,
        over: Math.round((0.6 * t) / 0.05 + e) * 0.05, // lid past the width, on top of one board
        tabDepth: t < 0.25 ? 1.5 : t < 0.75 ? 2.25 : 3,
        tabInset: t < 0.4 ? 0.25 : t < 0.65 ? 0.5 : 0.75,
        setback: Math.round(10 * t + e) / 10, // SX
    };
}
/** How far below its crease the locking strip reaches its own width. */
export const fourSided151240Chamfer = (t: number, D: number) => Math.min(t < 0.3 ? 0.5 : t < 0.45 ? 1 : t < 0.65 ? 1.5 : t < 0.75 ? 2 : 3, Math.floor(D / 10) / 2);

type Limited = [value: number, min: number, max: number];
/** Pacdora's own Details of 151240 with their limits (project/knife, 2026-12-30), by its codes. */
export function fourSided151240Specs(L: number, W: number, D: number, asked: number) {
    const { t, tabDepth, setback } = fourSided151240Board(asked);
    const wall = Math.max(1, D - t), clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const down = (v: number) => Math.floor(2 * v + 1e-6) / 2, up = (v: number) => Math.ceil(2 * v - 1e-6) / 2;
    const cMax = Math.max(1, Math.min(25, wall / 2, L / 2, W / 2)), cMin = Math.min(5, cMax);
    const C: Limited = [clamp(Math.min(down(Math.max(10, wall / 10)), down(wall / 4), L < 40 ? L / 4 : Infinity), cMin, cMax), cMin, cMax];
    /** The reach at the fold, for the step the box has. */
    const C1 = (c: number): Limited => { const hi = Math.max(c, Math.min(2 * c, down(wall / 2), L / 2, W / 2)); return [clamp(D < 50 ? c : up(1.5 * c), c, hi), c, hi]; };
    const fMax = Math.max(10, Math.min(D / 2, W));
    const F: Limited = [clamp(D / 4, 10, fMax), 10, fMax];
    /** The strip under the front tuck; with its tabs it is 1.5 mm and a board longer than the tuck. */
    const F2 = (f: number): Limited => { const v = f + 1.5 + t - tabDepth; return [v, v, v + (tabDepth / 0.75 - 2) / 4]; };
    const aMin = Math.max(10, Math.round(L / 15));
    const A = (f: number): Limited => { const hi = Math.max(aMin, Math.round(Math.min(f, L / 2))); return [clamp(Math.round(L / 5), aMin, hi), aMin, hi]; };
    // One tab to 108 mm, two from 120 to 300, three at 360: not read between those.
    const K: Limited = [L < 120 ? 1 : L < 330 ? 2 : 3, 1, L < 30 && D < 30 ? 1 : L <= 100 ? 3 : 5];
    /** The slot; the tab is 1 mm less, give or take 1 mm. */
    const SW = (k: number) => Math.round(k === 1 ? 0.4 * L : L / (2 * k + 1));
    const SP = (k: number, sw: number): Limited => { const hi = Math.max(sw, Math.round(0.8 * L - sw) / Math.max(1, k - 1)); return [Math.min(2 * sw, hi), sw, hi]; };
    return { C, C1, F, F2, A, K, SW, SP, SX: [setback, t < 0.4 ? 0 : Math.min(0.5, setback), setback] as Limited, C2: [1, 0, 1] as Limited };
}

type Half = 'base' | 'lid';

/** One half in DXF-local coordinates (x right, y up, origin at the floor's back-left corner). */
function halfPanels(params: BoxParams, half: Half, ox: number, oy: number): Panel[] {
    const { L, W, D } = dims(params);
    const f = resolveFlaps(params);
    const { t, over, tabDepth, tabInset } = fourSided151240Board(dims(params).t);
    const wall = Math.max(1, D - t);
    const reach = f.cornerFlap, step = f.shoulder; // Pacdora's C1 and C
    const wing = f.lidFlap;
    const gap = t - over; // tuck/strip/wing-notch overhang past the lid, a side
    const lidDepth = W + t + over;
    const lidTop = -D; // lid hinge line, one board past the back wall's top edge
    const lidBottom = lidTop - lidDepth;
    const tuckTop = lidBottom - gap;
    const tuckBottom = tuckTop - f.lidFlap - t;
    const wingBottom = lidTop - W - t - f.dust;
    const stripBottom = tuckBottom - f.innerWall;
    const chamfer = Math.min(fourSided151240Chamfer(t, D), f.innerWall / 2);
    const tabs = Math.max(1, Math.round(f.lockCount));
    const tabW = f.lidTabWidth;
    const tabCentres = Array.from({ length: tabs }, (_, i) => L / 2 + (i - (tabs - 1) / 2) * f.lockSpacing);
    const panels: Panel[] = [];
    // Local (x, y-up) -> sheet (x right, y down), half placed at (ox, oy).
    const P = (x: number, y: number): Pt => pt(ox + x, oy - y);
    const poly = (pts: [number, number][]) => pts.map(([x, y]) => P(x, y));
    const seg = (a: [number, number], b: [number, number]) => hinge(P(...a), P(...b));
    const add = (panel: Omit<Panel, 'side' | 'part'>) => panels.push({ side: 'outside', part: half, ...panel });
    const id = (name: string) => `${half}-${name}`;

    add({
        id: id('center'), name: 'Base', polygon: poly([[0, 0], [L, 0], [L, W], [0, W]]), foldAngle: 0,
        // 1 mm diagonal relief nicks at the floor corners.
        slits: ([[0, 0], [L, 0], [L, W], [0, W]] as [number, number][]).map(([x, y]) => {
            const sx = x === 0 ? -1 : 1, sy = y === 0 ? -1 : 1;
            return seg([x, y], [x + sx * f.relief * Math.SQRT1_2, y + sy * f.relief * Math.SQRT1_2]);
        }),
    });
    add({
        id: id('left'), name: 'Left wall', polygon: poly([[-wall, 0], [0, 0], [0, W], [-wall, W]]),
        parentId: id('center'), hinge: seg([0, 0], [0, W]), foldAngle: 90, foldStage: [0, 0.3],
    });
    add({
        id: id('right'), name: 'Right wall', polygon: poly([[L, 0], [L + wall, 0], [L + wall, W], [L, W]]),
        parentId: id('center'), hinge: seg([L, 0], [L, W]), foldAngle: 90, foldStage: [0, 0.3],
    });
    add({
        id: id('front'), name: 'Front wall', polygon: poly([[0, W], [L, W], [L, W + wall], [0, W + wall]]),
        parentId: id('center'), hinge: seg([0, W], [L, W]), foldAngle: 90, foldStage: [0, 0.3],
    });
    // The back wall's top corners: a round of one board, out to the lid's hinge.
    const round = Array.from({ length: 5 }, (_, i): [number, number] => {
        const a = (i * Math.PI) / 8;
        return [t * (1 - Math.cos(a)), wall + t * Math.sin(a)];
    });
    add({
        id: id('back'), name: 'Back wall',
        polygon: poly([[0, 0], [L, 0], ...round.map(([x, y]): [number, number] => [L + x, -y]), ...[...round].reverse().map(([x, y]): [number, number] => [-x, -y])]),
        parentId: id('center'), hinge: seg([0, 0], [L, 0]), foldAngle: 90, foldStage: [0, 0.3],
    });

    // Corner wraps: gusset on each side wall end + tapered flap on the
    // front/back wall side, joined by the diagonal crease at the floor corner.
    for (const end of ['back', 'front'] as const) {
        const ey = end === 'back' ? 0 : W; // floor edge the corner sits on
        const dir = end === 'back' ? -1 : 1; // out of the floor, along the front/back wall
        for (const side of ['left', 'right'] as const) {
            const cx = side === 'left' ? 0 : L; // floor corner x
            const out = side === 'left' ? -1 : 1;
            const diag: [number, number] = [cx + out * reach, ey + dir * reach];
            add({
                id: id(`corner-${end}-${side}`), name: `${end} ${side} corner gusset`,
                polygon: poly([
                    [cx + out * wall, ey], [cx + out * (wall - step), ey + dir * step], diag, [cx, ey],
                ]),
                parentId: id(side), hinge: seg([cx + out * wall, ey], [cx, ey]),
                creases: [seg([cx, ey], diag)], bends: [seg([cx, ey], diag)],
                foldAngle: 90, foldStage: [0.25, 0.45], stackLayer: 1,
            });
            const flapPoly: [number, number][] = end === 'front'
                ? [[cx, ey], diag, [cx + out * step, ey + dir * (wall - step)], [cx, ey + dir * wall]]
                : [[cx, ey], diag, [cx + out * step, ey + dir * (wall - step)],
                    // Pacdora's fillet up to the lid's hinge.
                    [cx + out * 0.3062 * t, ey + dir * (wall - 0.72 * t)], [cx + out * 0.1743 * t, ey + dir * (wall - 0.566 * t)],
                    [cx + out * 0.0805 * t, ey + dir * (wall - 0.3916 * t)], [cx + out * 0.0201 * t, ey + dir * (wall - 0.1986 * t)],
                    [cx, ey + dir * wall]];
            add({
                id: id(`corner-flap-${end}-${side}`), name: `${end} ${side} corner flap`,
                polygon: poly(flapPoly),
                parentId: id(end), hinge: seg([cx, ey], [cx, ey + dir * wall]),
                bends: [seg([cx, ey], diag)],
                foldAngle: 90, foldStage: [0.25, 0.45], stackLayer: 2,
            });
        }
    }

    // Flip-top lid on the back wall, side wings, front tuck and locking strip.
    add({
        id: id('lid'), name: 'Lid',
        polygon: poly([[-t, lidTop], [L + t, lidTop], [L + t, lidBottom], [-t, lidBottom]]),
        parentId: id('back'), hinge: seg([-t, lidTop], [L + t, lidTop]),
        // The lid's far edge sits 0.4t short of the tuck crease, uncut.
        bends: [seg([-t, lidBottom], [L + t, lidBottom])],
        foldAngle: 90, foldStage: [0.5, 0.8],
    });
    for (const side of ['left', 'right'] as const) {
        const x0 = side === 'left' ? -t : L + t;
        const out = side === 'left' ? -1 : 1;
        // The wing runs past the front wall and wraps its corner on the
        // crease the DXF draws across it at the lid's far edge.
        const bendY = lidBottom;
        add({
            id: id(`lid-wing-${side}`), name: `Lid ${side} wing`,
            polygon: poly([
                [x0, lidTop], [x0 + out * wing, lidTop], [x0 + out * wing, bendY], [x0, bendY],
            ]),
            parentId: id('lid'), hinge: seg([x0, lidTop], [x0, lidBottom]),
            foldAngle: 90, foldStage: [0.65, 0.9], stackLayer: 1,
        });
        add({
            id: id(`lid-wing-tip-${side}`), name: `Lid ${side} wing tip`,
            polygon: poly([
                [x0, bendY], [x0 + out * wing, bendY], [x0 + out * wing, wingBottom],
                [x0 + out * gap, wingBottom], [x0 + out * gap, tuckTop],
            ]),
            parentId: id(`lid-wing-${side}`), hinge: seg([x0, bendY], [x0 + out * wing, bendY]),
            foldAngle: 90, foldStage: [0.8, 0.95], stackLayer: 2,
        });
    }
    add({
        id: id('tuck'), name: 'Front tuck flap',
        polygon: poly([[-t - gap, tuckTop], [L + t + gap, tuckTop], [L + t + gap, tuckBottom], [-t - gap, tuckBottom]]),
        parentId: id('lid'), hinge: seg([-t - gap, tuckTop], [L + t + gap, tuckTop]),
        // The crease is gapped opposite the locking tabs, which pass through it.
        hingeGaps: tabCentres.map((cx) => seg([cx - tabW / 2, tuckTop], [cx + tabW / 2, tuckTop])),
        // Locking slots notched tabDepth into the lid from the crease gaps.
        slits: tabCentres.flatMap((cx) => [
            seg([cx - tabW / 2 + tabInset, tuckTop + tabDepth], [cx + tabW / 2 - tabInset, tuckTop + tabDepth]),
            seg([cx - tabW / 2 + tabInset, tuckTop + tabDepth], [cx - tabW / 2, tuckTop]),
            seg([cx + tabW / 2 - tabInset, tuckTop + tabDepth], [cx + tabW / 2, tuckTop]),
        ]),
        // Closed, Pacdora shows a plain cube with the seam on top: the tuck
        // folds back under the lid (inside the front wall), not down its outside.
        foldAngle: 180, foldStage: [0.7, 1], stackLayer: 1,
    });
    // Below its crease the strip steps in by SX a side.
    const inside = L + t + gap - f.innerSetback;
    const strip: [number, number][] = [
        [-t - gap, tuckBottom], [L + t + gap, tuckBottom],
        [inside, tuckBottom - chamfer], [inside, stripBottom],
    ];
    for (const cx of [...tabCentres].reverse()) {
        strip.push(
            [cx + tabW / 2, stripBottom], [cx + tabW / 2 - tabInset, stripBottom - tabDepth],
            [cx - tabW / 2 + tabInset, stripBottom - tabDepth], [cx - tabW / 2, stripBottom],
        );
    }
    strip.push([L - inside, stripBottom], [L - inside, tuckBottom - chamfer]);
    add({
        id: id('lock-strip'), name: 'Locking strip', polygon: poly(strip),
        parentId: id('tuck'), hinge: seg([-t - gap, tuckBottom], [L + t + gap, tuckBottom]),
        // Pacdora folds it a second time where it reaches its own width, but marks that line blank: neither it nor its DXF draws one.
        foldAngle: 180, foldStage: [0.85, 1], stackLayer: 2,
    });
    return panels;
}

export function generateFourSidedCornerFlipTop(params: BoxParams): DielineResult {
    const { L, W, D } = dims(params);
    const { t } = fourSided151240Board(dims(params).t);
    const f = resolveFlaps(params);
    const wall = Math.max(1, D - t);
    // Sheet placement reproduces the DXF: first half's floor back-left corner
    // at (wall, wall + W) in sheet coordinates, second half offset (+30, -60).
    const base = halfPanels(params, 'base', wall, wall + W);
    const lid = halfPanels(params, 'lid', wall + 30, wall + W - D / 2);
    const sheet = buildDielineResult([...base, ...lid], {
        bleed: f.bleed,
        tidyBleed: true,
        parts: ['base', 'lid'],
        combinedSheet: true,
        sizes: {
            inner: { length: L - 2 * t, width: W - 2 * t, depth: D - t },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 2 * t, width: W + 2 * t, depth: D + t },
            foldOffset: t,
        },
    });
    // Pacdora's overlapping layout puts one half's lid-wing outer cut exactly
    // on the other half's lid crease; the generic builder merges that stretch
    // away, so draw the wing outer edges again explicitly.
    for (const panel of sheet.panels) {
        if (!/-lid-wing(-tip)?-(left|right)$/.test(panel.id)) continue;
        const [a, b] = [panel.polygon[1], panel.polygon[2]];
        sheet.cutPath += ` M${a.x} ${a.y} L${b.x} ${b.y}`;
    }
    // The floor-corner relief nicks start on two creases and merge away too.
    for (const panel of sheet.panels) {
        for (const slit of panel.slits ?? []) sheet.cutPath += ` M${slit.a.x} ${slit.a.y} L${slit.b.x} ${slit.b.y}`;
    }
    // Pacdora draws the bleed round each half separately, overlapping lines
    // and all, not round the union of the two.
    if (f.bleed > 0) {
        sheet.bleedPath = [base, lid].map((half) => {
            const own = buildDielineResult(half, { bleed: f.bleed, tidyBleed: true });
            const inSheet = bounds(sheet.panels.filter((p) => p.part === half[0].part).map((p) => p.polygon));
            const alone = bounds(half.map((p) => p.polygon));
            const dx = inSheet.minX - alone.minX + alone.minX - bounds(own.panels.map((p) => p.polygon)).minX;
            const dy = inSheet.minY - alone.minY + alone.minY - bounds(own.panels.map((p) => p.polygon)).minY;
            return own.bleedPath.replace(/(-?[\d.]+) (-?[\d.]+)/g,
                (_, x, y) => `${Math.round((+x + dx) * 100) / 100} ${Math.round((+y + dy) * 100) / 100}`);
        }).join(' ');
    }
    sheet.dxfBleed = f.bleed > 0;
    if (!f.bleed) sheet.bleedPath = '';
    // Pacdora's editor designs ONE half (design area 359 x 543 at defaults);
    // the downloaded DXF carries both identical halves overlapping. Keep the
    // exact half paths at their local origin so the editor can show/design a
    // single half while exports keep the two-half DXF layout.
    sheet.partPaths = Object.fromEntries([base, lid].map((half) => {
        const own = buildDielineResult(half, { bleed: f.bleed, tidyBleed: true });
        let cutPath = own.cutPath;
        for (const panel of own.panels) {
            for (const slit of panel.slits ?? []) cutPath += ` M${slit.a.x} ${slit.a.y} L${slit.b.x} ${slit.b.y}`;
        }
        return [half[0].part!, { cutPath, creasePaths: own.creasePaths, bleedPath: f.bleed > 0 ? own.bleedPath : '' }];
    }));
    return sheet;
}

/** Panel ids of one half in fold order, for tests and the 3D assembly check. */
export const FOUR_SIDED_CORNER_151240_PANELS = [
    'center', 'left', 'right', 'front', 'back',
    'corner-back-left', 'corner-flap-back-left', 'corner-back-right', 'corner-flap-back-right',
    'corner-front-left', 'corner-flap-front-left', 'corner-front-right', 'corner-flap-front-right',
    'lid', 'lid-wing-left', 'lid-wing-tip-left', 'lid-wing-right', 'lid-wing-tip-right', 'tuck', 'lock-strip',
] as const;
