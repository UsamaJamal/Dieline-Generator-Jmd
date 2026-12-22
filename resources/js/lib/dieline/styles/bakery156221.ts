import type { BoxParams } from '../../../types/design';
import { dims } from './parts';
import { polygonsToPath, pt } from '../geometry';

// Live Manufacture scores, mm from top-left cut corner (2026-12-21).
// t, base x/y, wing x, liner score, front score, band score, platform x/y,
// foot y, outer side score x, inner side edge x/chamfer, side offset,
// wing top y, back and front notch ends y, liner window top y.
const stockRows = [
    [.20, 104.9, 350.3, 105.1, 149.5, 551, 577, 105.4, 726.7, 751.2, 54.2, 406.1, 356.6, .2, 299.8, 325.05, 525.55, 23.1],
    [.26, 104.65, 350.09, 105.15, 149.35, 550.68, 576.68, 105.56, 726.27, 750.6, 54.06, 405.57, 356.54, .3, 299.76, 324.905, 525.235, 22.98],
    [.27, 104.65, 350.055, 105.15, 149.325, 550.635, 576.635, 105.57, 726.215, 750.525, 54.07, 405.54, 356.58, .3, 299.745, 324.885, 525.195, 22.96],
    [.32, 104.7, 349.88, 105.2, 149.2, 550.36, 576.36, 105.72, 725.84, 750, 54.22, 405.34, 356.78, .3, 299.72, 324.76, 524.92, 22.86],
    [.33, 104.7, 349.845, 105.2, 149.175, 550.315, 576.315, 105.73, 725.785, 749.925, 54.23, 405.31, 356.82, .3, 299.705, 324.74, 524.88, 22.84],
    [.35, 104.7, 349.3, 105.2, 148.65, 549.75, 575.75, 105.75, 725.2, 749.3, 54.25, 405.25, 356.9, .3, 299.2, 324.225, 524.325, 22.325],
    [.42, 104.75, 349.16, 105.25, 148.58, 549.49, 575.49, 105.92, 724.82, 748.73, 54.42, 404.99, 357.18, .4, 299.25, 324.165, 524.075, 22.29],
    [.46, 104.8, 349.08, 105.3, 148.54, 549.32, 575.32, 106.06, 724.56, 748.34, 54.56, 404.82, 357.34, .5, 299.3, 324.12, 523.9, 22.27],
    [.50, 104.8, 349, 105.3, 148.5, 549.2, 575.2, 106.1, 724.4, 748.1, 54.6, 404.7, 357.5, .5, 299.3, 324.1, 523.8, 22.25],
    [.55, 104.85, 348.9, 105.35, 148.45, 549, 576, 106.9, 724.1, 747.65, 54.75, 406, 356.45, .6, 299.35, 324.05, 523.6, 22.225],
];

export function bakeryProfile(params: BoxParams) {
    if (!params.options?.window || !params.flapSizes?.standard || params.style !== 'hinged-lid-tray') return;
    if (Object.entries(params.flapSizes).some(([key, v]) => key !== 'standard' && v !== undefined)) return;
    const { L, W, D, t } = dims(params);
    if (L !== 200 || W !== 150 || D !== 51) return;
    const row = stockRows.find(([v]) => Math.abs(t - v) < 1e-6);
    if (!row) return;
    const [, x, y, wing, liner, front, band, platform, foot, edge, side, inner,
        chamfer, sideOffset, wingTop, rearEnd, frontEnd, windowStart] = row;
    const inset = wing - x;
    const [rx, ry, fx, fy] = tips[row[0]];
    const tipCenter = 2*x + L - 30 - t;
    return {
        t, rearAngle: Math.atan2(rearEnd - ry, rx - tipCenter), frontAngle: Math.atan2(fy - frontEnd, fx - tipCenter),
        inset, low: front - y - W, sideHeight: x - side, wingTop: y - wingTop,
        notchEnd: wing - 30, notchStart: t === .55 ? 57 : 56,
        rearEnd: y - rearEnd, frontEnd: frontEnd - y - W,
        innerWall: inner - (2*x + L - side), sideOffset, innerChamfer: chamfer - (2*x + L - side),
        liner, windowStart: windowStart - y, lidFront: liner - y,
        band: band - front, legH: edge - foot, platformInset: platform - x, platformDepth: foot - band,
    };
}

// Wing notches. Each tangent point is taken from the live blue outline,
// first at the rear and then at the front. Both arcs have radius t.
const tips: Record<number, number[]> = {
    [.20]: [379.439129,325.16883,379.446686,525.678433],
    [.26]: [378.829668,325.057841,378.839321,525.400312],
    [.27]: [378.811552,325.043683,378.821576,525.366637],
    [.32]: [378.821451,324.948554,378.833425,525.123963],
    [.33]: [378.80334,324.934403,378.815687,525.090297],
    [.35]: [378.767111,324.431092,378.780204,524.547958],
    [.42]: [378.740919,324.412839,378.756752,524.343162],
    [.46]: [378.769185,324.392206,378.786664,524.19454],
    [.50]: [378.696746,324.395612,378.71574,524.119913],
    [.55]: [378.698573,324.364187,378.718614,523.941183],
};

// Green path on the 0.50 mm Manufacture sheet only. The other half is
// reflected about the sheet centre before removing the SVG translation.
export function bakeryWhite350Bleed() {
    const side = [pt(105.8, 0)];
    function line(x: number, y: number) { side.push(pt(x, y)); }
    function quad(cx: number, cy: number, x: number, y: number) {
        const a = side[side.length - 1];
        for (let i = 1; i <= 24; i++) {
            const v = i / 24, u = 1 - v;
            line(u*u*a.x + 2*u*v*cx + v*v*x, u*u*a.y + 2*u*v*cy + v*v*y);
        }
    }
    line(105.8,148.25171);
    line(105.3,151.25171);
    line(105.3,299.10834);
    line(104.46146,299.29999);
    line(50.779457,299.29999);
    line(36,319.46115);
    line(36,317.29999);
    quad(36,309.84412,30.727922,304.57205);
    quad(25.455858,299.29999,18,299.29999);
    quad(10.544171,299.29999,5.272077,304.57208);
    quad(0,309.84415,0,317.29999);
    line(0,341);
    quad(0,345.5563,3.221825,348.77814);
    quad(4.019962,349.57626,4.9,350.1767);
    line(4.9,504.5);
    line(8.767044,504.5);
    quad(6.913693,505.63046,5.272078,507.27206);
    quad(0,512.54413,0,520);
    line(0,543.70001);
    quad(0,548.25641,3.221825,551.47821);
    quad(6.443627,554.70001,11,554.70001);
    line(104.5868,554.70001);
    line(106.1,554.9162);
    line(106.1,576.39801);
    line(82.4,582.74841);
    line(82.4,723.35162);
    line(106.65052,729.84949);
    line(113.14841,754.09998);
    const right = side.map(({x, y}) => pt(415.6-x, y)).reverse();
    return polygonsToPath([[...side, ...right].map(({x, y}) => pt(x-3, y-3))]);
}
