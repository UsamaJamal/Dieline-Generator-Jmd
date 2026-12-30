// Sleeve tuck front (150120), die-cut mm. Source request IDs in audit25Axes.
// Retain the measured stock clearances. Only the two-slot tray layout has
// been checked. A different slot count requires a different construction.
type Profile = { size: number[]; bounds: number[]; cut: number[][]; folds: number[][]; bleed: number[][] };

export function sleeveMotion(profile: Profile, [L, W, H]: number[], [width, height]: number[], t: number, b: number) {
    const [l, w, h] = profile.size;
    const [oldWidth, oldHeight] = profile.bounds;
    const dl = L - l,
        dw = W - w,
        dh = H - h;
    const tray = oldWidth - Math.round((2 * l) / 3) - 20;
    const trayDelta = dl + 4 * dh;
    if (
        Math.min(L, l) < 300 ||
        Math.min(W, w) < 175 ||
        Math.min(H, h) < 50 ||
        t > 5 ||
        Math.abs(width - tray - Math.round((2 * L) / 3) - 20 - trayDelta) > 0.001 ||
        Math.abs(height - oldHeight - 2 * dw - 3 * dh) > 0.001
    )
        return;
    const end = profile.cut.findIndex(([kind], i) => i > 0 && kind === 0);
    const ellipse = profile.cut[4],
        round = profile.cut[5];
    if (end < 6 || ellipse[0] !== 2 || round[0] !== 2 || profile.cut[end - 1][0] !== 2) return;
    const rim = round[9],
        side = profile.cut[0][1],
        floor = oldHeight - h - w;
    const reach = Math.round(0.4 * w),
        dReach = Math.round(0.4 * W) - reach;
    const dPitch = Math.round(0.2 * W) - Math.round(0.2 * w);
    const topSlope = Math.tan(Math.PI / 9),
        bottomSlope = Math.tan((19 * Math.PI) / 180);
    function move(x: number, y: number) {
        if (x > tray + 10) {
            const dy = y < h / 2 ? 0 : y < h + w / 2 ? dh : y < w + 1.5 * h ? dw + dh : y < 2 * h + 1.5 * w ? dw + 2 * dh : 2 * (dw + dh);
            return [x + (x > tray + 10 + l / 3 ? width - oldWidth : trayDelta), y + dy];
        }
        const left = x < tray / 2;
        const u = left ? x : tray - x;
        let a = 2 * dh,
            v = 0;
        if (y <= rim + w + 2 * b) {
            if (y > rim + b + 0.01 && y < rim + w - b - 0.01 && u < side - h / 2) {
                // The dust flap has unequal tangents above and below.
                a = dh;
                v = y < rim + w / 2 ? dh * (1 + topSlope) : dw + dh * (1 - bottomSlope);
            } else {
                if (y > rim + w / 2 && Math.abs(u - side + reach) < b + 1) a -= dReach;
                if (y > rim - h / 2) v = dh + (y > rim + w / 2 ? dw : 0);
            }
        } else {
            if (u < h / 2) a = 0;
            else if (Math.abs(u - side + reach) < b + 1) a -= dReach;
            else if (u < side - h / 2) a = dh;
            const slot = Math.round((5 * (y - floor)) / w);
            v = 2 * dh + dw;
            if (y > floor + w + h / 2) v += dw + dh;
            else if (slot >= 5) v += dw;
            else if (slot > 0) v += dw / 2 + (slot - 2.5) * dPitch;
        }
        return [x + (left ? a : trayDelta - a), y + v];
    }
    function transform(c: number[]) {
        const [kind, x, y, ...rest] = c;
        if (kind === 2) return [kind, ...move(x, y), ...rest.slice(0, 5), ...move(c[8], c[9])];
        if (kind === 3) return [kind, ...move(x, y), ...move(c[3], c[4])];
        return [kind, ...move(x, y)];
    }
    const folds = profile.folds.map(([x, y, u, v]) => [...move(x, y), ...move(u, v)]);
    const cut = profile.cut.map(transform);
    const bleed = profile.bleed.map(transform);

    // Each tuck ear is a quarter ellipse tangent to a quarter circle.
    const depth = rim + dh - profile.cut[0][2];
    const rx = Math.floor(0.9 * depth + 1e-7),
        r = Math.ceil(rx / 4),
        ry = depth - r;
    const cy = rim + dh - r;
    const right = ellipse[1] + dl + 2 * dh,
        left = side + 2 * dh;
    cut[4] = [2, right, cy, rx, ry, -90, 90, 0, right + rx, cy];
    cut[5] = [2, right + rx - r, cy, r, r, 0, 90, 0, right + rx - r, cy + r];
    cut[end - 3] = [1, left - rx + r, cy + r];
    cut[end - 2] = [2, left - rx + r, cy, r, r, 90, 90, 0, left - rx, cy];
    cut[end - 1] = [2, left, cy, rx, ry, 180, 90, 0, left, cy - ry];

    // Offset the ellipse along its normal at 45 degrees and intersect
    // the tangents to get the two quadratic controls. Trim the second
    // quadratic at the diagonal bevel with de Casteljau subdivision.
    const hyp = Math.hypot(rx, ry);
    const mx = rx * Math.SQRT1_2 + (b * ry) / hyp,
        my = ry * Math.SQRT1_2 + (b * rx) / hyp;
    const tangentY = my - ((rx + b - mx) * ry) / rx;
    const tangentX = mx - ((ry + b - my) * rx) / ry;
    const bevel = b * (Math.SQRT2 - 1);
    const k = mx + my - 2 * tangentX - ry - b;
    const q = bevel / (tangentX + Math.sqrt(tangentX * tangentX + k * bevel));
    const joinX = 2 * q * (1 - q) * tangentX + q * q * mx,
        joinY = ry + b + q * q * (my - ry - b);
    const cx = tangentX + q * (mx - tangentX),
        ctrlY = ry + b + q * (my - ry - b);
    const radius = r + b,
        diag = radius * Math.SQRT1_2,
        handle = radius * (Math.SQRT2 - 1);
    const start = profile.bleed.findIndex((c) => c[0] === 1 && Math.abs(c[1] - round[1]) < 0.001 && Math.abs(c[2] - rim - b) < 0.001);
    if (start < 0 || !Number.isFinite(q)) return;
    const R = right + rx - r,
        A = left - rx + r;
    bleed[start] = [1, R, cy + radius];
    bleed[start + 1] = [3, R + handle, cy + radius, R + diag, cy + diag];
    bleed[start + 2] = [3, R + radius, cy + handle, R + radius, cy];
    bleed[start + 3] = [3, right + rx + b, cy - tangentY, right + mx, cy - my];
    bleed[start + 4] = [3, right + cx, cy - ctrlY, right + joinX, cy - joinY];
    bleed[start + 7] = [1, left - joinX, cy - joinY];
    bleed[start + 8] = [3, left - cx, cy - ctrlY, left - mx, cy - my];
    bleed[start + 9] = [3, left - rx - b, cy - tangentY, left - rx - b, cy];
    bleed[start + 10] = [3, A - radius, cy + handle, A - diag, cy + diag];
    bleed[start + 11] = [3, A - handle, cy + radius, A, cy + radius];
    if (start + 11 === profile.bleed.findIndex(([kind], i) => i > 0 && kind === 0) - 1) bleed[0] = [0, A, cy + radius];
    return { cut, bleed, folds };
}
