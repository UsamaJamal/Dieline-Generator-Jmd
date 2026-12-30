// Flip top with sleeve, Pacdora 157080. Manufacture mm, default flaps.
// Stock-specific dimensions are retained from the normalized base export.
// See audit25Axes for the paired size and SVG request IDs.
type Profile = { size: number[]; bounds: number[]; cut: number[][]; bleed: number[][]; folds: number[][] };
function shift(c: number[], x: number, y: number) {
    const out = c.slice();
    out[1] += x;
    out[2] += y;
    if (c.length > 3) {
        out[c.length - 2] += x;
        out[c.length - 1] += y;
    }
    return out;
}
export function renovateMotion(profile: Profile, [L, W, H]: number[], [width, height]: number[], t: number, b: number) {
    const [l, w, h] = profile.size;
    const cut = profile.cut.slice(0, 143),
        folds = profile.folds.map((c) => c.slice());
    const dl = L - l,
        dw = W - w,
        dh = H - h,
        diagonal = Math.hypot(W, H);
    const rise = diagonal - Math.hypot(w, h),
        base = rise + dw + dh,
        back = base + dw,
        lip = back + dh;
    const span = dl + 2 * dh,
        right = dl + dh,
        sleeve = span + 0.6 * dl;
    const heavy = profile.bleed.length === 86;
    const thin = profile.bleed.length === 70;
    if (
        cut.length !== 143 ||
        folds.length !== 40 ||
        cut[87][0] !== 0 ||
        cut[119][0] !== 0 ||
        Math.abs(profile.bounds[0] + sleeve - width) > 0.001 ||
        Math.abs(profile.bounds[1] + lip + dh - height) > 0.001 ||
        Math.min(W, H) < 50 ||
        Math.abs(w - h) > 0.001 ||
        Math.abs(profile.cut[0][1] - (h + 10 - t)) > 0.001
    )
        return;

    // A slot sits centrally in each end wall. Its two flanks also
    // determine the foot positions of the tongues on the diamond lid.
    // The observed relief increases by 0.25 mm per shoulder above the
    // 20 mm score. The exact transition between samples is unverified.
    // At 59 mm the score is still 19 mm. The 60 mm reference has a 20 mm score.
    const score = (u: number, v: number) => Math.floor(Math.min(u, v) / 3);
    const clearance = (length: number) => (length > 20 ? 1.25 : 1);
    const slot = (u: number, v: number) => score(u, v) + 2 * clearance(score(u, v));
    const relief = clearance(score(W, H));
    const ds = slot(W, H) - slot(w, h);
    const tangent = (cut[40][1] - cut[43][1]) / (cut[43][2] - cut[40][2]);
    const slotY = (i: number) => rise + ((i < 4 ? dw : 2 * dw + dh) + (i % 4 < 2 ? -ds : ds)) / 2;
    const flapY = (i: number) => (i === 0 ? 0.3875 * dw : i === 1 ? 0.6125 * dw : dh);
    const flank = (i: number) => base + dw * (i % 4 < 2 ? 0.375 : 0.625);
    const moveCut = (a: number, z: number, x: number, y: number) => {
        for (let i = a; i <= z; i++) cut[i] = shift(cut[i], x, y);
    };
    moveCut(0, 1, dh, 0);
    moveCut(2, 3, right, 0);
    moveCut(12, 12, right + rise / 2, rise / 2);
    moveCut(77, 77, dh - rise / 2, rise / 2);
    moveCut(21, 24, right, rise);
    moveCut(25, 28, right, rise + dw);
    moveCut(29, 31, right, base);
    moveCut(32, 32, span, base);
    moveCut(33, 35, span, back);
    moveCut(36, 39, right, lip);
    moveCut(50, 53, dh, lip);
    for (let i = 0; i < 5; i++) {
        const y = flapY(i < 2 ? 0 : i < 4 ? 1 : 2),
            x = i === 1 || i === 2 ? 0 : tangent * y;
        moveCut(40 + i, 40 + i, right - x, lip + y);
        moveCut(49 - i, 49 - i, dh + x, lip + y);
    }
    moveCut(54, 56, 0, back);
    moveCut(57, 57, 0, base);
    moveCut(58, 58, dw, base);
    moveCut(59, 60, dh, base);
    moveCut(61, 64, dh, rise + dw);
    moveCut(65, 68, dh, rise);
    moveCut(86, 86, dh, 0);
    for (let i = 87; i <= 94; i++)
        moveCut(i, i, i >= 90 && i <= 92 ? sleeve : span, i === 92 || i === 93 ? back : i === 87 || i === 94 ? rise : rise - dh);
    for (let i = 95; i < 103; i++) moveCut(i, i, i < 99 ? 0 : span, flank(i - 95));
    for (let i = 103; i < 119; i++) moveCut(i, i, i < 111 ? dh : right, slotY((i - 103) % 8));

    function crease(i: number, x: number, y: number, u = x, v = y) {
        const c = folds[i];
        folds[i] = [c[0] + x, c[1] + y, c[2] + u, c[3] + v];
    }
    crease(0, dh, rise + dw, dh, slotY(2));
    crease(1, dh, slotY(0), dh, rise);
    crease(2, dh, rise, right, rise);
    crease(3, right, rise, right, slotY(0));
    crease(4, right, slotY(2), right, rise + dw);
    crease(5, right, rise + dw, dh, rise + dw);
    crease(6, dh, rise, dh, 0);
    crease(7, dh, 0, right, 0);
    crease(8, right, 0, right, rise);
    crease(9, dh, base, dh, slotY(6));
    crease(10, dh, slotY(4), dh, rise + dw);
    crease(11, right, rise + dw, right, slotY(4));
    crease(12, right, slotY(6), right, base);
    crease(13, right, base, dh, base);
    crease(14, right, base, dh, base);
    crease(15, right, base, right, back);
    crease(16, right, back, dh, back);
    crease(17, dh, back, dh, base);
    crease(18, right, back, right, lip);
    crease(19, right, lip, dh, lip);
    crease(20, dh, lip, dh, back);
    crease(21, right, lip, dh, lip);
    crease(22, 0, back, dw, base);
    crease(23, dw, back, dw - dh, back);
    crease(24, 0, back, 0, flank(2));
    crease(25, 0, flank(0), 0, base);
    crease(26, span + dh - dw, back, span - dw, back);
    crease(27, span - dw, base, span, back);
    crease(28, span, base, span, flank(0));
    crease(29, span, flank(2), span, back);
    crease(30, dh / 2, back + dh / 2, dh, back);
    crease(31, right, back, span - dh / 2, back + dh / 2);
    crease(36, span, rise, sleeve, rise);
    crease(37, sleeve, rise + dw, span, rise + dw);
    crease(38, span, rise - dh, sleeve, rise - dh);
    crease(39, sleeve, base, span, base);

    // Express the four locking ears in a frame on the angled edge.
    // Mirroring reverses path direction on alternate sides.
    const half = slot(W, H) / 2;
    const normal = (i: number) => (profile.cut[i][1] - profile.cut[3][1] - profile.cut[i][2] + profile.cut[3][2]) * Math.SQRT1_2;
    const foot = normal(5),
        slit = normal(134);
    const radius = heavy ? Math.round(0.08 * Math.min(W, H)) : profile.cut[7][3];
    const edgeDepth = (profile.cut[7][8] - profile.cut[3][1] - profile.cut[7][9] + profile.cut[3][2]) * Math.SQRT1_2;
    const depth = edgeDepth + (heavy ? 0 : Math.round(0.15 * Math.min(W, H)) - Math.round(0.15 * Math.min(w, h)));
    const taper = 2 + 3 * (relief - 1);
    const slope = taper / (depth - foot),
        angle = Math.atan(1 / slope);
    const center = half - taper - radius * Math.tan(angle / 2);
    const reach = diagonal / 4,
        wing = H + 10 - t;
    const bleed = profile.bleed.map((c) => c.slice());
    const step = heavy ? 8 : 6;
    const top = bleed.findIndex(([k], i) => i > 0 && k === 0) - 1;
    if (top < 0 || ![70, 74, 86].includes(profile.bleed.length)) return;
    for (const [sx, sy, offset, lock, creaseIndex, first] of [
        [1, 1, 4, 134, 34, top - 3 - step],
        [1, -1, 13, 131, 35, top - 4 - 2 * step],
        [-1, -1, 69, 119, 32, 1 + step + 1],
        [-1, 1, 78, 122, 33, 1],
    ]) {
        const p = (u: number, v: number) => [
            (sx === 1 ? wing + L : wing) + sx * (reach + (u + v) * Math.SQRT1_2),
            13 + (sy === 1 ? 0 : diagonal) + sy * (reach + (u - v) * Math.SQRT1_2),
        ];
        const direction = sx * sy;
        const sign = direction === 1 ? -1 : 1;
        const shoulder = (relief * foot) / (foot + t);
        for (const side of [-1, 1]) {
            const i = side === sign ? offset : offset + 7;
            cut[i] = [1, ...p(side * (half - shoulder), 0)];
            cut[i === offset ? i + 1 : i - 1] = [1, ...p(side * half, foot)];
            const cx = side * center,
                cy = depth - radius;
            const arc = (a: number, r = radius) => p(cx + side * r * Math.sin(a), cy + r * Math.cos(a));
            const [x, y] = p(cx, cy);
            const [u, v] = arc(i === offset ? angle : 0);
            const [ex, ey] = arc(i === offset ? 0 : angle);
            if (i === offset) cut[offset + 2] = [1, u, v];
            else cut[offset + 4] = [1, u, v];
            cut[i === offset ? offset + 3 : offset + 5] = [
                2,
                x,
                y,
                radius,
                radius,
                (Math.atan2(v - y, u - x) * 180) / Math.PI,
                (angle * 180) / Math.PI,
                0,
                ex,
                ey,
            ];
            const j = lock + (side === 1 ? 6 : 0);
            const base = half - relief;
            cut[j] = [0, ...p(side * base, slit)];
            cut[j + 1] = [1, ...p(side * base, -t)];
            cut[j + 2] = [1, ...p(side * (half - shoulder), 0)];
            const isStart = side !== sign;
            const a = side * (half + (foot - b) * slope + b * Math.hypot(1, slope));
            bleed[isStart ? first : first + step - 1] = [1, ...p(a, b)];
            const pieces = step / 2 - 2;
            if (isStart) bleed[first + 1] = [1, ...arc(angle, radius + b)];
            else bleed[first + step / 2] = [1, ...arc(0, radius + b)];
            for (let n = 0; n < pieces; n++) {
                const inc = angle / pieces;
                const endAngle = isStart ? angle - (n + 1) * inc : (n + 1) * inc;
                const midAngle = endAngle + ((isStart ? 1 : -1) * inc) / 2;
                bleed[first + (isStart ? 2 : step / 2 + 1) + n] = [
                    3,
                    ...arc(midAngle, (radius + b) / Math.cos(inc / 2)),
                    ...arc(endAngle, radius + b),
                ];
            }
        }
        folds[creaseIndex] = [...p(sign * (half - relief), -t), ...p(-sign * (half - relief), -t)];
    }
    const moveBleed = (i: number, x: number, y: number) => {
        bleed[i] = shift(bleed[i], x, y);
    };
    moveBleed(0, dh, 0);
    moveBleed(step + 1, dh - rise / 2, rise / 2);
    moveBleed(top - 4 - step, right + rise / 2, rise / 2);
    moveBleed(top - 3, right, 0);
    moveBleed(top - 2, right, 0);
    moveBleed(top - 1, dh, 0);
    moveBleed(top, dh, 0);
    for (let j = 1; j <= 7; j++) moveBleed(top + j, j >= 3 && j <= 5 ? sleeve : span, j === 2 || j === 3 ? back : rise - dh);
    const lower = 2 + 2 * step,
        upper = top - 5 - 2 * step;
    for (let i = 0; i < 6; i++) {
        const y = i < 2 ? rise : i < 5 ? rise + dw : base;
        moveBleed(lower + i, dh, y);
        moveBleed(upper - i, right, y);
    }
    const inset = heavy ? 2 : 1;
    for (let j = 0; j < inset; j++) moveBleed(upper - 6 - j, right, base);
    const trim = lower + 6,
        end = trim + inset;
    moveBleed(end, 0, base);
    moveBleed(upper - 6 - inset, span, base);
    for (let i = 1; i <= (thin ? 2 : 3); i++) {
        moveBleed(end + i, 0, back);
        moveBleed(upper - 6 - inset - i, span, back);
    }
    for (let i = 0; i < 2 + Number(heavy) - Number(thin); i++) {
        moveBleed(end + 4 - Number(thin) + i, dh, lip);
        moveBleed(upper - 10 + Number(thin) - inset - i, right, lip);
    }
    for (let i = 0; i < 5; i++) {
        const y = flapY(i < 2 ? 0 : i < 4 ? 1 : 2),
            x = i === 1 || i === 2 ? 0 : tangent * y;
        moveBleed(end + 6 - 2 * Number(thin) + Number(heavy) + i, dh + x, lip + y);
        moveBleed(upper - 12 + 2 * Number(thin) - inset - Number(heavy) - i, right - x, lip + y);
    }
    // Miter the offset between the left wall bevel and horizontal wing.
    // The connecting edge disappears if both offsets cross before it.
    const x = cut[59][1],
        y = cut[59][2],
        run = x - cut[58][1],
        drop = cut[58][2] - y;
    const v = drop - b,
        u = v - b * Math.SQRT2,
        d = Math.hypot(run, drop);
    const crossing = (b * d + run * v + drop * u) / (run + drop);
    const corner = [1, x + v - b * Math.SQRT2, y + v];
    const intersection = [1, corner[1] - crossing, corner[2] - crossing];
    const footX = cut[58][1] - (b * drop) / (d + run);
    if (run + drop > 0 && footX < intersection[1]) bleed.splice(trim, inset, intersection, [1, footX, y + v]);
    else bleed.splice(trim, inset, corner);

    // Project the circular openings onto the slanted lid.
    const rx = W / 4,
        ry = rx * Math.hypot(1, H / diagonal);
    const count = Math.floor(L / (2 * rx + 8));
    for (let i = 1; i <= count; i++) {
        const cx = wing - rx + (i * (L + 2 * rx)) / (count + 1),
            cy = 13 + diagonal / 2;
        cut.push([0, cx - rx, cy], [2, cx, cy, rx, ry, 180, -180, 0, cx + rx, cy], [2, cx, cy, rx, ry, 0, -180, 0, cx - rx, cy]);
    }
    return { cut, folds, bleed };
}
