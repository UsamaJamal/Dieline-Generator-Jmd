import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions, readableDimensionFont } from '@/components/editor/dielineAnnotations';
import type { BoxParams, DielineResult, FlapKey, Pt } from '@/types/design';
import details from '@/fixtures/dielines/gift-sleeve-box-128024-details.json';
import printEdges from '@/fixtures/dielines/print-edges/gift-sleeve-box-128024.json';
import sweep from '@/fixtures/dielines/sweeps/gift-sleeve-box-128024.json';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldedBounds } from '../three/foldShape';
import { buildFoldTree, nodeFoldAngleDeg, type FoldNode } from '../three/foldTree';
import { GIFT_SLEEVE_128024_STEPS } from '../three/assembly';
import { flapFields, resolveFlaps } from './flaps';
import { signedArea } from './geometry';
import { ourPiece, pathLines } from './pacdoraReading';
import { generateGiftSleeve128024 } from './styles/gift-sleeve-128024';
import { giftSleeve128024Flaps } from './styles/giftSleeve128024Flaps';
import { giftSleeve128024, giftSleeve128024Details, giftSleeve128024Limits, giftSleeve128024Sizes } from './styles/giftSleeve128024Profile';

/**
 * Pacdora 128024, the gift sleeve box. Every expected number was read on Pacdora's editor page on 30 December 2026
 * (docs/pacdora-reverse-engineering/gift-sleeve-128024.md); none is taken from our drawing.
 */
const box = (L: number, W: number, H: number, t = 0.5, stock?: string): BoxParams => ({
    style: 'gift-sleeve-128024', length: L, width: W, depth: H, thickness: t, unit: 'mm', construction: 'folding', ...(stock ? { measuredEditorStock: stock } : {}),
}) as unknown as BoxParams;
const CORRUGATED = 'corrugated-custom';
/** One drawing takes about half a second, nearly all of it the print edge and the safe zone: each is made once. */
const made = new Map<string, DielineResult>();
const drawn = (params: BoxParams): DielineResult => {
    const key = JSON.stringify(params), result = made.get(key) ?? generateGiftSleeve128024(params);
    made.set(key, result);
    return result;
};
const total = (lines: Pt[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
/**
 * What Pacdora's page reads for these lines. The browser measures a round as cubic curves, 1.41e-4 of its length too long for a quarter
 * turn (measured in the page at radii of 2 to 400 mm), and our rounds are short straight pieces, a little shorter than the round.
 */
const pageLength = (lines: Pt[][]) => {
    const long = (i: number) => Math.hypot(lines[i][1].x - lines[i][0].x, lines[i][1].y - lines[i][0].y);
    /** The turn between this line and the next, where the two are steps of one round: joined, about as long, and turning a little. */
    const turn = (i: number) => {
        if (i < 0 || i + 1 >= lines.length) return 0;
        const [[a, b], [c, d]] = [lines[i], lines[i + 1]], u = { x: b.x - a.x, y: b.y - a.y }, v = { x: d.x - c.x, y: d.y - c.y };
        if (Math.hypot(c.x - b.x, c.y - b.y) > 1e-6 || Math.abs(long(i) / long(i + 1) - 1) > 0.3) return 0;
        const by = Math.abs(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y));
        // Our rounds are drawn to half a thousandth of a millimetre.
        return by > 1e-4 && (long(i) * by) / 8 < 0.0006 ? by : 0;
    };
    return lines.reduce((sum, _, i) => {
        const by = Math.max(turn(i - 1), turn(i));
        return sum + (by ? long(i) * (1 + (by * by) / 24) * (1 + 1.41e-4) : long(i));
    }, 0);
};
/** `count` points an equal way apart along a closed outline, the first of them `from` of a step in. */
const evenly = (ring: Pt[], count: number, from = 0): Pt[] => {
    const far = [0];
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; far.push(far[i] + Math.hypot(q.x - p.x, q.y - p.y)); });
    let i = 0;
    return Array.from({ length: count }, (_, n) => {
        const at = (far[ring.length] * (n + from)) / count;
        while (far[i + 1] < at) i++;
        const p = ring[i], q = ring[(i + 1) % ring.length], k = (at - far[i]) / (far[i + 1] - far[i] || 1);
        return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
    });
};
const near = (value: number, wanted: number, within: number, what: string) => expect(Math.abs(value - wanted), `${what}: ${value.toFixed(3)} for ${wanted}`).toBeLessThanOrEqual(within);

type Read = { sheet: number[]; cut: number; crease: number; edge: (number | null)[] };
/** Our drawing against one reading: the sheet, the two lengths, and the print edge's box, length and area. */
const asRead = (result: DielineResult, row: Read) => {
    const ours = ourPiece(result);
    near(ours.size[0], row.sheet[0], 0.02, 'width');
    near(ours.size[1], row.sheet[1], 0.02, 'height');
    near(total(ours.crease), row.crease, 0.1, 'creases');
    near(pageLength(ours.cut), row.cut, 0.1, 'cut');
    const rings = result.bleedPath.split('Z').filter((d) => d.trim()).map((d) => pathLines([d + 'Z'], 128)), all = rings.flat(2);
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y), [l, top, r, b, length, area] = row.edge;
    [[Math.min(...xs), l], [Math.min(...ys), top], [Math.max(...xs), r], [Math.max(...ys), b]].forEach(([v, wanted], i) => { if (wanted !== null) near(v!, wanted, 0.03, ['left', 'top', 'right', 'bottom'][i]); });
    near(total(rings.flat()), length!, 0.15, 'length of the print edge');
    // The page's rings were measured at 4000 points an equal way apart, which cuts their corners off: ours are too. Where on the
    // ring the first point stood is not known, and on the largest sheets it changes the area by some square millimetres.
    expect(rings).toHaveLength(2);
    const areas = rings.map((lines) => [0, 0.25, 0.5, 0.75].map((from) => Math.abs(signedArea(evenly(lines.map(([p]) => p), 4000, from)))));
    // The page adds the two rings by the way each runs: their sum or their difference.
    const off = areas[0].flatMap((x) => areas[1].flatMap((y) => [Math.abs(x + y - area!), Math.abs(Math.abs(x - y) - area!)]));
    near(Math.min(...off), 0, 1 + 0.0005 * length!, 'area');
};

/**
 * Pacdora's own corners, as the page's paths give them, from the sheet's top left corner: the tray's edge from the middle
 * of its left end up to the tab, the sleeve, the cuts inside the tray and the two ears of its left end, then the creases
 * ("x1,y1,x2,y2"; one of each mirrored set). `a4:` stands before the end of a round of that radius.
 */
const CORNERS: [size: [number, number, number, number], cut: string, crease: string][] = [
    [[2000, 2000, 2000, 0.5],
        'M1999.5,4034 a10/10.5:2009.5,4023.5 2010.5,4023.5 2010.5,2027 a3:2013.5,2024 4010,2024 4010,2013.5 2781.7,2013.5 a83:2698.7,1930.5 2698.7,331.5 a66:2764.7,265.5 2962.7,265.5 a66:3028.7,331.5 3028.7,1014 a0.5:3029.685,1014.12 3276,15.5 4019,15.5 a0.5:4019.5,15 4019.5,0 0,4034 987.25,4034 987.25,4033 a2:989.25,4031 1010.25,4031 a2:1012.25,4033 1012.25,4034 1999.5,4034 10039,2021 12041.5,2021 12041.5,10028.5 12029.442,10073.5 10051.058,10073.5 10039,10028.5 4010,2013.5 4017.5,2013.5 4019,2014 4018.5,1001 4020.5,1001 4020.5,1028 4018.5,1028 4010,4023.5 3010.25,3023.75 6743,8033.5 6989.315,9032.12 6990.3,9032 6990.3,8349.5 7056.3,8283.5 7254.3,8283.5 7320.3,8349.5 7320.3,9948.5 7237.3,10031.5 2781.7,10031.5 2698.7,9948.5 2698.7,8349.5 2764.7,8283.5 2962.7,8283.5 3028.7,8349.5 3028.7,9032 3029.685,9032.12 3276,8033.5',
        '4009.5,4023.5,6009.5,4023.5 4009.5,6023.5,4009.5,4023.5 2009.5,6023.5,2009.5,4023.5 1999.5,6013,1999.5,4034 4019,2014,6000,2014 4019,2014,4019,1028 4019,1001,4019,15.5 4019.5,15,5999.5,15 10039,4022.5,12041.5,4022.5 12041.5,6024.5,10039,6024.5 12041.5,8026.5,10039,8026.5 12041.5,10028.5,10039,10028.5 4010,4023.5,4010,2024 4010,2024,6009,2024 3010.25,3023.75,2011.379,2024.879 4010,4023.5,2010.5,4023.5'],
    [[2000, 2000, 20.6, 0.5],
        'M1280.2,75.2 a10/10.5:1290.2,64.7 1291.2,64.7 1291.2,47.6 a3:1294.2,44.6 1311.3,44.6 1311.3,34.1 5,34.1 a5:0,29.1 0,19.8 a2:2,17.8 328,17.8 a2:330,19.8 330,24.3 a0.5:330.518,24.8 577.3,15.5 1320.3,15.5 a0.5:1320.8,15 1320.8,0 1260.1,75.2 1265.15,75.2 1265.15,74.2 a2:1267.15,72.2 1273.15,72.2 a2:1275.15,74.2 1275.15,75.2 1280.2,75.2 4641.6,41.6 6644.1,41.6 6644.1,4090.3 6638.446,4111.4 4647.254,4111.4 4641.6,4090.3 1311.3,34.1 1318.8,34.1 1320.3,34.6 1319.8,18.8 1321.8,18.8 1321.8,30.8 1319.8,30.8 1311.3,64.7 1301.25,54.65 5,2113.9 0,2108.9 0,2099.6 2,2097.6 328,2097.6 330,2099.6 330,2104.1 577.3,2095.3',
        '1310.8,64.7,3310.8,64.7 1310.8,2064.7,1310.8,64.7 1290.2,2064.7,1290.2,64.7 1280.2,2054.2,1280.2,75.2 1320.3,34.6,3301.3,34.6 1320.3,34.6,1320.3,30.8 1320.3,18.8,1320.3,15.5 1320.8,15,3300.8,15 4641.6,63.7,6644.1,63.7 6644.1,2065.7,4641.6,2065.7 6644.1,2088.3,4641.6,2088.3 6644.1,4090.3,4641.6,4090.3 1311.3,64.7,1311.3,44.6 1311.3,44.6,3310.3,44.6 1301.25,54.65,1292.079,45.479 1311.3,64.7,1291.2,64.7'],
    [[60.6, 40.6, 20.6, 0.5],
        'M20.1,75.2 a10/10.5:30.1,64.7 31.1,64.7 31.1,47.6 a3:34.1,44.6 51.2,44.6 51.2,34.1 43.6,34.1 a2:41.6,32.1 41.6,19.8 a2:43.6,17.8 47.6,17.8 a2:49.6,19.8 49.6,23.3 a1.5:52.573,23.583 52.6,15.5 60.2,15.5 a0.5:60.7,15 60.7,0 0,75.2 5.05,75.2 5.05,74.2 a2:7.05,72.2 13.05,72.2 a2:15.05,74.2 15.05,75.2 20.1,75.2 182,41.6 245.1,41.6 245.1,171.5 241.617,184.5 185.483,184.5 182,171.5 51.2,34.1 58.7,34.1 60.2,34.6 59.7,18.8 61.7,18.8 61.7,30.8 59.7,30.8 51.2,64.7 41.15,54.65 43.6,154.5 41.6,152.5 41.6,140.2 43.6,138.2 47.6,138.2 49.6,140.2 49.6,143.7 52.573,143.983 52.6,135.9',
        '50.7,64.7,111.3,64.7 50.7,105.3,50.7,64.7 30.1,105.3,30.1,64.7 20.1,94.8,20.1,75.2 60.2,34.6,101.8,34.6 60.2,34.6,60.2,30.8 60.2,18.8,60.2,15.5 60.7,15,101.3,15 182,63.7,245.1,63.7 245.1,106.3,182,106.3 245.1,128.9,182,128.9 245.1,171.5,182,171.5 51.2,64.7,51.2,44.6 51.2,44.6,110.8,44.6 41.15,54.65,31.979,45.479 51.2,64.7,31.1,64.7'],
    [[100, 42.6, 22.6, 0.5],
        'M22.1,79.2 a10/10.5:32.1,68.7 33.1,68.7 33.1,49.6 a3:36.1,46.6 55.2,46.6 55.2,36.1 46.6,36.1 a2:44.6,34.1 44.6,19.8 a2:46.6,17.8 50.6,17.8 a2:52.6,19.8 52.6,24.3 a1.5:55.579,24.552 55.6,15.5 64.2,15.5 a0.5:64.7,15 64.7,0 0,79.2 5.55,79.2 5.55,78.2 a2:7.55,76.2 14.55,76.2 a2:16.55,78.2 16.55,79.2 22.1,79.2 229.4,43.6 331.9,43.6 331.9,181.5 328.417,194.5 232.883,194.5 229.4,181.5 55.2,36.1 62.7,36.1 64.2,36.6 63.7,19.3 65.7,19.3 65.7,32.3 63.7,32.3 55.2,68.7 44.15,57.65 46.6,164.5 44.6,162.5 44.6,148.2 46.6,146.2 50.6,146.2 52.6,148.2 52.6,152.7 55.579,152.952 55.6,143.9',
        '54.7,68.7,154.7,68.7 54.7,111.3,54.7,68.7 32.1,111.3,32.1,68.7 22.1,100.8,22.1,79.2 64.2,36.6,145.2,36.6 64.2,36.6,64.2,32.3 64.2,19.3,64.2,15.5 64.7,15,144.7,15 229.4,67.7,331.9,67.7 331.9,112.3,229.4,112.3 331.9,136.9,229.4,136.9 331.9,181.5,229.4,181.5 55.2,68.7,55.2,46.6 55.2,46.6,154.2,46.6 44.15,57.65,33.979,47.479 55.2,68.7,33.1,68.7'],
    [[200.6, 150, 120, 0.5],
        'M119.5,274 a10/10.5:129.5,263.5 130.5,263.5 130.5,147 a3:133.5,144 250,144 250,133.5 177.7,133.5 a6:171.7,127.5 171.7,34.5 a4:175.7,30.5 189.7,30.5 a4:193.7,34.5 193.7,74 a0.5:194.683,74.13 210,15.5 259,15.5 a0.5:259.5,15 259.5,0 0,274 47.25,274 47.25,273 a2:49.25,271 70.25,271 a2:72.25,273 72.25,274 119.5,274 719.6,141 922.7,141 922.7,688.5 917.609,707.5 724.691,707.5 719.6,688.5 250,133.5 257.5,133.5 259,134 258.5,61 260.5,61 260.5,88 258.5,88 250,263.5 190.25,203.75 177.7,661.5 171.7,655.5 171.7,562.5 175.7,558.5 189.7,558.5 193.7,562.5 193.7,602 194.683,602.13 210,543.5',
        '249.5,263.5,450.1,263.5 249.5,413.5,249.5,263.5 129.5,413.5,129.5,263.5 119.5,403,119.5,274 259,134,440.6,134 259,134,259,88 259,61,259,15.5 259.5,15,440.1,15 719.6,262.5,922.7,262.5 922.7,414.5,719.6,414.5 922.7,536.5,719.6,536.5 922.7,688.5,719.6,688.5 250,263.5,250,144 250,144,449.6,144 190.25,203.75,131.379,144.879 250,263.5,130.5,263.5'],
    [[200.6, 110.6, 50.6, 2],
        'M48.6,147.2 a15/17:63.6,130.2 114.7,130.2 a1.5:116.2,128.7 a1.5:114.7,127.2 113.2,127.2 72.2,127.2 72.2,81.6 116.2,81.6 116.2,64.6 75.9,64.6 a4:71.9,60.6 71.9,31.3 a3:74.9,28.3 82.9,28.3 a3:85.9,31.3 85.9,41.3 a2:89.789,41.957 96.2,22 127.2,22 a2:129.2,20 129.2,0 0,147.2 15.3,147.2 15.3,146.2 a2:17.3,144.2 31.3,144.2 a2:33.3,146.2 33.3,147.2 48.6,147.2 449,77.85 654.1,77.85 654.1,408.25 649.813,424.25 453.287,424.25 449,408.25 116.2,64.6 121.2,64.6 127.2,66.6 125.2,33.3 130.2,33.3 130.2,53.3 125.2,53.3 75.9,349 71.9,345 71.9,315.7 74.9,312.7 82.9,312.7 85.9,315.7 85.9,325.7 89.789,326.357 96.2,306.4',
        '114.2,130.2,314.8,130.2 114.2,240.8,114.2,130.2 63.6,240.8,63.6,130.2 48.6,223.8,48.6,147.2 127.2,66.6,301.8,66.6 127.2,66.6,127.2,53.3 127.2,33.3,127.2,22 129.2,20,299.8,20 449,128.95,654.1,128.95 654.1,242.05,449,242.05 654.1,295.15,449,295.15 654.1,408.25,449,408.25 116.2,128.7,116.2,81.6 116.2,81.6,312.8,81.6'],
    [[200.6, 110.6, 50.6, 1.1],
        'M49.5,149 a15/16.1:64.5,132.9 115.1,132.9 a1.1:116.2,131.8 a1.1:115.315,130.721 113.7,130.4 72.2,130.4 72.2,83.4 116.2,83.4 116.2,67.3 78.2,67.3 a4:74.2,63.3 74.2,30.2 a3:77.2,27.2 85.2,27.2 a3:88.2,30.2 88.2,43.1 a1.1:90.341,43.455 98,21 129,21 a1:130,20 130,0 0,149 15.75,149 15.75,148 a2:17.75,146 31.75,146 a2:33.75,148 33.75,149 49.5,149 450.8,79.65 655,79.65 655,410.95 650.713,426.95 455.087,426.95 450.8,410.95 116.2,67.3 125.5,67.3 129,68.4 127.9,34.2 132,34.2 132,54.2 127.9,54.2 78.2,355.4 74.2,351.4 74.2,318.2 77.2,315.2 85.2,315.2 88.2,318.2 88.2,331.1 90.341,331.457 98,309.1',
        '115.1,132.9,315.7,132.9 115.1,243.5,115.1,132.9 64.5,243.5,64.5,132.9 49.5,227.4,49.5,149 129,68.4,301.8,68.4 129,68.4,129,54.2 129,34.2,129,21 130,20,300.8,20 450.8,131.65,655,131.65 655,244.75,450.8,244.75 655,297.85,450.8,297.85 655,410.95,450.8,410.95 116.2,131.8,116.2,83.4 116.2,83.4,314.6,83.4'],
    [[200.6, 110.6, 50.6, 1.01],
        'M49.59,149.18 a15/16.01:64.59,133.17 115.19,133.17 a1.01:116.2,132.16 a1.01:115.474,131.191 113.7,130.67 72.2,130.67 72.2,83.58 116.2,83.58 116.2,67.57 78.38,67.57 a4:74.38,63.57 74.38,30.29 a3:77.38,27.29 85.38,27.29 a3:88.38,30.29 88.38,43.28 a1.01:90.344,43.611 98.18,21 129.18,21 a1:130.18,20 130.18,0 0,149.18 15.795,149.18 15.795,148.18 a2:17.795,146.18 31.795,146.18 a2:33.795,148.18 33.795,149.18 49.59,149.18 450.98,79.83 655.09,79.83 655.09,411.22 650.803,427.22 455.267,427.22 450.98,411.22 116.2,67.57 126.18,67.57 129.18,68.58 128.17,34.29 132.18,34.29 132.18,54.29 128.17,54.29 78.38,355.94 74.38,351.94 74.38,318.65 77.38,315.65 85.38,315.65 88.38,318.65 88.38,331.64 90.344,331.971 98.18,309.37',
        '115.19,133.17,315.79,133.17 115.19,243.77,115.19,133.17 64.59,243.77,64.59,133.17 49.59,227.76,49.59,149.18 129.18,68.58,301.8,68.58 129.18,68.58,129.18,54.29 129.18,34.29,129.18,21 130.18,20,300.8,20 450.98,131.92,655.09,131.92 655.09,245.02,450.98,245.02 655.09,298.12,450.98,298.12 655.09,411.22,450.98,411.22 116.2,132.16,116.2,83.58 116.2,83.58,314.78,83.58'],
    [[200.6, 110.6, 50.6, 0.8],
        'M49.8,134.6 a10/10.8:59.8,123.8 61.4,123.8 61.4,77 a3:64.4,74 111.2,74 111.2,63.2 62.8,63.2 a4:58.8,59.2 58.8,24.5 a3:61.8,21.5 70.8,21.5 a3:73.8,24.5 73.8,38.7 a0.8:75.32,39.049 85.6,16 119.6,16 a1:120.6,15 120.6,0 0,134.6 15.9,134.6 15.9,133.6 a2:17.9,131.6 31.9,131.6 a2:33.9,133.6 33.9,134.6 49.8,134.6 441.4,71 644.8,71 644.8,400.6 640.513,416.6 445.687,416.6 441.4,400.6 111.2,63.2 117.1,63.2 119.6,64 118.8,29.5 121.1,29.5 121.1,49.5 118.8,49.5 111.2,123.8 86.3,98.9 62.8,342.2 58.8,338.2 58.8,303.7 61.8,300.7 70.8,300.7 73.8,303.7 73.8,317.9 75.321,318.246 85.6,295',
        '110.4,123.8,311,123.8 110.4,234.4,110.4,123.8 59.8,234.4,59.8,123.8 49.8,223.6,49.8,134.6 119.6,64,301.8,64 119.6,64,119.6,49.5 119.6,29.5,119.6,16 120.6,15,300.8,15 441.4,122.8,644.8,122.8 644.8,235.4,441.4,235.4 644.8,288,441.4,288 644.8,400.6,441.4,400.6 111.2,123.8,111.2,74 111.2,74,310.2,74 86.3,98.9,62.279,74.879 111.2,123.8,61.4,123.8'],
];

describe('Pacdora 128024, gift sleeve box', () => {
    it.each(CORNERS)('has every corner and crease Pacdora draws at %s mm', ([L, W, H, t], cut, crease) => {
        const result = drawn(box(L, W, H, t, t >= 0.8 ? CORRUGATED : undefined));
        const ours = pathLines([result.cutPath]).flat(), scores = pathLines(result.creasePaths);
        const corners = cut.replace(/M|a[\d./]+:/g, '').split(/\s+/).map((text) => text.split(',').map(Number));
        for (const [x, y] of corners) near(Math.min(...ours.map((p) => Math.hypot(p.x - x, p.y - y))), 0, 0.006, `corner ${x}, ${y}`);
        // Every crease once: the read list leaves out what mirrors another, ours has them all.
        for (const text of crease.split(' ')) {
            const [a, b, c, d] = text.split(',').map(Number);
            const off = scores.map(([p, q]) => Math.min(Math.hypot(p.x - a, p.y - b) + Math.hypot(q.x - c, q.y - d), Math.hypot(q.x - a, q.y - b) + Math.hypot(p.x - c, p.y - d)));
            expect(off.filter((v) => v < 0.02), `crease ${text}`).toHaveLength(1);
        }
    });

    const rows = sweep.sets.flatMap((set) => set.rows.map((row) => ({ stock: (set as { stock?: string }).stock, row })));
    it('was read at 172 sizes and boards', () => expect(rows).toHaveLength(172));
    it.each(rows.map(({ stock, row }) => [row.input.join(' x '), stock, row] as const))('is the size and has the lines Pacdora draws at %s', (_size, stock, row) => {
        const [L, W, H, t] = row.input, ours = ourPiece(drawn(box(L, W, H, t, stock)));
        const [w, h, cut, crease] = row.pieces[0];
        near(ours.size[0], w, 0.02, 'width');
        near(ours.size[1], h, 0.02, 'height');
        near(total(ours.crease), crease, 0.1, 'creases');
        near(pageLength(ours.cut), cut, 0.1, 'cut');
    });

    const edges = printEdges.sets.flatMap((set) => set.rows.map((row) => ({ stock: (set as { stock?: string }).stock, row })));
    it.each(edges.map(({ stock, row }) => [row.input.join(' x '), stock, row] as const))('prints as far out as Pacdora at %s', (_size, stock, row) => {
        const [L, W, H, t] = row.input, result = drawn(box(L, W, H, t, stock)), lines = pathLines([result.bleedPath], 128);
        const xs = lines.flat().map((p) => p.x), ys = lines.flat().map((p) => p.y), [l, top, r, b, length, area] = row.bleed[0];
        [[Math.min(...xs), l], [Math.min(...ys), top], [Math.max(...xs), r], [Math.max(...ys), b]].forEach(([v, wanted], i) => near(v, wanted, 0.03, ['left', 'top', 'right', 'bottom'][i]));
        near(total(lines), length, 0.15, 'length');
        near(Math.abs(lines.reduce((sum, [p, q]) => sum + (p.x * q.y - p.y * q.x) / 2, 0)), area, 1 + 0.0005 * length, 'area');
        // The page writes the box's three sizes, then the tray's height, the sleeve's height and the tray's and the sleeve's
        // width; a number that comes twice was written down once.
        const [trayW, trayH, sleeveW, sleeveH] = buildOverallDimensionSpecs(result).map((spec) => spec.labelMm ?? spec.valueMm);
        const labels = [L, H, W, trayH, sleeveH, trayW, sleeveW].filter((v, i, all) => all.findIndex((other) => Math.abs(other - v) < 0.005) === i);
        expect(row.labels).toHaveLength(labels.length);
        labels.forEach((v, i) => near(v, row.labels[i], 0.051, `label ${i}`));
    });

    // The Info tab's inner and outer size.
    it.each([
        [200.6, 200.6, 200.6, 2, [168.6, 168.6, 198.6], [207.1, 205.1, 205.1]],
        [200.6, 150, 80, 2, [168.6, 118, 78], [207.1, 154.5, 84.5]],
        [200.6, 150, 80, 1.1, [169.6, 119, 79], [205.4, 153.7, 83.7]],
        [200.6, 150, 80, 0.8, [179.6, 129, 79], [204, 152.6, 82.6]],
        [200.6, 150, 80, 0.2, [180.4, 129.8, 79.8], [203, 152.2, 82.2]],
    ] as [number, number, number, number, number[], number[]][])('gives the Info sizes of %s x %s x %s mm in %s mm board', (L, W, H, t, inner, outer) => {
        const sizes = giftSleeve128024Sizes(box(L, W, H, t, t > 0.8 ? 'corrugated-e' : undefined));
        ([[sizes.inner, inner], [sizes.outer, outer]] as const).forEach(([ours, read]) => [ours.length, ours.width, ours.depth].forEach((v, i) => near(v, read[i], 0.0101, `side ${i}`)));
    });
    it('gives the Info sizes of the default box', () => {
        const { length: L, width: W, depth: H, thickness: t } = giftSleeve128024, sizes = giftSleeve128024Sizes(box(L, W, H, t));
        expect(sizes.inner).toEqual({ length: 180, width: 90, depth: 50 });
        expect(sizes.knife).toEqual({ length: 200.6, width: 110.6, depth: 50.6 });
        expect(sizes.outer).toEqual({ length: 203.5, width: 113, depth: 53 });
    });

    /** Pacdora's Details panel, in its own order (over 0.8 mm it starts with the corner flap). */
    const detailed = rows.flatMap(({ stock, row }) => { const read = (row as { details?: string }).details; return read ? [[`${row.input.join(' x ')} on ${stock}`, stock, row.input, read] as const] : []; });
    it.each(detailed)('has the Details of %s', (_size, stock, [L, W, H, t], read) => {
        const all: FlapKey[] = ['wing', 'hookRadius', 'hookHeight', 'hookTopRadius', 'hookLength', 'slotRadius', 'outerLength', 'outerWidth', 'outerHeight', 'tabStep', 'glue', 'glueAngle', 'lock', 'lockNotch', 'lockRadius', 'slotDepth', 'tab', 'shoulder', 'foldOffset', 'bleed'];
        const numbers = read.split(' ').map(Number), values = giftSleeve128024Details(box(L, W, H, t, stock)).values as Partial<Record<FlapKey, number>>;
        // The first rows were read with the locking tabs' own three numbers folded away.
        const first = numbers.length < 20, keys = [...(t > 0.8 ? (['dust'] as FlapKey[]) : []), ...all.filter((key) => !first || !['lockNotch', 'lockRadius', 'slotDepth'].includes(key))];
        expect(numbers).toHaveLength(keys.length);
        // Pacdora keeps a flute's 5 mm bleed when a paper is picked after it: those rows' bleed is the last stock's, not the paper's.
        const kept = !stock?.startsWith('corrugated-') && numbers[numbers.length - 1] === 5;
        keys.forEach((key, i) => { if (!(kept && key === 'bleed')) near(values[key]!, numbers[i], 0.0101, key); });
    });

    it('writes the height on the short wall, as Pacdora does', () => {
        // The tray is labelled as 128022's is: its long walls are a board lower than the box is high.
        const p = box(200.6, 110.6, 50.6), labels = pickBasicDimensions(drawn(p), 'outside', { ...p, style: 'gift-sleeve' });
        expect(labels.map((spec) => Math.round(spec.valueMm * 100) / 100).sort((a, b) => a - b)).toEqual([50.6, 110.6, 200.6]);
    });

    // Our own choice of place: where Pacdora writes it on a low box was not read.
    it.each([[600, 400, 20.6, .5], [2000, 2000, 20.6, .5], [2000, 40.6, 20.6, .5], [400, 300, 50.6, .5], [2000, 2000, 22, 1.5], [600, 600, 22, .5], [600, 600, 22, 1.5], [400, 300, 50.6, 1.5], [2000, 300, 60, .5], [2000, 300, 60, 1.5]])('writes the height of a low box, %s x %s x %s mm in %s mm board, on the floor beside its arrow', (L, W, H, t) => {
        const q = box(L, W, H, t), result = drawn(q);
        for (const side of ['outside', 'inside'] as const) {
            const specs = pickBasicDimensions(result, side, q), floor = result.panels.find((panel) => panel.id === 'base')!.polygon;
            const xs = floor.map((v) => (side === 'inside' ? result.overallSize.width - v.x : v.x)), ys = floor.map((v) => v.y), readable = readableDimensionFont(result.overallSize);
            const boxes = specs.map((v) => {
                const size = v.labelAt ? v.fontSizeMm! : Math.max(v.fontSizeMm!, readable), at = v.labelAt ?? { x: (v.x1 + v.x2) / 2, y: (v.y1 + v.y2) / 2 }, wide = 6 * 0.3 * size;
                return { l: at.x - wide, r: at.x + wide, t: at.y - size * .6, b: at.y + size * .6 };
            });
            expect(specs[2].labelAt).toBeDefined();
            expect(boxes[2].l).toBeGreaterThan(Math.min(...xs));
            expect(boxes[2].r).toBeLessThan(Math.max(...xs));
            expect(boxes[2].t).toBeGreaterThan(Math.min(...ys));
            for (const other of boxes.slice(0, 2)) expect(boxes[2].r < other.l || boxes[2].l > other.r || boxes[2].b < other.t || boxes[2].t > other.b, JSON.stringify(boxes)).toBe(true);
        }
        expect(pickBasicDimensions(drawn(box(200.6, 110.6, 50.6)), 'outside', box(200.6, 110.6, 50.6))[2].labelAt).toBeUndefined();
    });

    it('says when a size breaks one of Pacdora\'s ties', () => {
        expect(giftSleeve128024Limits(box(200.6, 110.6, 50.6))).toEqual([]);
        expect(giftSleeve128024Limits(box(100, 110.6, 50.6))).toHaveLength(1);
        expect(giftSleeve128024Limits(box(200, 100, 110))).toHaveLength(1);
    });

    /* From here on the drawing is held against itself: how it folds, and what the customer may change. */
    const SHAPES: [number, number, number, number][] = [[200.6, 110.6, 50.6, 0.5], [200.6, 110.6, 50.6, 1.5], [60.6, 40.6, 20.6, 0.5], [200.6, 150, 120, 0.5], [400, 200, 50.6, 0.5], [100, 75, 75, 0.5], [400, 200, 60, 2],
        [62, 42, 22, 1.5], [600, 600, 22, 0.5], [600, 600, 22, 1.5], [400, 300, 50.6, 0.5], [400, 300, 50.6, 1.5], [2000, 300, 60, 0.5], [2000, 300, 60, 1.5], [61, 41, 21, 1], [200, 200, 150, 1.5]];
    it.each(SHAPES)('has one face for every piece of board at %s x %s x %s mm in %s mm board', (L, W, H, t) => {
        const result = drawn(box(L, W, H, t)), outlines = result.cutPath.split('Z').slice(0, 2).map((d) => pathLines([d + 'Z']));
        const area = outlines.reduce((sum, lines) => sum + Math.abs(lines.reduce((s, [a, b]) => s + (a.x * b.y - a.y * b.x) / 2, 0)), 0);
        near(result.panels.reduce((sum, panel) => sum + Math.abs(signedArea(panel.polygon)), 0), area, area * 0.0005, 'area of the faces');
        for (const panel of result.panels) if (panel.parentId) expect(result.panels.some((p) => p.id === panel.parentId), panel.id).toBe(true);
    });
    it.each(SHAPES)('folds each piece without one face going through another at %s x %s x %s mm in %s mm board', (L, W, H, t) => {
        const { panels } = drawn(box(L, W, H, t));
        for (const part of ['drawer', 'sleeve']) expect(summariseClashes(foldClashes(panels.filter((p) => p.part === part), 0.02)), part).toEqual([]);
    });
    it('folds thick board in the order of Pacdora\'s 3D: long walls, ears and corner flaps, short walls, their inner walls', () => {
        for (const [L, W, H, t] of [[200.6, 110.6, 50.6, 1.5], [200, 200, 200, 1.5], [61, 41, 21, 1]]) {
            const stage = Object.fromEntries(drawn(box(L, W, H, t)).panels.map((panel) => [panel.id, panel.foldStage!]));
            for (const part of ['wall', 'rim', 'inner']) expect(stage[`${part}-back`], part).toEqual(stage[`${part}-front`]);
            for (const id of ['ear-front-left', 'gusset-front-left', 'ear-back-left', 'gusset-back-left']) {
                expect(stage[id][0], id).toBeGreaterThanOrEqual(stage['inner-back'][1]);
                expect(stage[id][1], id).toBeLessThanOrEqual(stage['wall-left'][0]);
            }
            expect(stage['wall-left']).toEqual(stage['wall-right']);
            expect(stage['inner-left'][0]).toBeGreaterThanOrEqual(stage['wall-left'][1]);
        }
    });
    // Read off Pacdora's 3D at 200.6 x 110.6 x 50.6 on 350 g white, 200 g art and 350 g kraft (the same on all three), 31 December 2026, by eye:
    // how far the walls, the ears and the short walls' inner walls have turned from the flat sheet at each place of the slider.
    it.each<[number, { wall?: number; ear?: number; long?: number; short?: number }]>([
        [0.057, { wall: 50, ear: 0 }], [0.129, { wall: 90, ear: 35 }], [0.2, { ear: 70, short: 0 }], [0.27, { ear: 90 }], [0.386, { long: 270, short: 0 }],
        [0.44, { short: 30 }], [0.5, { short: 90 }], [0.586, { short: 180 }], [0.657, { short: 210 }], [0.714, { short: 252 }], [0.786, { short: 270 }],
    ])('has its tray on paper as far on as Pacdora\'s 3D at %s of the slider', (slider, read) => {
        const nodes = new Map<string, FoldNode>(), walk = (node: FoldNode) => { nodes.set(node.panel.id, node); node.children.forEach(walk); };
        buildFoldTree(drawn(box(200.6, 110.6, 50.6)).panels.filter((panel) => panel.part === 'drawer')).forEach(walk);
        const fold = Math.min(1, slider / GIFT_SLEEVE_128024_STEPS.trayEnd), turned = (...ids: string[]) => ids.reduce((sum, id) => sum + nodeFoldAngleDeg(nodes.get(id)!, fold), 0);
        const ours = { wall: turned('wall-left'), ear: turned('ear-front-left'), long: turned('wall-front', 'rim-front', 'inner-front'), short: turned('wall-left', 'rim-left', 'inner-left') };
        for (const [piece, degrees] of Object.entries(read)) near(Math.abs(ours[piece as keyof typeof ours]), degrees, 12, `${piece} at ${slider}`);
        near(turned('ear-front-left'), turned('ear-back-right'), 1e-9, 'the ears together');
    });
    it.each(SHAPES)('has a sleeve the folded tray fits in at %s x %s x %s mm in %s mm board', (L, W, H, t) => {
        const { panels } = drawn(box(L, W, H, t));
        const [tray, sleeve] = ['drawer', 'sleeve'].map((part) => foldedBounds(panels.filter((p) => p.part === part), 1)).map((b) => [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]);
        tray.forEach((v, i) => expect(v, `side ${i}: ${tray} in ${sleeve}`).toBeLessThan(sleeve[i] + 0.01));
    });

    it('lets every size of the Details panel go to its limits without breaking the drawing', () => {
        for (const [L, W, H, t] of SHAPES) {
            const p = box(L, W, H, t), limits = new Map<FlapKey, [number, number, number]>();
            const shown = giftSleeve128024Flaps.groups(p).flatMap((g) => [g.size, ...g.more.map((f) => f.key)]);
            giftSleeve128024Flaps.solve(p, (key, own, min, max) => {
                expect(own, `${key} at ${L} x ${W} x ${H}: ${min} to ${max}`).toBeGreaterThanOrEqual(min - 1e-9);
                expect(own, `${key} at ${L} x ${W} x ${H}: ${min} to ${max}`).toBeLessThanOrEqual(max + 1e-9);
                limits.set(key, [own, min, max]);
                return own;
            });
            expect([...limits.keys()].sort()).toEqual([...shown].sort());
            // With nothing changed, the panel has the drawing's own numbers.
            const values = giftSleeve128024Details(p).values as Partial<Record<FlapKey, number>>;
            for (const [key, [own]] of limits) near(own, values[key]!, 1e-9, key);
        }
    });

    /* What Pacdora draws once a number is typed in its Details panel. */
    const edited = details.rows as { input: number[]; flaps: Partial<Record<FlapKey, number>>; sheet: number[]; cut: number; crease: number; edge: (number | null)[] }[];
    const sized = ({ input: [L, W, H, t] }: { input: number[] }) => box(L, W, H, t, t > 0.8 ? 'corrugated-e' : undefined);
    it('was read after 129 changes', () => expect(edited).toHaveLength(129));
    it.each(edited.map((row, i) => [i, row.input.join(' x '), JSON.stringify(row.flaps), row] as const))('draws what Pacdora draws with typed Details, %i: %s, %s', (_i, _size, _flaps, row) => {
        const params = { ...sized(row), flapSizes: row.flaps } as BoxParams, fields = flapFields(params);
        // Every number the page printed can be typed here too, and stays as it is.
        for (const [key, value] of Object.entries(row.flaps)) near(fields[key as FlapKey].value, value, 1e-6, key);
        asRead(drawn(params), row);
    });

    // The least and the most of a field, by what the page made of 0, 99 and 999.
    it.each((details.limits as (Omit<(typeof edited)[number], 'edge'> & { edge: number[]; stock: string; printed: Partial<Record<FlapKey, number>> })[]).map((row) => [row.input.join(' x '), JSON.stringify(row.flaps), row] as const))('goes as far as Pacdora at %s with %s typed', (_size, _flaps, row) => {
        const [L, W, H, t] = row.input, params = { ...box(L, W, H, t, row.stock), flapSizes: row.flaps } as BoxParams, sizes = resolveFlaps(params);
        for (const [key, value] of Object.entries(row.printed)) near(sizes[key as FlapKey], value, 0.0051, key);
        // The Details tab shows GT to the hundredth, as the page prints it.
        if (row.printed.glueAngle !== undefined) expect(flapFields(params).glueAngle.value).toBe(row.printed.glueAngle);
        asRead(drawn(params), row);
    });

    const plain = details.sizes as (Read & { input: number[]; stock?: string; labels?: number[] })[];
    it.each(plain.map((row) => [row.input.join(' x '), row.stock, row] as const))('draws what Pacdora draws at %s on %s', (_size, _stock, row) => {
        const [L, W, H, t] = row.input, result = drawn(box(L, W, H, t, row.stock));
        asRead(result, row);
        if (!row.labels) return;
        const [trayW, trayH, sleeveW, sleeveH] = buildOverallDimensionSpecs(result).map((spec) => spec.labelMm ?? spec.valueMm);
        [L, H, W, trayH, sleeveH, trayW, sleeveW].forEach((v, i) => near(v, row.labels![i], 0.0101, `label ${i}`));
    });
    // Read on E-flute with the thickness typed, 31 December 2026: the ears of a narrow box keep 3 mm or two boards between them.
    it.each([
        [50, 1.5, 2579.66, 2777.2, 2213.97], [50, 1.6, 2580.05, 2776.4, 2214.13], [50, 1.8, 2579.69, 2770.8, 2214.34], [50, 2, 2579, 2769.2, 2214.33], [56, 1.6, 2645.54, 2794.4, 2259.11],
        [56, 2, 2646.42, 2787.2, 2259.62], [44, 2, 2511.59, 2751.2, 2169.05], [59, 2, 2688.12, 2796.2, 2282.28], [70, 2, 2824.83, 2859.2, 2389.63],
    ])('draws the narrow box 200.6 x %s x 40 on %s mm board as Pacdora does', (W, t, cut, crease, edge) => {
        const result = drawn(box(200.6, W, 40, t, 'corrugated-e')), ours = ourPiece(result);
        near(pageLength(ours.cut), cut, 0.15, 'cut'); near(pageLength(ours.crease), crease, 0.1, 'crease'); near(pageLength(pathLines([result.bleedPath!])), edge, 0.15, 'print edge');
    });
    it('cuts the ears\' slots 13 mm deep on Outer 200 x 42.34 x 40.3 on 300 g white, an exact half, as the page does', () => {
        // As Outer the page takes 2.76 off the length and 2.34 off the width and height on this board.
        const ours = ourPiece(drawn(box(197.24, 40, 37.96, 0.42, 'white-300g')));
        near(ours.size[0], 587.9, 0.011, 'sheet width'); near(ours.size[1], 239.32, 0.011, 'sheet height'); near(pageLength(ours.cut), 2362.33, 0.15, 'cut'); near(pageLength(ours.crease), 2962.57, 0.1, 'crease');
    });
    // The ears' slots at and beside the exact halves of their rule, read 31 December 2026 in Manufacture dimensions at 200 x 150: [height, slot, sheet, cut, crease, print edge].
    // The page kept the 5 mm bleed of flute on the papers picked after it.
    it.each([
        ['corrugated-f', 1.2, [
            [65.6, 23, 713.7, 550.45, 4529.19, 3552.4, 3816], [73.6, 25, 745.7, 574.45, 4703.96, 3616.4, 3974.23], [65.5, 22, 713.3, 550.15, 4519.21, 3551.6, 3807.15], [65.59, 22, 713.66, 550.42, 4520.99, 3552.32, 3808.78],
            [65.61, 23, 713.74, 550.48, 4529.39, 3552.48, 3816.18], [65.7, 23, 714.1, 550.75, 4531.17, 3553.2, 3817.78], [57.6, 20, 681.7, 526.45, 4346.74, 3488.4, 3653.87], [89.6, 31, 809.7, 622.45, 5098.16, 3716.4, 4306.08],
        ]],
        ['white-250g', 0.35, [
            [32.3, 12, 577.45, 441.85, 3394.78, 3580.8, 3156.85], [88.3, 32, 794.85, 609.85, 4850.42, 4375.19, 4302.02], [48.3, 17, 634.85, 489.85, 3797.34, 3810.05, 3478], [72.3, 26, 730.85, 561.85, 4411.44, 4165.93, 3971.44],
            [104.3, 38, 858.85, 660.85, 5266.67, 4612.44, 4632.49], [89.6, 33, 800.05, 613.75, 4887.95, 4394.47, 4332.98],
        ]],
        ['white-300g', 0.42, [
            [37.96, 13, 593.42, 458.62, 3537.1, 3655.69, 3267.39], [45.96, 16, 625.42, 482.62, 3736.91, 3774.32, 3430.26], [93.96, 34, 817.42, 626.62, 4995.18, 4458.08, 4420.36], [29.96, 11, 577.76, 434.62, 3331.02, 3549.06, 3105.95],
            [37.86, 13, 593.02, 458.32, 3534.87, 3654.21, 3265.55], [37.95, 13, 593.38, 458.59, 3536.88, 3655.54, 3267.21], [37.97, 14, 593.46, 458.65, 3541.89, 3655.84, 3271.85], [38.06, 14, 593.82, 458.92, 3543.9, 3657.17, 3273.5],
        ]],
        ['white-210g', 0.27, [[93.26, 34, 814.77, 624.97, 4978.83, 4449.92, 4403.04], [133.26, 49, 974.77, 747.97, 6013.52, 5043.06, 5227.84], [29.26, 11, 577.11, 432.97, 3315.04, 3540.91, 3090.63]]],
        ['white-400g', 0.55, [[27.9, 9, 578.35, 428.05, 3269.45, 3520.59, 3057.61], [51.9, 18, 649.05, 500.05, 3887.06, 3860.47, 3553.1], [35.9, 12, 585.05, 452.05, 3483.67, 3623.21, 3225.44]]],
        ['art-200g', 0.2, [[71.6, 26, 728.2, 560.2, 4395.94, 4161.78, 3954.34], [87.6, 32, 792.2, 608.2, 4834.89, 4371.03, 4283.81], [63.6, 24, 696.2, 536.2, 4198.83, 4043.15, 3796.87]]],
    ] as [string, number, number[][]][])('cuts the ears\' slots as deep as Pacdora at every half read on %s', (stock, t, rows) => {
        for (const [H, slot, width, height, cut, crease, edge] of rows) {
            const params = { ...box(200, 150, H, t, stock), flapSizes: { bleed: 5 } } as BoxParams, result = drawn(params), ours = ourPiece(result);
            near(resolveFlaps(params).hookLength, slot, 0.0051, `${H} slot`);
            near(ours.size[0], width, 0.011, `${H} sheet width`); near(ours.size[1], height, 0.011, `${H} sheet height`);
            near(pageLength(ours.cut), cut, 0.15, `${H} cut`); near(pageLength(ours.crease), crease, 0.1, `${H} crease`); near(pageLength(pathLines([result.bleedPath!])), edge, 0.15, `${H} print edge`);
        }
    });
    it.each(details.inches.map((row) => [row.typed.join(' x '), row] as const))('draws %s inches as Pacdora does', (_size, row) => {
        const [length, width, depth] = row.typed, p = { ...box(length, width, depth, 1 / 25.4, 'corrugated-n'), unit: 'in' as const } as BoxParams, result = drawn(p);
        asRead(result, row);
        const [trayW, trayH, sleeveW, sleeveH] = buildOverallDimensionSpecs(result).map((spec) => spec.labelMm ?? spec.valueMm), d = giftSleeve128024Details(p);
        [d.L, d.H, d.W, trayH, sleeveH, trayW, sleeveW].forEach((v, i) => { const read = row.labels[i]; if (read !== null) near(v / 25.4, read, 0.00006, `label ${i}`); });
    });

    // 0.1 and 9999 typed in every field: where each went back to; the 0 of the radii, GT and the fold offset is `limits` above. [ear, hook, slot, glue flap, lock, rim], and the corner flap on flute.
    it.each([
        [[200.6, 110.6, 50.6, 0.5], { wing: [11, 42.6], hookHeight: [8, 45.1], hookLength: [12.4, 24.8], hookTopRadius: [0, 4], slotRadius: [0, 7.5], hookRadius: [0.5, 2], tabStep: [1, 2.5], glue: [5, 51.1], glueAngle: [0, 45], lock: [5, 25], lockNotch: [2, 4], lockRadius: [0, 3], slotDepth: [1.5, 3], tab: [10, 20], shoulder: [8, 20], foldOffset: [0, 0.5], bleed: [3, 10] }],
        [[60.6, 40.6, 20.6, 0.5], { wing: [3, 7.6], hookHeight: [8, 10.1], hookLength: [5, 9.8], hookTopRadius: [0, 2], slotRadius: [0, 4], glue: [5, 21.1], glueAngle: [0, 45], lock: [5, 10], shoulder: [8, 10.15], tab: [10, 20], tabStep: [1, 2.5] }],
        [[600, 400, 200, 0.5], { wing: [48, 187.3], hookHeight: [8, 189.8], hookLength: [49.75, 99.5], hookTopRadius: [0, 16], slotRadius: [0, 31.5], hookRadius: [0.5, 2], glue: [5, 200.5], lock: [5, 100], shoulder: [8, 20], tab: [10, 20] }],
        [[200.6, 110.6, 50.6, 1.5], { dust: [15, 55.3], dustNX: [2, 3], dustR: [0, 1.5], wing: [10, 38.3], hookHeight: [8, 39.8], hookLength: [11.9, 23.8], hookTopRadius: [0, 4], slotRadius: [0, 7], hookRadius: [1.5, 2], tabStep: [1, 2.5], glue: [5, 50.6], lock: [5, 25], lockNotch: [2, 4], lockRadius: [0, 3], slotDepth: [1.5, 3], shoulder: [8, 20], foldOffset: [0, 1.5], bleed: [5, 10] }],
        [[62, 42, 22, 1.5], { dust: [15, 21], wing: [3, 8.5], hookHeight: [8, 10], hookLength: [5, 9.5], glue: [5, 22], lock: [5, 11], shoulder: [8, 10.5] }],
        [[600, 400, 200, 1.5], { dust: [15, 200], wing: [47, 183], hookHeight: [8, 184.5], hookLength: [49.25, 98.5], glue: [5, 200], lock: [5, 100], shoulder: [8, 20] }],
    ] as [number[], Partial<Record<FlapKey, [number, number]>>][])('lets the Details of %s go as far as Pacdora does', (input, wanted) => {
        const fields = flapFields(sized({ input }));
        for (const [key, [min, max]] of Object.entries(wanted)) expect([key, fields[key as FlapKey].min, fields[key as FlapKey].max]).toEqual([key, min, max]);
    });
    it('moves the whole sleeve with SD1, and nothing else does', () => {
        const p = box(200.6, 110.6, 50.6), sleeve = (flapSizes: object) => { const f = flapFields({ ...p, flapSizes } as BoxParams); return [f.outerLength.value, f.outerWidth.value, f.outerHeight.value]; };
        expect(sleeve({ tabStep: 1 })).toEqual([202.1, 111.6, 51.6]);
        expect(sleeve({ tabStep: 2.5 })).toEqual([203.6, 113.1, 53.1]);
        expect(sleeve({ outerLength: 9999, outerWidth: 1, outerHeight: 9999 })).toEqual([203.1, 112.6, 52.6]);
    });
});
