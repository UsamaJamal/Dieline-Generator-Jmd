import type { BoxParams, ChipboardPiece, DielineResult, Panel, Pt } from '@/types/design';
import { polygonToPath, pt, rect, segmentToPath } from '../geometry';
import { buildDielineResult } from '../result';
import { linerPanels } from './rigid';
import { rigidCoreSheets } from './rigidCoreSheets';
import { shoulderTrayBoard } from './rigid-shoulder';
import { sheetGrid } from './sheetGrid';
import { squareBookBoard, squareBookMm, squareBookRelief, squareBookSizes } from './squareBook36010101';

// New book presets adopt 360101. This is a seven-piece style with a separate
// rear lining strip. Saved six-piece books have a different net and hinges.
// Pacdora 360101, gallery 1816, Manufacture mm, default flaps, 21 Dec 2026.
// https://www.pacdora.com/dielines-detail/custom-dimensions-luxury-box-rigid-box-dieline-360101
const parts = ['base-board', 'base', 'liner', 'back-strip', 'lid-board', 'lid', 'lid-liner'] as const;
type Part = typeof parts[number];
type Line = { a: Pt; b: Pt };
type Sheet = { panels: Panel[]; cut: string; folds: string; bleed: string };
const line = (a: Pt, b: Pt): Line => ({ a, b });
const across = (x: number, end: number, y: number) => line(pt(x, y), pt(end, y));
const down = (x: number, y: number, end: number) => line(pt(x, y), pt(x, end));
const panel = (part: Part, id: string, polygon: Pt[], parentId?: string, hinge?: Line, inside = false): Panel => ({
    part, id, name: id.split('-').join(' '), polygon, side: inside ? 'inside' : 'outside',
    foldAngle: hinge ? 90 : 0, ...(parentId && hinge ? { parentId, hinge } : {}),
});

// Sheet-local origins. rigidCoreSheets subtracts the 3 mm print margin.
function sheet(panels: Panel[], outline: Pt[], bleed: Pt[] = [], slits: Line[] = [], extraScores: Line[] = []): Sheet {
    const scores = [...panels.flatMap(p => p.hinge && p.hingeKind !== 'bend' ? [p.hinge] : []), ...extraScores];
    return {
        panels,
        cut: [polygonToPath(outline), ...slits.map(segmentToPath)].join(' '),
        folds: scores.map(({ a, b }) => [a.x, a.y, b.x, b.y].join(',')).join(' '),
        bleed: polygonToPath(bleed),
    };
}

const recessWidth = 29.5, recessDepth = 9.5, recessInset = 20;
const coverOverhang = 3;
/** Rim over the board edge: t + 0.5, but t + 0.4 at the 0.5 mm board
 * (36010101/36010102 DXFs at min board; 360101's boards are all >= 1.5). */
const rimOf = (t: number) => t + (t < 1 ? .4 : .5);
/** Square-book rim (36010101/36010102 probes 2026-12-29): the extra
 * over the board is 0.4 at t=0.5, 0.45 at t=1.75 and 0.5 from t=2;
 * between those anchors it is interpolated, not Pacdora-read. */
const rimSquare = (t: number) => t + (t <= .5 ? .4 : t >= 2 ? .5 : t <= 1.75 ? .4 + (t - .5) * .04 : .45 + (t - 1.75) * .2);

function trayBoard(L: number, W: number, H: number, bridge: number, recesses?: [number, number][]) {
    const panels = shoulderTrayBoard('base', L, W, H, bridge);
    const X = L + 2 * H, Y = W + 2 * H, c = H / 2;
    const left = H + recessInset, right = X - left;
    const spans = recesses ?? [[left, left + recessWidth], [right - recessWidth, right]];
    const edge = spans.slice().reverse().flatMap(([a, b]) => [
        pt(b, Y), pt(b, Y - recessDepth), pt(a, Y - recessDepth), pt(a, Y),
    ]);
    const outline = [pt(c, 0), pt(X - c, 0), pt(X, c), pt(X, Y - c), pt(X - c, Y),
        ...edge, pt(c, Y), pt(0, Y - c), pt(0, c)];
    // The drawing includes the straight edge across both recesses.
    const slits = [across(H, X - H, Y)];
    for (const x of [H, X - H]) {
        for (const y of [H, Y - H]) {
            const outerX = x === H ? 0 : X;
            const outerY = y === H ? 0 : Y;
            const dx = x === H ? bridge : -bridge;
            const dy = y === H ? bridge : -bridge;
            slits.push(across(outerX, outerX + dx, y), across(outerX + 2 * dx, x, y),
                down(x, outerY, outerY + dy), down(x, outerY + 2 * dy, y));
        }
    }
    return sheet(panels, outline, [], slits);
}

// One half of a rounded V relief. The three tools have different tangent
// reaches. At the last stock the rim score crosses the straight side.
function rimRelief(t: number, rimY: number, foldY: number, inset: number) {
    const radius = Math.min(1.5, t - 1);
    const handle = radius === .5 ? Math.sqrt(3) - 1.5 : radius === 1 ? .5 : 3 - 1.5 * Math.SQRT2;
    const y = rimY - radius;
    const k = handle / radius;
    const reach = 2 * handle / (1 + k * k);
    const rise = k * reach;
    const gap = Math.min(inset, handle + (y - foldY) * (reach - handle) / rise);
    const half = (x: number, sign: number) => {
        const arc = Array.from({ length: 13 }, (_, i) => {
            const u = i / 12;
            return pt(x + sign * u * (2 * (1 - u) * handle + u * reach), y - u * u * rise);
        });
        return [...arc, pt(x + sign * gap, foldY)];
    };
    return { gap, shoulder: y - 2 * radius, half };
}

/** `measured`: the square boxes' rim, relief and tabs as Pacdora's knife data has them (squareBook36010101.ts); 36010102's end lugs have no tab under the tray. */
function trayWrap(L: number, W: number, H: number, t: number, squareEnd?: number, measured?: { under: number; lugTab: boolean }) {
    const part = 'base';
    const square = squareEnd !== undefined;
    const board = measured && squareBookBoard(t);
    const end = squareEnd ?? 20, inset = board?.inset ?? (square ? Math.min(2, t + 1) : Math.min(t, 2));
    const foldY = H + t, rimY = foldY + (board?.rim ?? (square ? rimSquare(t) : rimOf(t))), bottom = rimY + H + .7;
    // Square DXFs: the under-tab chamfer stops this far short of the wall
    // fold (0.12 at t=0.5, 0.5 at t=2, 1 at t=3, 1.5 at t=5).
    const offset = board ? board.underGap : square
        ? t <= .5 ? .12 : t <= 2 ? .12 + (t - .5) * .38 / 1.5 : Math.min(1.5, .5 + (t - 2) / 2)
        : t === 3 ? 1 : .5;
    const under = measured?.under ?? 20;
    const relief = measured ? squareBookRelief(t, rimY, foldY) : rimRelief(Math.max(t, 1.5), rimY, foldY, inset);
    const widths = [end, W + .7, L + .7, W + .7, end];
    const faces = ['back', 'left', 'front', 'right', 'back-right'];
    const panels: Panel[] = [];
    const upper: Pt[] = [], lower: Pt[] = [];
    let x = 0;
    for (const [i, face] of faces.entries()) {
        const a = x, b = x + widths[i];
        x = b;
        const first = i === 0, last = i === 4, lug = first || last;
        const id = 'base-' + face;
        const parent = i < 2 ? faces[i + 1] : faces[i - 1];
        const axis = i < 2 ? b : a;
        panels.push(panel(part, id, rect(a, rimY, b - a, bottom - rimY),
            i === 2 ? undefined : 'base-' + parent, i === 2 ? undefined : down(axis, rimY, bottom)));

        const left = first ? [pt(a, foldY)] : relief.half(a, 1);
        const right = last ? [pt(b, foldY)] : relief.half(b, -1).reverse();
        const rim = 'base-rim-' + face;
        panels.push(panel(part, rim, [pt(a, rimY), ...left, ...right, pt(b, rimY)], id, across(a, b, rimY), true));
        const x0 = first && !square ? a : a + (first ? 0 : inset), x1 = last && !square ? b : b - (last ? 0 : inset);
        const tipY = lug ? rimY - end : t;
        const tip = lug ? [pt(x0, tipY), pt(x1, tipY)] : [pt(x0, t), pt(x0 + t, 0), pt(x1 - t, 0), pt(x1, t)];
        const turn = 'base-turnin-' + face;
        const turnTop = [pt(x0, tipY), pt(x1, tipY)];
        const turnLeft = first && !square ? [] : [pt(x0, relief.shoulder)];
        const turnRight = last && !square ? [] : [pt(x1, relief.shoulder)];
        panels.push(panel(part, turn, [left.at(-1)!, ...turnLeft, ...turnTop, ...turnRight, right[0]],
            rim, line(left.at(-1)!, right[0]), true));
        if (!lug) panels.push(panel(part, 'base-tip-' + face, tip, turn, across(x0, x1, t), true));
        upper.push(...left, ...turnLeft, ...tip, ...turnRight, ...right);
        const reliefY = bottom + offset;
        // Square lug under-tabs: 36010101's runs 15.5 deep at the outer
        // edge (15.12 at t=0.5, 16 at t=3), 36010102's is a sliver.
        const lugUnder = measured ? (measured.lugTab ? end + offset : 0) : square ? (end < 20 ? 15 + offset : 0) : end;
        // On a small 36010101 the tab's slanted side stops at a third of the panel.
        const slant = measured ? Math.min(under - offset, (i === 2 ? L : W) / 3) : under - offset;
        const low = first ? [pt(a, square ? bottom + lugUnder : reliefY + end), pt(b, reliefY)]
            : last ? [pt(a, reliefY), pt(b, square ? bottom + lugUnder : reliefY + end)]
            : [pt(a, reliefY), pt(a + slant, bottom + under), pt(b - slant, bottom + under), pt(b, i === 3 && measured?.lugTab === false ? bottom : reliefY)];
        // Pacdora draws no sliver under 36010102's right lug: the paper ends at the wall.
        lower.push(...(last && measured?.lugTab === false ? [pt(a, bottom), pt(b, bottom)] : low));
        const tab = panel(part, 'base-under-' + face, [pt(a, bottom), pt(b, bottom), ...low.slice().reverse()], id, across(a, b, bottom), true);
        // 36010102's sliver is not creased.
        panels.push(lug && measured?.lugTab === false ? { ...tab, hingeKind: 'bend' } : tab);
    }
    // Pacdora's green print contour stops at the underside seam, leaving
    // the five bottom glue tabs outside the printed region.
    const step = measured ? foldY - end : rimY - end - t - (t < 1 ? .4 : .5), width = x + 6, height = bottom + 6;
    const shoulder = end + inset;
    return sheet(panels, [...upper, ...lower.reverse()], [
        pt(0, step), pt(shoulder, step), pt(shoulder, 0), pt(width - shoulder, 0),
        pt(width - shoulder, step), pt(width, step), pt(width, height), pt(0, height),
    ]);
}

function backStrip(L: number, H: number, t: number) {
    const part = 'back-strip';
    const w = L + .7 - 2 * Math.min(t, 2);
    const turn = 20, rim = turn + t + .5, tip = rim + H;
    const outline = (extra: number) => [pt(0, 0), pt(w + extra, 0), pt(w + extra, tip + extra),
        pt(w + extra - t, tip + t + extra), pt(t, tip + t + extra), pt(0, tip + extra)];
    return sheet([
        panel(part, part, rect(0, rim, w, H)),
        panel(part, 'back-strip-rim', rect(0, turn, w, rim - turn), part, across(0, w, rim), true),
        panel(part, 'back-strip-turnin', rect(0, 0, w, turn), 'back-strip-rim', across(0, w, turn), true),
        panel(part, 'back-strip-tip', outline(0).slice(2), part, across(0, w, tip), true),
    ], outline(0), outline(6));
}

function coverFaces(part: 'lid-board' | 'lid', x: number, y: number, L: number, W: number, spine: number) {
    return [
        panel(part, part + '-back', rect(x, y + W + spine, L, W)),
        panel(part, part + '-spine', rect(x, y + W, L, spine), part + '-back', across(x, x + L, y + W + spine)),
        panel(part, part + '-front', rect(x, y, L, W), part + '-spine', across(x, x + L, y + W)),
    ];
}

function coverBoard(L: number, W: number, spine: number, bridge: number, slit = coverOverhang + recessInset + recessWidth / 2) {
    // These two short cuts register with the centres of the tray recesses.
    return sheet(coverFaces('lid-board', 0, 0, L, W, spine), rect(0, 0, L, W * 2 + spine), [],
        [down(slit, 0, bridge), down(L - slit, 0, bridge)]);
}

function coverWrap(L: number, W: number, spine: number, t: number, side = 25, rim = rimOf(t), end = 30 + t) {
    const part = 'lid';
    const x0 = side + rim, x1 = x0 + L, y0 = end + rim, y1 = y0 + 2 * W + spine;
    const X = x1 + x0, Y = y1 + y0;
    const angle = Math.PI / 18;
    const slope = Math.tan(angle);
    const panels = coverFaces(part, x0, y0, L, W, spine);
    const slits = [down(x0, end, y0), down(x1, end, y0), down(x0, y1, Y - end), down(x1, y1, Y - end)];
    const scores = [across(side, x0, y0), across(x1, X - side, y0)];
    const faces: [string, number, number][] = [['front', y0, y0 + W], ['spine', y0 + W, y1 - W], ['back', y1 - W, y1]];
    for (const [face, a, b] of faces) {
        if (face !== 'front') scores.push(across(0, side, a), across(side, x0, a), across(x1, X - side, a), across(X - side, X, a));
        for (const hand of ['left', 'right']) {
            const id = face + '-' + hand;
            const left = hand === 'left';
            const edge = left ? side : X - side;
            const fold = left ? x0 : x1;
            const outer = left ? 0 : X;
            const dy = side * slope;
            const wing = [pt(edge, a), pt(outer, face === 'front' ? a + dy : a),
                pt(outer, face === 'back' ? b - dy : b), pt(edge, b)];
            // End slits separate these small triangular ears from the
            // top and bottom turn-ins. Each ear belongs to the side rim.
            const edgePanel = [pt(edge, a), pt(fold, face === 'front' ? end : a),
                pt(fold, face === 'back' ? Y - end : b), pt(edge, b)];
            panels.push(
                panel(part, 'lid-rim-' + id, left ? edgePanel : edgePanel.reverse(), 'lid-' + face, down(fold, a, b), true),
                panel(part, 'lid-turnin-' + id, left ? wing.reverse() : wing, 'lid-rim-' + id, down(edge, a, b), true),
            );
        }
    }
    for (const top of [true, false]) {
        const id = top ? 'top' : 'bottom';
        const y = top ? y0 : y1;
        const far = top ? 0 : Y;
        const turn = top ? end : Y - end;
        const flap = [pt(x0, turn), pt(side + y0, far), pt(X - side - y0, far), pt(x1, turn)];
        panels.push(
            panel(part, 'lid-rim-' + id, rect(x0, Math.min(y, turn), L, rim), top ? 'lid-front' : 'lid-back', across(x0, x1, y), true),
            panel(part, 'lid-turnin-' + id, top ? flap : flap.reverse(), 'lid-rim-' + id, across(x0, x1, turn), true),
        );
    }
    // Intersect the offset 10° shoulder and 45° end mitre to keep the
    // perpendicular bleed exactly 3 mm even at the two changes of slope.
    const outline = (margin: number) => {
        const width = X + 2 * margin, height = Y + 2 * margin;
        const diagonal = side + y0 + margin * (2 - Math.SQRT2);
        const wall = y0 + side * slope + margin * (1 + slope - 1 / Math.cos(angle));
        const x = (diagonal - wall) / (1 - slope), y = diagonal - x;
        return [pt(0, wall), pt(x, y), pt(diagonal, 0), pt(width - diagonal, 0), pt(width - x, y),
            pt(width, wall), pt(width, height - wall), pt(width - x, height - y),
            pt(width - diagonal, height), pt(diagonal, height), pt(x, height - y), pt(0, height - wall)];
    };
    return sheet(panels, outline(0), outline(3), slits, scores);
}

function coverLiner(L: number, W: number, H: number, t: number) {
    const w = L - 2 * t, h = W - t, returnH = Math.round(H / 2);
    return sheet([
        panel('lid-liner', 'lid-liner-front', rect(0, 0, w, h)),
        panel('lid-liner', 'lid-liner-spine', rect(0, h, w, returnH), 'lid-liner-front', across(0, w, h)),
    ], rect(0, 0, w, h + returnH), rect(0, 0, w + 6, h + returnH + 6));
}

export function generateBook360101(p: BoxParams): DielineResult | undefined {
    const t = p.thickness;
    const L = p.length + 2 * t, W = p.width + 2 * t, H = p.depth + t;
    if (p.style !== 'rigid-book' || p.construction !== 'rigid' || p.rigidCoreProfile !== 360101
        || !p.rigidLocalPreview || p.unit !== 'mm' || p.options || p.flapSizes
        || p.rigid?.boardThickness !== t || p.rigid.turnIn !== 18 || Object.keys(p.rigid).length !== 2
        || L !== 214 || W !== 154 || H !== 57 || ![1.5, 2, 2.5, 3].includes(t)) return;

    const bridge = t === 1.5 ? 3 : 4;
    const coverL = L + 2 * coverOverhang, coverW = W + coverOverhang, spine = H + 2 * coverOverhang;
    const linerL = p.length - 1, linerW = p.width - 1;
    const sheets = {
        'base-board': trayBoard(L, W, H, bridge),
        base: trayWrap(L, W, H, t),
        liner: sheet(linerPanels(linerL, linerW, 0), rect(0, 0, linerL, linerW), rect(0, 0, linerL + 6, linerW + 6)),
        'back-strip': backStrip(L, H, t),
        'lid-board': coverBoard(coverL, coverW, spine, bridge),
        lid: coverWrap(coverL, coverW, spine, t),
        'lid-liner': coverLiner(coverL, coverW, H, t),
    };
    const { panels, labels } = sheetGrid([
        [['Tray · greyboard', sheets['base-board'].panels], ['Tray · wrapping paper', sheets.base.panels],
            ['Tray · liner', sheets.liner.panels], ['Tray · back strip', sheets['back-strip'].panels]],
        [['Cover · greyboard', sheets['lid-board'].panels], ['Cover · wrapping paper', sheets.lid.panels],
            ['Cover · liner', sheets['lid-liner'].panels]],
    ]);
    const chipboard: ChipboardPiece[] = [
        { part: 'base-board', name: 'Tray board (one piece, V-grooved)', width: L + 2 * H, height: W + 2 * H, quantity: 1 },
        { part: 'lid-board', name: 'Book back board', width: coverL, height: coverW, quantity: 1 },
        { part: 'lid-board', name: 'Book spine board', width: coverL, height: spine, quantity: 1 },
        { part: 'lid-board', name: 'Book front board', width: coverL, height: coverW, quantity: 1 },
    ];
    const result = buildDielineResult(panels, { parts: [...parts], combinedSheet: true, sheetLabels: labels });
    return rigidCoreSheets({ ...result, chipboard }, sheets);
}

/**
 * Square magnetic book boxes (Pacdora 36010101: 110 x 110 x 50 mm
 * Manufacture, board 2 mm, DXF range 0.5-3; 36010102 open square:
 * 215 x 215 x 90 mm, board 2 mm, DXF range 0.5-5; captured 2026-12-28).
 * Same seven sheets as 360101: tray board (floor = entered size, walls
 * = entered depth at every board, corner bridges min(4, 2t); one centred
 * 22.5 recess on 36010101, two 29.5 recesses on 36010102), tray wrap
 * band in the detailed 360101 shape (end lug extending its own width
 * past the wall, three faces W/L/W + 0.7, end lug; under tab 20
 * chamfered, wall H + 0.7, rim t + 0.5 or t + 0.4 at the 0.5 board,
 * lining H inset min(2, t + 1), tip t mitred), floor liner L - 2t - 1
 * square, rear lining strip (tip mitred, drawn turn-in at the top),
 * cover board (L + 6, or L + 2t when thicker, by faces W + 3 and spine
 * H + 6), cover wrap (side turn-in 20 on 36010101, 25 on 36010102; end
 * turn-in 30 + t, rim t + 0.5) and cover liner. 36010101's rear strip is
 * tip t + wall H + rim t + 0.5 + turn-in 15 and its cover liner is the
 * front (W + 3 - t) plus a 25 return; 36010102's rear strip adds a
 * lining H + 0.7 under a rim of t + 0.5 + min(t, 1.5) with a 20 turn-in,
 * and its cover liner runs front + spine (95.7 - 2t at the default size)
 * + 45 return. Sheet sizes at default/min/max board are read off the
 * DXFs; boards and sizes between are the formulas above, not Pacdora
 * measurements. Cover slits sit at 37.75 on 36010102 (moving out with
 * the cover length), length = bridge, read off the DXFs.
 *
 * Both have since been read at every board and many sizes: their allowances
 * come from squareBook36010101.ts, not from the figures above.
 */
const squareBook = {
    36010101: { end: 15, backTurn: 15, backLining: false, side: 20, linerSpine: false, linerReturn: 25, slit: 28 },
    36010102: { end: 20, backTurn: 20, backLining: true, side: 25, linerSpine: true, linerReturn: 45, slit: 37.75 },
} as const;

function backStripSquare(L: number, H: number, t: number, turn: number, lining: boolean, edge: number) {
    const part = 'back-strip';
    // Width steps at the 2 mm board (probes 2026-12-29): L - 2.3 below
    // it (t=0.5 and t=1.75), L - 3.3 from t=2 up; the step edge between
    // 1.75 and 2 was not pinned.
    const w = L - (t < 2 ? 2.3 : 3.3);
    const rim = edge;
    const yWall = t, yRim = yWall + H, yNext = yRim + rim, Y = yNext + (lining ? H + .7 : 0) + turn;
    const panels = [
        panel(part, part, rect(0, yWall, w, H)),
        panel(part, 'back-strip-tip', rect(0, 0, w, t), part, across(0, w, yWall), true),
        panel(part, 'back-strip-rim', rect(0, yRim, w, rim), part, across(0, w, yRim), true),
    ];
    if (lining) {
        panels.push(panel(part, 'back-strip-lining', rect(0, yNext, w, H + .7), 'back-strip-rim', across(0, w, yNext), true));
        panels.push(panel(part, 'back-strip-turnin', rect(0, Y - turn, w, turn), 'back-strip-lining', across(0, w, Y - turn), true));
    } else {
        panels.push(panel(part, 'back-strip-turnin', rect(0, yNext, w, turn), 'back-strip-rim', across(0, w, yNext), true));
    }
    // Pacdora draws the strip turn-in at the top and tip at the bottom
    // (DXF folds at 2 / 52 / 54.5 from the tip end on 36010101), the
    // reverse of the panel order above, so flip the sheet vertically.
    // Tip corners are mitred by t, and on 36010102 the turn-in end
    // corners by the turn-in depth; bleed is the 3 mm offset.
    const mitre = lining ? turn : 0;
    const flip = (p: Pt) => pt(p.x, Y - p.y);
    const flipped = panels.map(p => ({
        ...p, polygon: p.polygon.map(flip),
        ...(p.hinge ? { hinge: line(flip(p.hinge.a), flip(p.hinge.b)) } : {}),
    }));
    const d = 3 * (Math.SQRT2 - 1);
    const cut = [pt(0, mitre), pt(mitre, 0), pt(w - mitre, 0), pt(w, mitre),
        pt(w, Y - t), pt(w - t, Y), pt(t, Y), pt(0, Y - t)];
    const bleed = (mitre
        ? [pt(-3, mitre - d), pt(mitre - d, -3), pt(w - mitre + d, -3), pt(w + 3, mitre - d)]
        : [pt(-3, -3), pt(w + 3, -3)]).concat([
        pt(w + 3, Y + 3 - t), pt(w + 3 - t, Y + 3), pt(t - 3, Y + 3), pt(-3, Y + 3 - t),
    ]).map(p => pt(p.x + 3, p.y + 3));
    return sheet(flipped, cut, bleed);
}

function coverLinerSquare(coverL: number, coverW: number, H: number, t: number, spine: boolean, back: number) {
    const w = coverL - 2 * t, front = coverW - t;
    const spineH = spine ? H + 5.7 - 2 * t : 0;
    const panels = [
        panel('lid-liner', 'lid-liner-front', rect(0, back + spineH, w, front)),
        panel('lid-liner', spine ? 'lid-liner-return' : 'lid-liner-spine', rect(0, 0, w, back),
            spine ? 'lid-liner-spine' : 'lid-liner-front', across(0, w, back), true),
    ];
    if (spine) panels.push(panel('lid-liner', 'lid-liner-spine', rect(0, back, w, spineH), 'lid-liner-front', across(0, w, back + spineH), true));
    const Y = back + spineH + front;
    // Pacdora draws the front at the top, return at the bottom (DXF fold
    // 25 from the return end on 36010101), so flip the sheet vertically.
    const flip = (p: Pt) => pt(p.x, Y - p.y);
    const flipped = panels.map(p => ({
        ...p, polygon: p.polygon.map(flip),
        ...(p.hinge ? { hinge: line(flip(p.hinge.a), flip(p.hinge.b)) } : {}),
    }));
    return sheet(flipped, rect(0, 0, w, Y), rect(0, 0, w + 6, Y + 6));
}

export function generateBookSquare(p: BoxParams): DielineResult | undefined {
    const profile = p.rigidCoreProfile;
    if (p.style !== 'rigid-book' || p.construction !== 'rigid' || (profile !== 36010101 && profile !== 36010102)) return;
    const a = squareBook[profile];
    const scale = p.unit === 'in' ? 25.4 : 1;
    const [L, W, H, t] = [p.length, p.width, p.depth, p.rigid?.boardThickness ?? p.thickness].map(v => p.unit === 'in' ? squareBookMm(v * scale) : v);
    const coverL = Math.max(L + 2 * coverOverhang, L + 2 * t);
    // Cover face grows past the 3 mm board (probe 2026-12-29: 36010102
    // at t=4 is W + 4 a face, lid board 534 long, not 532; t=5 W + 5).
    const coverW = W + coverOverhang + Math.max(0, t - 3);
    const spine = H + 2 * coverOverhang;
    const measured = { ...squareBookBoard(t), ...squareBookSizes(L, W, H, t), lugTab: profile === 36010101 };
    const liner = Math.max(5, L - 2 * t - 1), linerW = Math.max(5, W - 2 * t - 1);
    const bridge = Math.min(4, 2 * t);
    // Tray-board recesses (probes 2026-12-29): width min(29.5, L/4 - 5)
    // (20 at L=100, 22.5 at L=110, 25 at L=120, 29.5 from L=205 up),
    // count ceil(L/110) (one centred at L=100/110, two inset 20 from
    // the floor edges at L=120/205/215, those two plus a centred one
    // at L=225). Count thresholds between the probes are unverified.
    const recessW = Math.min(recessWidth, Math.max(5, L / 4 - 5));
    // 36010101's own counts, evenly spread from 20 in, are in squareBook36010101.ts.
    const recessCount = measured?.recesses ?? Math.max(1, Math.ceil(L / 110));
    const recessAt = (centre: number): [number, number] => [centre - recessW / 2, centre + recessW / 2];
    const recesses: [number, number][] = recessCount === 1
        ? [recessAt(H + L / 2)]
        : measured
        ? Array.from({ length: recessCount }, (_, i) => recessAt(H + recessInset + recessW / 2
            + i * (L - 2 * recessInset - recessW) / (recessCount - 1)))
        : [
            [H + recessInset, H + recessInset + recessW],
            ...(recessCount > 2 ? [recessAt(H + L / 2)] : []),
            [H + L - recessInset - recessW, H + L - recessInset],
        ];
    const sheets = {
        'base-board': trayBoard(L, W, H, bridge, recesses),
        base: trayWrap(L, W, H, t, measured?.turn ?? a.end, measured),
        liner: sheet(linerPanels(liner, linerW, 0), rect(0, 0, liner, linerW), rect(0, 0, liner + 6, linerW + 6)),
        'back-strip': backStripSquare(L, H, t, a.backLining ? measured.under : measured.turn, a.backLining, a.backLining ? measured.liningRim : measured.rim),
        'lid-board': coverBoard(coverL, coverW, spine, bridge, measured ? measured.overhang + measured.coverSlit : a.slit + (coverL - L - 2 * coverOverhang) / 2),
        lid: coverWrap(coverL, coverW, spine, t, measured?.coverSide ?? a.side, measured?.coverRim, measured?.coverEnd),
        'lid-liner': coverLinerSquare(coverL, coverW, H, t, a.linerSpine, measured?.liningReturn ?? a.linerReturn),
    };
    const { panels, labels } = sheetGrid([
        [['Tray · greyboard', sheets['base-board'].panels], ['Tray · wrapping paper', sheets.base.panels],
            ['Tray · liner', sheets.liner.panels], ['Tray · back strip', sheets['back-strip'].panels]],
        [['Cover · greyboard', sheets['lid-board'].panels], ['Cover · wrapping paper', sheets.lid.panels],
            ['Cover · liner', sheets['lid-liner'].panels]],
    ]);
    const chipboard: ChipboardPiece[] = [
        { part: 'base-board', name: 'Tray board (one piece, V-grooved)', width: L + 2 * H, height: W + 2 * H, quantity: 1 },
        { part: 'lid-board', name: 'Book back board', width: coverL, height: coverW, quantity: 1 },
        { part: 'lid-board', name: 'Book spine board', width: coverL, height: spine, quantity: 1 },
        { part: 'lid-board', name: 'Book front board', width: coverL, height: coverW, quantity: 1 },
    ];
    const result = buildDielineResult(panels, { parts: [...parts], combinedSheet: true, sheetLabels: labels });
    return rigidCoreSheets({ ...result, chipboard }, sheets);
}
