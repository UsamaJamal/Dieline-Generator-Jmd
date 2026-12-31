import hanging80 from '../../../fixtures/dielines/hanging-window-100025-80x70x110-white-350g.json';

// Pacdora 100025, Manufacture 80 × 70 × 110. The corner between a dust
// chamfer and its score is two quadratics. These are the second control
// point and endpoint from the live drawing for each enabled caliper.
const shoulders = [
    [.2, 96.140851, 96.170017, 89.971398],
    [.26, 96.182884, 96.22075, 89.963083],
    [.27, 96.18988, 96.229193, 89.961709],
    [.32, 96.224815, 96.271357, 89.95489],
    [.33, 96.231794, 96.279779, 89.953536],
    [.35, 96.245743, 96.296612, 89.950839],
    [.42, 96.294475, 96.355419, 89.941504],
    [.46, 96.32226, 96.388945, 89.936242],
    [.5, 96.35, 96.422414, 89.931034],
    [.55, 96.384612, 96.46417, 89.924599],
    [1, 96.693, 96.835946, 89.870325],
    [1.2, 96.828286, 96.998835, 89.848253],
    [1.5, 97.029211, 97.240449, 89.817415],
];

type XY = number[];
type Segment = [number, number, number, number];
type Sample = [number, number] | [number, number, number, number];

// Sample varying corners to the precision of the existing measured contours.
function trace(...parts: Sample[]): XY[] {
    const points: XY[] = [];
    for (const p of parts) {
        if (p.length === 2) {
            points.push(p);
            continue;
        }
        const [ax, ay] = points[points.length - 1], [cx, cy, x, y] = p;
        const count = Math.ceil(Math.sqrt(Math.hypot(ax - 2 * cx + x, ay - 2 * cy + y) / .036));
        for (let i = 1; i <= count; i++) {
            const v = i / count, u = 1 - v;
            points.push([u*u*ax + 2*u*v*cx + v*v*x, u*u*ay + 2*u*v*cy + v*v*y]);
        }
    }
    return points;
}

// A custom board: the same corner at any caliper. It is a fillet of half a
// board between the score and the chamfer that ends at 99 + t, 87.
function customShoulder(t: number) {
    const start = 96 + t/2;
    let c = .2 * t;
    for (let i = 0; i < 20; i++) c = t/2 * Math.tan(Math.atan2(3, 99 + t - start - c) / 2);
    const dx = 99 + t - start - c, length = Math.hypot(dx, 3);
    return [t, start + c, start + c + c * dx / length, 90 - c * 3 / length];
}

export function hangingDrawing(caliper: number, custom = false) {
    const row = shoulders.find(([t]) => Math.abs(t - caliper) < 1e-6)
        ?? (custom && caliper >= .2 && caliper <= 3 ? customShoulder(caliper) : undefined);
    if (!row) return;
    const [t, ctrl, ex, ey] = row;
    const side = t > .575 ? 315 : 315.5;
    const low = 200 - t, lid = 90 - t, turn = 20 + t, crease = 20 + 2.5*t;
    const mirror = ([x,y]: XY) => [150 + x, 290 - t - y];
    const folds: Record<string, Segment> = {
        FT1: [166, 90, 246, 90], FT3: [176, 50, 236, 50], FT4: [168, 10, 244, 10],
        FR: [166, 90, 166, 200 - t/2], FRT: [96 + t/2, 90, 166 - 2*t, 90],
        H: [96, 90 - t/2, 96, low], HL: [16, 90, 16, low],
        HT2: [16, lid, 96, lid], HT1: [24, crease, 88, crease],
        FRB: [96 + t, low, 166 - t/2, low], FL: [246, 90, 246, 200 - t/2],
        FLB: [246 + t/2, low, side, low], FLT: [246 + 2*t, 90, side, 90],
        FB2: [166, 200, 246, 200], FB1: [174, 290 - t - crease, 238, 290 - t - crease],
    };
    // The display opening and both hanger holes remain fixed. The half-round
    // thumb relief at the base of H follows the new bottom score.
    const H = hanging80.H[0].map(([x,y]) => [x, y + .5 - t]);
    const HL = [[16,90], [16,low], [0,low - 4.287187], [0,94.287187]];
    const join = trace([88+t,turn], [88,turn,88,turn+t], [88,crease], [24,crease],
        [24,turn+t], [24,turn,24-t,turn]);
    const HT1 = [...trace([16+t,turn], [16+t,crease-6], [16+t,crease-13,23+t,crease-13],
        [89-t,crease-13], [96-t,crease-13,96-t,crease-6], [96-t,turn]), ...join];
    const HT2 = [[16,lid], [16,turn], ...[...join].reverse(), [96,turn], [96,lid]];
    const FR = trace([96,90-t/2], [96,90,96+t/2,90], [166,90], [166,200-t/2],
        [166,low,166-t/2,low], [96,low]);
    const FL = trace([246,90], [side,90], [side,low], [246+t/2,low], [246,low,246,200-t/2]);
    const root = trace([96+t/2,90], [ctrl,90,ex,ey], [99+t,87], [99+t,50]);
    const FRT = [...root, ...hanging80.FRT[0].slice(5).map(([x,y]) => [x + 1 - 2*t, y])];
    const FRB = [...root.map(([x,y]) => [262-x, 290-t-y]),
        ...hanging80.FRB[0].slice(5).map(([x,y]) => [x + t - .5, y + .5 - t])];
    const FLT = hanging80.FLT[0].map(([x,y]) =>
        [x === 315.5 ? side : x === 312.5 ? 313-t : x + 2*t - 1, y]);
    const FLB = [...root.map(mirror), ...hanging80.FLB[0].slice(1,21).reverse()
        .map(([x,y]) => [x + side - 315.5, y + .5 - t])];
    const contours: Record<string, number[][][]> = {
        ...hanging80, H: [H,hanging80.H[1]], HL: [HL], HT1: [HT1], HT2: [HT2],
        FB1: [HT1.map(mirror)], FB2: [HT2.map(mirror)],
        FR: [FR], FL: [FL], FRT: [FRT], FRB: [FRB], FLT: [FLT], FLB: [FLB],
    };
    return { folds, contours };
}

// 5 mm green path in the three live flute drawings. The shoulder of N
// meets the hanger curve directly. F and E have an extra vertical segment.
export function hangerFluteBleed(t: number) {
    const stock = [
        [1, 17.006599, 17.145644, 15.783288, 89.92894, 63.883804],
        [1.2, 17.217095, 17.434414, 16.194519, 89.833832, 65.505524],
        [1.5, 17.542499, 17.869609, 16.809323, 89.700325, 68.10442],
    ].find(([v]) => Math.abs(v - t) < 1e-6);
    if (!stock) return;
    const [, x, cx, cy, y, shoulder] = stock;
    const a = 20 + t, q = 7 + 2.5 * t;
    const lip = trace([16,a], [x,a], [cx,cy,19.214466+t,q+3.214466], [22.428932+t,q,28+t,q]);
    const top = [...lip, ...lip.map(([px,py]) => [118-px,py]).reverse()];
    const notch: Sample[] = t === 1
        ? [[166.02559,shoulder], [166.27885,58.459854,169.03857,55]]
        : [[166,shoulder], [166,65], [166,58.809456,169.03857,55]];
    const left = trace([106,50], [152.88873-2*t,50], [164.82025-2*t,50,167.50427-2*t,61.625725],
        ...notch, [166,51.190544,166,45], [166,14.928932], [168.34972,12.579215], [170.56778,0]);
    const right = left.slice(1).reverse().map(([px,py]) => [422-px,py]);
    const rim = trace([323-t,50], [323-t,y], [325,y+3], [325,213.07106-t], [321.54935,216.52171-t],
        [316.50427,238.37427-t], [313.82025,250-t,301.88873,250-t], [256,250-t]);
    const bottom = top.map(([px,py]) => [px+150,300-t-py]).reverse();
    const thumb = trace([166,250-t], [119.11127+t,250-t], [107.17973+t,250-t,104.49572+t,238.37427-t],
        [99.450668+t,216.52174-t], [96+t,213.07106-t], [96+t,210-t], [66,210-t], [66,205-t],
        [66,202.92892-t,64.535534,201.46446-t], [63.071072,200-t,61,200-t],
        [58.928928,200-t,57.464466,201.46446-t], [56,202.92892-t,56,205-t], [56,210-t], [16,210-t]);
    return [...top, ...left, ...right, ...rim, ...bottom, ...thumb].map(([px,py]) => ({ x: px-5, y: py-5 }));
}
