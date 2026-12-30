import type { BoxParams, DielineResult } from '@/types/design';
import { bounds, polygonsToPath, pt, round } from '../geometry';
import { svgPathToPolylines } from '../svgPath';

// Pacdora 128020 White 350 g, dimensioned SVG exported at 341.6 × 241.6 × 61.
// Normalized to millimetres relative to the cut origin (96, 177.5296875).
// A pair is a line endpoint. Four values are a quadratic control and endpoint.
// Keep these measured joins specific to this tray and sleeve.
type Join = [number, number] | [number, number, number, number];
const sleeve: Join[] = [
    [4.39675, 124],
    [-2.897778, 151.22354],
    [-3, 151.60504],
    [-3, 770.20001],
    [345.5, 770.20001],
    [345.5, 151.60504],
    [338.10324, 124],
];
const tray: Join[] = [
    [361.5, 170.5],
    [422, 170.5],
    [422, 163.5],
    [422, 158.11526, 425.80765, 154.30762],
    [429.61526, 150.5, 435, 150.5],
    [443.19803, 150.5],
    [455.94131, 102.94132],
    [503.5, 90.198013],
    [503.5, 82.25],
    [503.5, 77.155243, 506.97537, 73.5],
    [401.70001, 73.5],
    [401.70001, 16],
    [401.70001, 13.928944, 403.16449, 12.464466],
    [404.62897, 11, 406.70001, 11],
    [420.89999, 11],
    [422.60571, 11, 423.89996, 11.9934],
    [425.19424, 11, 426.89999, 11],
    [522.45734, 11],
    [522.70001, 10.757341],
    [522.70001, 9],
    [522.70001, 4.029428, 526.21472, 0.514719],
    [529.72943, -3, 534.70001, -3],
    [818.90002, -3],
    [823.87061, -3, 827.38531, 0.514719],
    [830.90002, 4.029428, 830.90002, 9],
    [830.90002, 10.757341],
    [831.1427, 11],
    [926.70001, 11],
    [928.40576, 11, 929.70001, 11.993342],
    [930.99426, 11, 932.70001, 11],
    [946.90002, 11],
    [948.97107, 11, 950.43555, 12.464466],
    [951.90002, 13.928944, 951.90002, 16],
    [951.90002, 73.5],
    [846.62457, 73.5],
    [850.09998, 77.155273, 850.09998, 82.25],
    [850.09998, 90.198021],
    [897.65863, 102.94132],
    [910.40192, 150.5],
    [918.59998, 150.5],
    [923.98468, 150.5, 927.7923, 154.3076],
    [931.59998, 158.11528, 931.59998, 163.5],
    [931.59998, 170.5],
    [992.09998, 170.5],
    [997.07056, 170.5, 1000.5853, 174.01471],
    [1004.1, 177.52942, 1004.1, 182.5],
    [1004.1, 366.10001],
    [1004.1, 371.07059, 1000.5853, 374.5853],
    [997.07056, 378.10004, 992.09998, 378.10001],
    [931.59998, 378.10001],
    [931.59998, 385.10001],
    [931.59998, 390.48471, 927.7923, 394.29239],
    [923.98468, 398.10004, 918.59998, 398.10001],
    [910.40192, 398.10001],
    [897.65863, 445.65869],
    [850.09998, 458.40198],
    [850.09998, 466.35001],
    [850.09998, 471.44473, 846.62457, 475.10001],
    [951.90002, 475.10001],
    [951.90002, 532.59998],
    [951.90002, 534.67102, 950.43555, 536.1355],
    [948.97107, 537.59998, 946.90002, 537.59998],
    [831.1427, 537.59998],
    [830.90002, 537.84265],
    [830.90002, 539.59998],
    [830.90002, 544.57056, 827.38531, 548.08527],
    [823.87061, 551.59998, 818.90002, 551.59998],
    [534.70001, 551.59998],
    [529.72937, 551.59998, 526.21466, 548.08527],
    [522.70001, 544.57062, 522.70001, 539.59998],
    [522.70001, 537.84265],
    [522.45734, 537.59998],
    [406.70001, 537.59998],
    [404.62894, 537.59998, 403.16446, 536.1355],
    [401.70001, 534.67102, 401.70001, 532.59998],
    [401.70001, 475.10001],
    [506.9754, 475.10001],
    [503.5, 471.44473, 503.5, 466.35001],
    [503.5, 458.40198],
    [455.94131, 445.65869],
    [443.19803, 398.10001],
    [435, 398.10001],
    [429.61523, 398.10004, 425.80762, 394.29239],
    [422, 390.48477, 422, 385.10001],
    [422, 378.10001],
    [361.5, 378.10001],
    [356.52945, 378.10004, 353.01471, 374.5853],
    [349.5, 371.07059, 349.5, 366.10001],
    [349.5, 182.5],
    [349.5, 177.52945, 353.01474, 174.01471],
    [356.52945, 170.5, 361.5, 170.5],
];

export function isDrawer350Reference(p: BoxParams | undefined, result: DielineResult) {
    return p?.style === 'drawer' && p.drawer128020 && p.measuredEditorStock === 'white-350g'
        && p.unit === 'mm' && p.construction === 'folding' && !p.options?.window
        && (p.drawer128020SizeMode ?? 'manufacture') === 'manufacture'
        && p.length === 341.6 && p.width === 241.6 && p.depth === 61 && p.thickness === 0.5
        && result.overallSize.width === 1001.1 && result.overallSize.height === 767.2;
}

function bleedContour(joins: Join[]) {
    const points = [pt(joins[0][0], joins[0][1])];
    for (const join of joins.slice(1)) {
        if (join.length === 2) {
            points.push(pt(...join));
            continue;
        }
        const a = points[points.length - 1];
        const [cx, cy, x, y] = join;
        // The longest quadratic has <0.001 mm chord error in 32 steps.
        for (let i = 1; i <= 32; i++) {
            const t = i / 32, u = 1 - t;
            points.push(pt(u*u*a.x + 2*u*t*cx + t*t*x, u*u*a.y + 2*u*t*cy + t*t*y));
        }
    }
    return polygonsToPath([points]);
}

export function withDrawer350Contours(result: DielineResult): DielineResult {
    const bleed = { sleeve: bleedContour(sleeve), drawer: bleedContour(tray) };
    // A part export must keep the same refined cut and bleed as the sheet.
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const cuts = result.cutPath.split(/(?=M)/).map(path => path.trim());
    for (const part of ['sleeve', 'drawer'] as const) {
        const box = bounds(result.panels.filter(p => p.part === part).map(p => p.polygon));
        const onPart = (path: string) => {
            const x = svgPathToPolylines(path)[0].pts[0].x;
            return x >= box.minX && x <= box.maxX;
        };
        const local = (path: string) => path.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g,
            (_, cmd, x, y) => `${cmd}${round(Number(x) - box.minX)} ${round(Number(y) - box.minY)}`);
        partPaths[part] = {
            cutPath: cuts.filter(onPart).map(local).join(' '),
            creasePaths: result.creasePaths.filter(onPart).map(local),
            bleedPath: local(bleed[part]),
        };
    }
    return { ...result, bleedPath: bleed.sleeve + ' ' + bleed.drawer, partPaths };
}
