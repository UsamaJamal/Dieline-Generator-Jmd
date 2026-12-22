import hanging80 from '../../../fixtures/dielines/hanging-window-100025-80x70x110-white-350g.json';
import hanging from '../../../fixtures/dielines/hanging-window-100025-demo.json';
import windowBox from '../../../fixtures/dielines/window-100242-demo.json';
import type { BoxParams, Panel } from '../../../types/design';
import { polygonsToPath, pt, signedArea } from '../geometry';
import { dims, hinge } from './parts';
import { hangerFluteBleed, hangingDrawing } from './hanging100025';

type Fold = [number, number, number, number];
type Face = [source: string, id: string, parent?: string, fold?: Fold, angle?: number, secondFold?: Fold];

// Manufacture coordinates in mm, from the Pacdora reference drawings. A second
// fold joins the split front to its other neighbour or resumes beyond a slot.
// 100242 only. Parent-relative rotations from the 0.50 mm demo. The two
// locking ears double back against the tuck, unlike the upright side walls.
export const doubleTray: Face[] = [
    ['H', 'back'],
    ['HL', 'glue', 'back', [16, 140.6, 16, 441], 91],
    ['FL', 'side-1', 'back', [136.6, 140.1, 136.6, 441], 89.8],
    ['F1', 'front', 'side-1', [257.2, 140.6, 257.2, 190.15], 89.8],
    ['F2', 'front-bottom', 'side-1', [257.2, 391.15, 257.2, 441], 89.8, [377.8, 391.15, 377.8, 441]],
    ['FR', 'side-2', 'front', [377.8, 140.6, 377.8, 190.15], 89.8],
    ['HT', 'top-lid', 'back', [16, 140.1, 136.6, 140.1], 89.6204],
    ['HT1', 'top-tuck', 'top-lid', [35.5, 20, 117.1, 20], 90.2],
    ['TR', 'top-pin-right', 'top-tuck', [116.6, 0, 116.6, 19.5], 179.8],
    ['TL', 'top-pin-left', 'top-tuck', [36, 0, 36, 19.5], 179.8],
    ['FLT', 'top-dust-1', 'side-1', [137.665331, 140.6, 257.2, 140.6], 90.2],
    ['FT', 'top-dust-front', 'front', [257.2, 140.6, 277.95, 140.6], 90.2, [357.05, 140.6, 377.8, 140.6]],
    ['FRT', 'top-dust-2', 'side-2', [377.8, 140.6, 497.9, 140.6], 90.2],
    ['HB', 'bottom-back', 'back', [16.4, 441.2, 136.2, 441.2]],
    ['HB1', 'bottom-back-hook', 'bottom-back', [129.528932, 448.271068, 76.3, 501.5], -1.8],
    ['FB', 'bottom-front', 'front-bottom', [257.6, 441.2, 377.4, 441.2]],
    ['FB1', 'bottom-front-hook', 'bottom-front', [370.728932, 448.271068, 317.5, 501.5], -1.8],
    ['FLB', 'bottom-side-1', 'side-1', [137, 441.2, 256.8, 441.2]],
    ['FRB', 'bottom-side-2', 'side-2', [378.2, 441.2, 497.9, 441.2]],
];

// FT2 in the source is the zero-area join between the two plies at y = 50.
const hangTab: Face[] = [
    ['F', 'back'],
    ['FT1', 'hang-face', 'back', [197.2, 90, 317.8, 90], 0],
    ['FT3', 'hang-tab', 'hang-face', [207.2, 50, 307.8, 50], 180],
    ['FT4', 'hang-lip', 'hang-tab', [199.2, 10, 315.8, 10], 0],
    ['FR', 'side-1', 'back', [197.2, 90, 197.2, 250.85]],
    ['FRT', 'top-dust-1', 'side-1', [136.85, 90, 196.2, 90]],
    ['H', 'front', 'side-1', [136.6, 89.75, 136.6, 250.6]],
    ['HL', 'glue', 'front', [16, 90, 16, 250.6]],
    ['HT2', 'top-lid', 'front', [16, 89.5, 136.6, 89.5]],
    ['HT1', 'top-tuck', 'top-lid', [24, 30.65, 128.6, 30.65]],
    ['FRB', 'bottom-dust-1', 'side-1', [137.1, 250.6, 196.95, 250.6]],
    ['FL', 'side-2', 'back', [317.8, 90, 317.8, 250.85]],
    ['FLB', 'bottom-dust-2', 'side-2', [318.05, 250.6, 377.9, 250.6]],
    ['FLT', 'top-dust-2', 'side-2', [318.8, 90, 377.9, 90]],
    ['FB2', 'bottom-lid', 'back', [197.2, 251.1, 317.8, 251.1]],
    ['FB1', 'bottom-tuck', 'bottom-lid', [205.2, 309.95, 309.8, 309.95]],
];

// Live White 350 Manufacture sheet, 80 × 70 × 110. It shares the older
// demo's ply order and panel IDs, but has different folds and cut contours.
const hanging80Folds: Record<string, Fold> = {
    FT1: [166, 90, 246, 90],
    FT3: [176, 50, 236, 50],
    FT4: [168, 10, 244, 10],
    FR: [166, 90, 166, 199.75],
    FRT: [96.25, 90, 165, 90],
    H: [96, 89.75, 96, 199.5],
    HL: [16, 90, 16, 199.5],
    HT2: [16, 89.5, 96, 89.5],
    HT1: [24, 21.25, 88, 21.25],
    FRB: [96.5, 199.5, 165.75, 199.5],
    FL: [246, 90, 246, 199.75],
    FLB: [246.25, 199.5, 315.5, 199.5],
    FLT: [247, 90, 315.5, 90],
    FB2: [166, 200, 246, 200],
    FB1: [174, 268.25, 238, 268.25],
};

type Sheet = {
    size: [number, number, number];
    hanger: boolean;
    faces: Face[];
    contours: Record<string, number[][][]>;
};

const sheets: Sheet[] = [
    { size: [120.6, 120.6, 301.1], hanger: false, faces: doubleTray, contours: windowBox },
    { size: [120.6, 60.6, 161.1], hanger: true, faces: hangTab, contours: hanging },
    {
        size: [80, 70, 110], hanger: true, contours: hanging80,
        faces: hangTab.map(([key, id, parent, , angle]): Face => [key, id, parent, hanging80Folds[key], angle]),
    },
];

// Manufacture sheet 120.6 × 120.6 × 301.1 only. No interpolation through
// the change of relief geometry between the 0.33 and 0.35 mm references.
// caliper, side score Y, dust start X, relief radius, shoulder inset,
// relief endpoint X/Y, pin tangency X/Y. See window-demo-sheets.md.
const windowRows = [
    [.20, 140.4, 136.6, 0, 3.20, 136.6, 140.4, 35.821083, 19.601114],
    [.26, 140.34, 136.6, 0, 3.25, 136.6, 140.34, 35.765932, 19.481296],
    [.27, 140.33, 136.6, 0, 3.25, 136.6, 140.33, 35.756673, 19.461321],
    [.32, 140.28, 136.6, 0, 3.30, 136.6, 140.28, 35.710087, 19.361418],
    [.33, 140.27, 136.6, 0, 3.35, 136.6, 140.27, 35.700711, 19.341432],
    [.35, 140.6, 137.332843, .45, 3.35, 137.401191, 140.531363, 35.681902, 19.301457],
    [.42, 140.6, 137.505106, .55, 3.40, 137.588341, 140.512201, 35.615449, 19.161499],
    [.46, 140.6, 137.585227, .60, 3.45, 137.682695, 140.496379, 35.57704, 19.081494],
    [.50, 140.6, 137.665331, .65, 3.50, 137.777726, 140.47948, 35.538311, 19.00147],
    [.55, 140.6, 137.59641, .65, 3.55, 137.776655, 140.430965, 35.489447, 18.901416],
    [1, 140.6, 138.463325, 1.2, 4, 138.86577, 140.151484, 35.026289, 18.000346],
];

function windowStock(sheet: Sheet, row: number[]): Sheet {
    const [t, top, dust, radius, inset, endX, endY, pinX, pinY] = row;
    const dy = .5 - t;
    const nFlute = t === 1;
    const lastEdge = nFlute ? 497.4 : 497.9;
    const move = (x: number, y: number) => {
        if (x === 497.9) x = lastEdge;
        if (nFlute && y === 140.6 && (x === 277.95 || x === 357.05)) x += x < 300 ? -.25 : .25;
        if (y >= 150) return [x, y + dy];
        if (y === 140.1) return [x, y + dy];
        if (y === 140.6) return [x === 137.665331 ? dust : x, top];
        if (y === 20 && (x === 35.5 || x === 117.1)) return [x + (x < 36 ? dy : -dy), y];
        return [x, y === 19.5 ? y + dy : y];
    };
    const foldAtStock = (a?: Fold): Fold | undefined => a &&
        [...move(a[0], a[1]), ...move(a[2], a[3])] as Fold;
    const faces = sheet.faces.map(([key, id, parent, fold, angle, extra]): Face =>
        [key, id, parent, foldAtStock(fold), angle, foldAtStock(extra)]);
    const contours: Sheet['contours'] = {};
    for (const [key, rings] of Object.entries(sheet.contours)) {
        const points = rings[0].map(([x, y]) => {
            if (key === 'HL' && y < 150) return [x, top + y - 140.6];
            if ((key === 'HB' || key === 'FB') && y === 448.094291) {
                const shift = dy / Math.sqrt(8);
                return [x + shift, y + dy + shift];
            }
            if (['TL', 'TR', 'HT1'].includes(key) && y > 18) {
                const axis = x < 70 ? 36 : 116.6;
                if (Math.abs(y - 19.00147) < .00001) return [x < 70 ? pinX : 152.6 - pinX, pinY];
                return [axis + (x - axis) * t / .5, 20 + (y - 20) * t / .5];
            }
            if (key === 'FL' && y < 150 && x < 138) {
                if (!radius) return [136.6, top];
                if (x === 137.665331) return [dust, top];
                return [136.6 + (x - 136.6) * radius / .65, 140.1 + dy + (y - 140.1) * radius / .65];
            }
            if (key === 'FLT' || key === 'FRT' || key === 'FT') {
                if (x === 137.665331) return [dust, top];
                if (x === 137.777726) return [endX, endY];
                if (x < 142 || x > 492) {
                    if (x === 497.9) return [lastEdge, top];
                    const shift = x < 142 ? inset - 3.5 : lastEdge - 497.9 - (inset - 3.5);
                    return [x + shift, top - (y === 137.1 ? inset : 36)];
                }
                const axis = x < 317.5 ? 257.2 : 377.8;
                if (Math.abs(x - axis) < 1) return [axis + (x - axis) * radius / .65, top + (y - 140.6) * radius / .65];
                if (y === 104.6) return [axis + Math.sign(x - axis) * (36 + radius * (Math.SQRT2 - 1)), top - 36];
                if (nFlute && key === 'FT') return [x + (x < 300 ? -.25 : .25), y];
                return [x, top + y - 140.6];
            }
            return move(x, y);
        });
        contours[key] = [points.filter(([x, y], i) => !i || x !== points[i-1][0] || y !== points[i-1][1])];
    }
    // The N-flute corner at the base of the lid uses two quadratics
    // after the 1.2 mm round. The dust score splits them at y=140.6.
    if (nFlute) {
        const left = contours.FL[0];
        const tab = contours.FLT[0];
        const arc = Array.from({ length: 13 }, (_, i) => {
            const a = Math.PI - i * Math.PI / 24;
            return [137.8 + 1.2 * Math.cos(a), 139.6 + 1.2 * Math.sin(a)];
        });
        const quad = ([x,y]: number[], cx: number, cy: number, [u,v]: number[]) =>
            Array.from({ length: 7 }, (_, i) => {
                const b = (i+1) / 8, a = 1-b;
                return [a*a*x + 2*a*b*cx + b*b*u, a*a*y + 2*a*b*cy + b*b*v];
            });
        left.splice(0, 7, ...arc, ...quad([137.8,140.8], 138.161814,140.8, tab[0]));
        tab.splice(1, 0, ...quad(tab[0], 138.722718,140.427938, tab[1]));
    }
    // The live combined cut rounds the seam with a 21 mm arc. The older
    // 3D demo panel has a straight bevel on the same end.
    const drop = 441 - 420.715558;
    const scale = Math.sqrt(21 ** 2 / (16 ** 2 + drop ** 2) - .25);
    const centerX = 8 + scale * drop;
    const centerY = 441 + dy - drop / 2 - scale * 16;
    const start = Math.atan2(441 + dy - centerY, 16 - centerX);
    const end = Math.atan2(420.715558 + dy - centerY, -centerX);
    const seam = contours.HL[0].slice(0, 3);
    for (let i = 1; i <= 24; i++) {
        const a = start + (end - start) * i / 24;
        seam.push([centerX + 21 * Math.cos(a), centerY + 21 * Math.sin(a)]);
    }
    contours.HL = [seam];
    return { ...sheet, contours, faces };
}

function referenceSheet(params: BoxParams) {
    const o = params.options;
    if (params.style !== 'reverse-tuck' || !o?.window || !!o.hangTab === !!o.doubleTray) return;
    if (Object.entries(o).some(([k,v]) => v && !['window', 'hangTab', 'doubleTray'].includes(k) && !(k === 'bottom' && v === 'tuck'))) return;
    if (params.flapSizes && (params.flapSizes.standard !== true || Object.entries(params.flapSizes).some(([k,v]) => k !== 'standard' && v !== undefined))) return;
    const { L, W, D, t } = dims(params);
    if (params.construction !== 'folding' && !(params.construction === 'corrugated' && t >= 1 && params.flapSizes?.standard)) return;
    const sheet = sheets.find(({ size, hanger }) => hanger === !!o.hangTab
        && size.every((value, i) => Math.abs(value - [L, W, D][i]) < 1e-6));
    if (!sheet) return;
    if (sheet.contours === hanging80 && params.flapSizes?.standard && Math.abs(t - .5) > 1e-6) {
        const drawing = hangingDrawing(t, params.measuredPaperPreset && params.measuredEditorStock === 'corrugated-custom');
        if (!drawing) return;
        const faces = hangTab.map(([key, id, parent, , angle]): Face => [key, id, parent, drawing.folds[key], angle]);
        return { ...sheet, contours: drawing.contours, faces };
    }
    if (sheet.hanger || !params.flapSizes?.standard) return Math.abs(t - .5) < 1e-6 ? sheet : undefined;
    const row = windowRows.find(([caliper]) => Math.abs(caliper - t) < 1e-6);
    return row && windowStock(sheet, row);
}

// The two score overruns extend one caliper past the hinge. Keep the
// full two-caliper cuts at both edges of the hanger.
export function hangingWindowScoreEnds(params: BoxParams) {
    if (!params.options?.hangTab || referenceSheet(params)?.size[0] !== 80) return;
    const { t } = dims(params);
    return [hinge(pt(166 - 2*t, 90), pt(166 - t, 90)), hinge(pt(246 + t, 90), pt(246 + 2*t, 90))];
}

export function windowReferencePanels(params: BoxParams): Panel[] | undefined {
    const sheet = referenceSheet(params);
    if (!sheet) return;
    const { contours, faces } = sheet;
    const segment = ([x1,y1,x2,y2]: Fold) => hinge(pt(x1,y1), pt(x2,y2));
    return faces.map(([key,id,parentId,fold,angle,extra]): Panel => {
        const [polygon, ...holes] = contours[key].map(points => points.map(([x,y]) => pt(x,y)));
        return {
            id, name: id.replace(/(^|-)(.)/g, (_, gap, letter) => (gap ? ' ' : '') + letter.toUpperCase()),
            polygon: signedArea(polygon) > 0 ? polygon : polygon.reverse(),
            ...(holes.length ? { holes } : {}),
            ...(fold ? { hinge: segment(fold), parentId } : {}),
            ...(extra ? { creases: [segment(extra)] } : {}),
            foldAngle: angle ?? (fold ? 90 : 0),
            side: id.includes('dust') || id === 'hang-tab' ? 'inside' : 'outside',
        };
    });
}

// Live 3 mm bleed, before SVG translate(-3,-3). Each row stores caliper,
// dust shoulders, outer return and the diagonal hook's two offset corners.
const windowBleeds = [
    [.20, 225.44264, 139.15736, 499.60995, 500.66235, 138.91969, 379.80603, 449.44153, 377.86133, 451.46082],
    [.26, 225.44264, 139.09735, 499.55978, 500.6123, 138.80966, 379.80139, 449.36874, 377.84656, 451.38605],
    [.27, 225.44264, 139.08737, 499.55978, 500.6123, 138.79967, 379.8006, 449.3566, 377.84409, 451.3736],
    [.32, 225.44264, 139.03735, 499.50967, 500.56226, 138.69958, 379.79675, 449.29599, 377.83176, 451.31128],
    [.33, 225.44264, 139.02736, 499.4595, 500.51218, 138.63956, 379.79599, 449.28387, 377.82932, 451.29883],
    [.35, 225.25626, 139.54375, 499.4595, 500.51218, 138.96956, 379.79443, 449.25967, 377.82443, 451.27393],
    [.42, 225.21483, 139.58517, 499.40939, 500.46213, 138.91948, 379.78909, 449.17496, 377.80725, 451.18674],
    [.46, 225.19412, 139.60591, 499.35925, 500.41211, 138.86945, 379.78604, 449.12656, 377.79739, 451.13693],
    [.50, 225.1734, 139.62659, 499.30911, 500.362, 138.81938, 379.78299, 449.07825, 377.78763, 451.08716],
    [.55, 225.1734, 139.62659, 499.25897, 500.31195, 138.7693, 379.77921, 449.01785, 377.77542, 451.0249],
];

export function windowBleed(params: BoxParams) {
    if (params.options?.hangTab && params.flapSizes?.standard && referenceSheet(params)?.size[0] === 80) {
        const points = hangerFluteBleed(dims(params).t);
        return points ? { bleed: 5, bleedPath: polygonsToPath([points]) } : undefined;
    }
    if (!params.options?.doubleTray || !params.flapSizes?.standard || !referenceSheet(params)) return;
    const { t } = dims(params);
    if (Math.abs(t - 1) < 1e-6) return nFluteBleed();
    const row = windowBleeds.find(([caliper]) => Math.abs(caliper - t) < 1e-6);
    if (!row) return;
    const [, left, valley, right, outer, outerY, ax, ay, bx, by] = row;
    const dy = .5 - t, top = (t < .35 ? 140.6 - t : 140.6) - 36;
    const points = [pt(13, 444 + dy)];
    const line = (x: number, y: number) => points.push(pt(x - 3, y - 3));
    function quad(cx: number, cy: number, x: number, y: number) {
        const a = points[points.length - 1];
        for (let i = 1; i <= 20; i++) {
            const v = i / 20, u = 1 - v;
            line(u*u*(a.x+3) + 2*u*v*cx + v*v*x, u*u*(a.y+3) + 2*u*v*cy + v*v*y);
        }
    }
    line(16, 12);
    quad(16, 7.029438, 19.514719, 3.514719);
    quad(23.029438, 0, 28, 0);
    line(130.6, 0);
    quad(135.57056, 0, 139.08528, 3.514715);
    quad(142.60001, 7.029437, 142.60001, 12);
    line(142.6, top);
    for (const shift of [0, 120.6]) {
        line(left + shift, top);
        line(260.2 + shift, valley);
        line(520.4 - left + shift, top);
    }
    line(right, top);
    line(outer, outerY);
    line(503.9, top + 37.75736);
    line(503.9, 445.43533 + dy);
    for (const shift of [0, 241.2]) {
        line(shift ? 200.94556 : 442.34998, 507.5 + dy);
        line(401.04678 - shift, 507.5 + dy);
        line(ax - shift, ay);
        line(bx - shift, by);
        line(380.8 - shift, 454.09949 + dy);
        line(380.8 - shift, 536.5 + dy);
        quad(380.8 - shift, 539.39954 + dy, 378.74973 - shift, 541.44977 + dy);
        quad(376.69949 - shift, 543.5 + dy, 373.8 - shift, 543.5 + dy);
        line(355.25735 - shift, 543.5 + dy);
        line(322.44675 - shift, 510.68936 + dy);
        quad(322.03052 - shift, 511.33823 + dy, 321.44974 - shift, 511.91901 + dy);
        line(289.86877 - shift, 543.5 + dy);
        line(266.27615 - shift, 543.5 + dy);
        if (!shift) line(258.1088, 450.14655 + dy);
    }
    line(16.633507, 447 + dy);
    return { bleed: 3, bleedPath: polygonsToPath([points]) };
}

// 100242 N-flute, visible 5 mm green path. Its lower corners bridge
// the hook clearances differently from the paperboard offset.
function nFluteBleed() {
    const points = [pt(11, 445.5)];
    const line = (x: number, y: number) => points.push(pt(x - 5, y - 5));
    function quad(cx: number, cy: number, x: number, y: number) {
        const a = points[points.length - 1];
        for (let i = 1; i <= 20; i++) {
            const v = i / 20, u = 1 - v;
            line(u*u*(a.x+5) + 2*u*v*cx + v*v*x, u*u*(a.y+5) + 2*u*v*cy + v*v*y);
        }
    }
    line(16, 14);
    quad(16,8.201011,20.100506,4.100505);
    quad(24.201012,0,30,0);
    line(132.6,0);
    quad(138.39899,0,142.4995,4.100501);
    quad(146.60001,8.201007,146.60001,14);
    line(146.6,104.6);
    for (const shift of [0,120.6]) {
        line(227.77402 + shift,104.6);
        line(262.2 + shift,139.026);
        line(296.62598 + shift,104.6);
    }
    line(502.24619,104.6);
    line(503.33569,139.46466);
    line(507.4,143.52895);
    line(507.4,447.74664);
    for (const shift of [0,241.2]) {
        line(shift ? 203.77592 : 445.19562,511);
        line(401.64636 - shift,511);
        line(384.8 - shift,464.71494);
        line(384.8 - shift,538);
        quad(384.8 - shift,541.72784,382.16394 - shift,544.36389);
        quad(379.52783 - shift,547,375.8 - shift,547);
        line(356.42892 - shift,547);
        line(324.56305 - shift,515.13412);
        line(292.6972 - shift,547);
        line(266.44348 - shift,547);
        if (!shift) line(258.49103,456.10281);
    }
    line(16.800843,450.5);
    return { bleed: 5, bleedPath: polygonsToPath([points]) };
}
