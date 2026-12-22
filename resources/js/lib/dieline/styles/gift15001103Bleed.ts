import { polygonsToPath, pt } from '../geometry';

/**
 * 15001103 Manufacture 304 × 304 × 101 mm, E at 1.5 mm, 5 mm bleed.
 * DXF bleeds, mm from the top left cut origin, with y down. The printer
 * curves are quadratic splines. A circular offset misses them by 0.09 mm.
 * Keep the unequal shoulders of the two locking returns on the left.
 */
function measuredBleed() {
    const half = [pt(508.5, 83), pt(508.5, 189.63274), pt(531.61957, 122.48864)];
    function quad(cx: number, cy: number, x: number, y: number) {
        const a = half[half.length - 1];
        // With these control points 24 chords keep the quadratic error below 0.005 mm.
        for (let i = 1; i <= 24; i++) {
            const t = i / 24, u = 1 - t;
            half.push(pt(u * u * a.x + 2 * t * u * cx + t * t * x, u * u * a.y + 2 * t * u * cy + t * t * y));
        }
    }
    quad(533.70404, 116.43533, 538.91595, 112.71770);
    quad(544.12793, 109.00001, 550.52991, 109);
    half.push(pt(762.23157, 109));
    quad(768.53760, 109.00002, 773.70312, 112.61698);
    quad(778.86865, 116.23396, 781.02539, 122.15964);
    half.push(pt(806, 190.77675), pt(806, 145));
    quad(806, 133.81631, 813.90820, 125.90811);
    quad(821.81628, 118, 833, 118);
    quad(848.48773, 118, 862.86639, 124.55943);
    quad(878.39380, 131.64291, 890.16284, 145.20457);
    quad(901.85638, 158.67923, 907.92773, 176.35115);
    quad(913.16504, 191.59529, 913.47986, 207.90880);
    half.push(pt(916, 210.42894));
    return polygonsToPath([[
        pt(-5, 84), pt(96, 84), pt(96, -1.25), pt(157, -1.25), pt(159, -5),
        pt(222, -5), pt(224, -1.25), pt(279, -1.25), pt(281, -5), pt(344, -5),
        pt(346, -1.25), pt(407, -1.25), pt(407, 83),
        ...half, ...half.map(p => pt(p.x, 721 - p.y)).reverse(),
        pt(407, 638), pt(407, 722.25), pt(345.88516, 722.25), pt(344.38516, 726),
        pt(280.61484, 726), pt(279.11484, 722.25), pt(223.88516, 722.25), pt(222.38516, 726),
        pt(158.61484, 726), pt(157.11484, 722.25), pt(96, 722.25), pt(96, 637), pt(-5, 637),
    ]]);
}

export const gift15001103Bleed = measuredBleed();
