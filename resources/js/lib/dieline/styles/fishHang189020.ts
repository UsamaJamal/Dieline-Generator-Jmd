import type { BoxParams } from '@/types/design';
import { polygonsToPath, pt } from '../geometry';
import corrugated from '../reference/189020-corrugated.json';
import { svgPathToPolylines } from '../svgPath';

// 189020, Manufacture mm, 2026-12-21. Caliper and control points for the
// separate head's 3 mm bleed. The right and left wings share the same axis.
// t, shoulder y, wing flat x, cap start y, first control x/y, end x/y,
// second control x, crown y. Original editor frame includes a 3 mm margin.
const white350 = [.5, 164.4175, 255.82564, 162, 299.75, 156.69809, 296.00095, 152.94904, 292.25192, 149.20001];
const heads: Record<string, number[]> = {
    'art-200g': [.2, 165.02304, 255.82239, 162.59586, 300.04248, 157.175, 296.20667, 153.34447, 292.37085, 149.51395],
    'art-350g': [.32, 164.78079, 255.82372, 162.35585, 299.92258, 156.98463, 296.12189, 153.18919, 292.32123, 149.39378],
    'kraft-190g': [.26, 164.90192, 255.8231, 162.47585, 299.98254, 157.0798, 296.16428, 153.26683, 292.34604, 149.45387],
    'kraft-250g': [.33, 164.7606, 255.82382, 162.34, 299.92001, 156.96767, 296.12115, 153.16881, 292.32236, 149.37],
    'kraft-350g': [.46, 164.49823, 255.8252, 162.08, 299.79001, 156.76151, 296.02924, 153.00073, 292.26849, 149.23997],
    'white-210g': [.27, 164.88174, 255.82323, 162.46001, 299.98001, 157.06281, 296.1636, 153.2464, 292.34723, 149.43001],
    'white-250g': [.35, 164.72025, 255.82407, 162.29587, 299.89261, 156.93704, 296.10071, 153.15038, 292.30884, 149.36374],
    'white-300g': [.42, 164.57895, 255.82475, 162.15414, 299.81958, 156.82646, 296.04861, 153.06287, 292.27768, 149.2993],
    'white-350g': white350,
    // All three custom grades were individually selected at .50 mm.
    'white-custom': white350,
    'kraft-custom': white350,
    'art-custom': white350,
};

export function measuredFish(p: BoxParams) {
    if (!p.fishHangStock || p.unit !== 'mm' || p.construction !== 'folding' || p.length !== 80.6 || p.width !== 20.6 || p.depth !== 180.6
        || p.flapSizes || Object.values(p.options ?? {}).some(Boolean)) return;
    const profile = heads[p.fishHangStock];
    if (profile?.[0] === p.thickness)
        return { paper: profile, bleedMm: 3, reach: 5, shoulder: 1.5, slotDepth: 1.5 * p.thickness };
    // 2026-12-22, 189020. These are the measured lock lengths, shoulder
    // distances from the hinge and diagonal slot depths, in millimetres.
    const t = p.thickness;
    if (p.fishHangStock === 'corrugated-n' && t === 1)
        return { ...corrugated[1], reach: 8, shoulder: 2.5, slotDepth: .5 };
    if (p.fishHangStock === 'corrugated-f' && t === 1.2)
        return { ...corrugated[1.2], reach: 11, shoulder: 3.5, slotDepth: .5 };
    if ((p.fishHangStock === 'corrugated-e' || p.fishHangStock === 'corrugated-custom') && t === 1.5)
        return { ...corrugated[1.5], reach: 11, shoulder: 3.5, slotDepth: 1 };
    if (p.fishHangStock === 'corrugated-custom' && t === .8)
        return { ...corrugated[.8], reach: 8, shoulder: 2.5, slotDepth: .5 };
    if (p.fishHangStock === 'corrugated-custom' && t === 2)
        return { ...corrugated[2], reach: 14, shoulder: 5, slotDepth: 1 };
}

export function measuredFishBleed(profile: NonNullable<ReturnType<typeof measuredFish>>) {
    if (profile.paper) return fishBleed(profile.paper);
    const { bleed, bleedMm } = profile;
    return polygonsToPath(svgPathToPolylines(bleed, { precise: true })
        .map(path => path.pts.map(p => pt(p.x - bleedMm, p.y - bleedMm))));
}

// The 124 body coordinates follow the same offsets on all twelve measured
// settings. The fin, hanging tail and two vertical walls move by 2d. The
// six lock tabs move separately, extending by d from each edge of the strip.
function fishBleed(profile: number[]) {
    const [t, shoulder, wing, cap, x1, y1, x2, y2, x3, crown] = profile;
    const d = .5 - t;
    const line = (x: number, y: number, dy = 2, dx = 0) => ' L' + (x + dx * d) + ',' + (y + dy * d);
    const face = `M105.2811,65.8 L89.77,27.02225 L89.77,4 L36.13,4 L36.13,27.02225 L20.44848,66.22606
        Q11.63446,69.08082,5.99586,91.06435 Q0,114.44078,0,147.36 L0,156.36 L5.4,149.16
        Q8.27813,145.32249,13.075,145.32249 Q17.38813,145.32249,20.15,148.42505 L20.15,168.82774
        L36.13,208.77774 L36.13,215.7318 L23.58475,240.8223 Q21.59006,244.81169,23.93497,248.60583
        Q26.27989,252.39999,30.74017,252.39999 L95.15983,252.39999 Q99.62013,252.39999,101.96504,248.60583
        Q104.30995,244.81169,102.31525,240.82228`.replace(/(\d+\.?\d*),(\d+\.?\d*)/g, (_, x, y) => x + ',' + (+y + 2 * d));
    const bias = 2 / 7;
    const body = face + line(97.55411, 231.3, 3, .5) + line(110.59451, 231.3, 3, -bias) + line(111.88022, 235.8, 4)
        + line(124.40602, 235.8, 4) + line(125.69173, 231.3, 3, bias) + line(202.60825, 231.3, 3, -bias)
        + line(203.89397, 235.8, 4) + line(216.41978, 235.8, 4) + line(217.70551, 231.3, 3, bias)
        + line(235.34377, 231.3, 3) + line(235.34377, 205.2) + line(217.70551, 205.2, 2, bias)
        + line(216.41978, 200.7, 1) + line(205.29454, 200.7, 1, .4) + line(217.57452, 170)
        + line(225.44496, 170) + line(244.05, 165.0148) + line(244.05, 70.78521) + line(225.44496, 65.8)
        + line(217.57454, 65.8) + line(205.29454, 35.1, 3, .4) + line(216.41978, 35.1, 3)
        + line(217.70551, 30.6, 2, bias) + line(235.34377, 30.6) + line(235.34377, 4.5, 1)
        + line(217.70551, 4.5, 1, bias) + line(216.41978, 0, 0) + line(203.89397, 0, 0)
        + line(202.60825, 4.5, 1, -bias) + line(137.33, 4.5, 1) + line(137.33, 27.02225) + line(121.8189, 65.8) + ' Z';
    const left = 274.15 - d, right = 299.75 + d;
    const reflect = (x: number) => 2 * 286.95 - x;
    const head = 'M' + left + ',' + shoulder + line(wing, 167.17375) + line(248.05, 167.17375) + line(248.05, 214.37376)
        + line(left, 214.37376) + line(left, 234.97375) + line(right, 234.97375) + line(right, 214.37376)
        + line(325.85, 214.37376) + line(325.85, 167.17375) + line(reflect(wing), 167.17375) + line(right, shoulder, 0)
        + line(right, cap, 0) + ` Q${x1},${y1} ${x2},${y2} Q${x3},${crown} 286.95,${crown}
            Q${reflect(x3)},${crown} ${reflect(x2)},${y2} Q${reflect(x1)},${y1} ${left},${162 + 2 * d} Z`;
    return polygonsToPath(svgPathToPolylines(body + ' ' + head, { precise: true }).map(path => path.pts.map(p => pt(p.x - 3, p.y - 3))));
}
