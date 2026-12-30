// 188260, die-cut mm, paired API requests in reference/audit25Axes.json.
// The long-lid pattern in this range has two rounded ears per end, a
// circular relief on the lining and a 25 mm fixed tuck. Preserve the
// stock's measured slits, top step and corner clearances.
type Profile = { size: number[]; bounds: number[]; cut: number[][]; folds: number[][]; bleed: number[][] };
const rad = Math.PI / 180;
const line = (x: number, y: number) => [1, x, y];
const arc = (x: number, y: number, r: number, from: number, to: number) => [
    2,
    x,
    y,
    r,
    r,
    from,
    to - from,
    0,
    x + r * Math.cos(to * rad),
    y + r * Math.sin(to * rad),
];
function translate(a: number[], dx: number, dy: number) {
    const p = a.slice();
    p[1] += dx;
    p[2] += dy;
    if (p.length > 3) {
        p[p.length - 2] += dx;
        p[p.length - 1] += dy;
    }
    return p;
}

// Two tangent quadratics per round. At the lid edges, clip the quadratic
// where it meets the vertical side of the bleed envelope.
function expandArc(a: number[], b: number, clip?: number) {
    const [, x, y, r, , , sweep] = a;
    const point = (angle: number, R: number) => [x + R * Math.cos(angle), y + R * Math.sin(angle)];
    const half = (sweep * rad) / 2;
    const result: number[][] = [];
    for (let i = 0; i < 2; i++) {
        const start = a[5] * rad + i * half;
        const p = point(start, r + b),
            q = point(start + half / 2, (r + b) / Math.cos(half / 2)),
            e = point(start + half, r + b);
        if (clip !== undefined && (p[0] - clip) * (e[0] - clip) < 0) {
            let lo = 0,
                hi = 1;
            for (let n = 0; n < 32; n++) {
                const t = (lo + hi) / 2;
                if ((1 - t) ** 2 * p[0] + 2 * t * (1 - t) * q[0] + t * t * e[0] < clip) lo = t;
                else hi = t;
            }
            const t = (lo + hi) / 2;
            const cy = (1 - t) * p[1] + t * q[1],
                ey = (1 - t) * q[1] + t * e[1];
            const v = (1 - t) * cy + t * ey;
            if (i === 0) result.push(line(clip, v), [3, (1 - t) * q[0] + t * e[0], ey, ...e]);
            else result.push([3, (1 - t) * p[0] + t * q[0], cy, clip, v]);
        } else result.push([3, ...q, ...e]);
    }
    return result;
}

// Intersection of the two offset lines, with outward normals on the right.
function corner(p: number[], q: number[], r: number[], b: number) {
    const normal = (a: number[], c: number[]) => {
        const dx = c[1] - a[1],
            dy = c[2] - a[2],
            len = Math.hypot(dx, dy);
        return [dy / len, -dx / len];
    };
    const [u, v] = normal(p, q),
        [s, t] = normal(q, r);
    const d = b / (1 + u * s + v * t);
    return line(q[1] + d * (u + s), q[2] + d * (v + t));
}

export function squareMotion(profile: Profile, [L, W, H]: number[], [width, height]: number[], t: number, b: number) {
    const {
        cut: source,
        folds,
        bleed: e,
        size: [l, w, h],
        bounds: [x],
    } = profile;
    // Light paper omits two small lid relief arcs. Reserve their slots
    // while locating the same wall seams, then omit them from the output.
    const noRelief = source.length === 72 && t <= 0.33;
    const a = noRelief ? [...source.slice(0, 10), source[9], ...source.slice(10, 19), source[18], ...source.slice(19)] : source;
    if (
        a.length !== 74 ||
        e.length !== 65 ||
        folds.length !== 33 ||
        !((t <= 0.55 && b === 3) || (t === 1 && b === 5)) ||
        Math.min(L, l) < 180 ||
        Math.min(W, w) < 106 ||
        Math.max(W, w) > 145 ||
        Math.min(H, h) < 80 ||
        a[36][0] !== 2 ||
        a[5][0] !== 2
    )
        return;
    const dx = L - l,
        dw = W - w,
        dh = H - h,
        dg = width - x - 2 * dx - dw;
    const glue = a[1][1] + dg,
        left = glue + L,
        inner = left + W / 2 - t,
        right = inner + L;
    const top = a[1][2] + dw,
        back = a[28][2] + dw + dh,
        front = back + W,
        bottom = a[33][2] + 2 * (dw + dh);
    const reach = height - bottom,
        half = W / 2,
        mid = back + half,
        chamfer = dg * Math.tan(15 * rad);
    if (Math.abs(reach - (Math.floor(half) + 13)) > 0.001) return;
    const shoulder = a[1][2] - a[3][2];
    const theta = Math.atan(1 / (reach - shoulder));
    // Ear radius grows in steps. Intermediate step boundaries are estimates.
    const r = Math.round(reach / 5 + 3);
    const rise = reach - r + r * Math.sin(theta),
        inset = (rise - shoulder) * Math.tan(theta);
    const sin = r * Math.sin(13 * rad),
        cos = r * Math.cos(13 * rad),
        lean = Math.tan(13 * rad);
    const d1 = dg + dx,
        d2 = d1 + dw / 2,
        d3 = d2 + dx,
        d4 = d3 + dw / 2;
    const c = a.map((p) => p.slice());
    function shift(i: number, j: number, u: number, v: number) {
        for (; i <= j; i++) c[i] = translate(a[i], u, v);
    }
    shift(0, 0, 0, dw + chamfer);
    shift(1, 1, dg, dw);
    shift(2, 3, d1, dw);
    shift(8, 10, d2, dw);
    shift(11, 14, d2, 0);
    shift(15, 18, d3, 0);
    shift(19, 21, d3, dw);
    shift(26, 27, d4, dw);
    for (const i of [4, 22]) {
        const u = c[i - 1][1] + inset,
            v = top - rise;
        const cx = c[i + 4][1] - r * Math.cos(theta);
        c[i] = line(u, v);
        c[i + 1] = arc(u + cos, v + sin, r, -167, -90);
        c[i + 2] = line(cx, v + sin - r);
        c[i + 3] = arc(cx, v + sin, r, -90, -theta / rad);
    }
    // The gusset diagonals are 45 degrees. Their end is the intersection
    // with the line running from the cut relief to the tip.
    const tip = Math.round((10 * (half - t)) / 3) / 10;
    const relief = a[66][8] - a[66][1];
    const diag = ((half - t - relief) * half) / (half + tip);
    c[28] = line(width, back);
    c[29] = line(right + diag, back + diag);
    c[30] = line(right + half - t - tip, mid);
    c[31] = line(right + diag, front - diag);
    c[32] = line(width, front);
    shift(33, 34, d4, 2 * (dw + dh));
    shift(39, 41, d3, 2 * (dw + dh));
    shift(42, 44, d2, 2 * (dw + dh));
    shift(49, 50, d1, 2 * (dw + dh));
    const outerR = c[34][1] - inset,
        outerL = c[49][1] + inset;
    c[35] = line(outerR, bottom + rise);
    c[36] = arc(outerR - r * Math.cos(theta), height - r, r, theta / rad, 90);
    const earR = c[39][1] + (height - r + sin - c[39][2]) * lean;
    c[37] = line(earR + cos, height);
    c[38] = arc(earR + cos, height - r, r, 90, 167);
    const earL = c[44][1] - (height - r + sin - c[44][2]) * lean;
    c[45] = line(earL, height - r + sin);
    c[46] = arc(earL - cos, height - r, r, 13, 90);
    c[47] = line(outerL + r * Math.cos(theta), height);
    c[48] = arc(c[47][1], height - r, r, 90, 180 - theta / rad);
    shift(51, 51, dg, 2 * (dw + dh));
    shift(52, 52, 0, 2 * (dw + dh) - chamfer);
    shift(53, 53, 0, 2 * dw + dh + chamfer);
    c[54] = line(glue, front);
    c[55] = line(glue + L / 10, mid);
    c[56] = line(glue, back);
    shift(57, 57, 0, dw + dh - chamfer);
    c[58] = line(c[0][1], c[0][2]);
    shift(59, 61, d2, 0);
    shift(62, 64, d3, 0);
    shift(65, 66, d1, dw + dh);
    c[67] = line(inner - diag, back + diag);
    c[68] = line(left + tip, mid);
    c[69] = line(inner - diag, front - diag);
    shift(70, 71, d1, 2 * dw + dh);
    c[72] = line(left - L / 10, mid);
    c[73] = line(c[65][1], back);

    // Preserve the individual split creases of this caliper.
    const anchors = [0, 1, 2, 9, 18, 27, 29, 31, 55, 67, 69, 72];
    function move(u: number, v: number) {
        for (const k of anchors) {
            if (Math.abs(u - a[k][1]) + Math.abs(v - a[k][2]) < 0.001) return c[k].slice(1);
        }
        const mx = u < a[1][1] + l / 2 ? dg : u < a[2][1] + w / 4 ? d1 : u < a[18][1] - l / 2 ? d2 : u < a[18][1] + w / 4 ? d3 : d4;
        const my = v < top / 2 ? 0 : v < a[1][2] + h / 2 ? dw : v < a[28][2] + w / 2 ? dw + dh : v < a[32][2] + h / 2 ? 2 * dw + dh : 2 * (dw + dh);
        return [u + mx, v + my];
    }
    const scores = folds.map(([x0, y0, x1, y1]) => [...move(x0, y0), ...move(x1, y1)]);
    const edge = (i: number) => corner(c[i - 1], c[i], c[i + 1], b);
    const bleed = e.map((p) => p.slice());
    const set = (i: number, j: number, u: number, v: number) => {
        for (; i <= j; i++) bleed[i] = translate(e[i], u, v);
    };
    set(0, 0, 0, dw + chamfer);
    set(1, 1, dg, dw);
    set(2, 2, d1, dw);
    bleed[3] = edge(3);
    bleed[4] = corner(c[3], c[4], line(c[4][1] + lean, c[4][2] - 1), b);
    bleed[5] = line(c[4][1] - b * Math.cos(13 * rad), c[4][2] - b * Math.sin(13 * rad));
    bleed.splice(6, 2, ...expandArc(c[5], b));
    bleed[8] = translate(c[6], 0, -b);
    bleed.splice(9, 2, ...expandArc(c[7], b, inner - b));
    set(11, 15, d2, 0);
    set(16, 20, d3, 0);
    bleed.splice(21, 3, ...expandArc(c[23], b, right + b));
    bleed[24] = translate(c[24], 0, -b);
    bleed.splice(25, 2, ...expandArc(c[25], b));
    set(27, 28, d4, dw);
    for (let i = 28; i <= 34; i++) bleed[i + 1] = edge(i);
    bleed[36] = line(c[35][1] + b * Math.cos(theta), c[35][2] + b * Math.sin(theta));
    bleed.splice(37, 2, ...expandArc(c[36], b));
    bleed[39] = translate(c[37], 0, b);
    bleed.splice(40, 2, ...expandArc(c[38], b));
    set(42, 44, d3, 2 * (dw + dh));
    set(45, 47, d2, 2 * (dw + dh));
    bleed[48] = line(earL + b * Math.cos(13 * rad), c[45][2] + b * Math.sin(13 * rad));
    bleed.splice(49, 2, ...expandArc(c[46], b));
    bleed[51] = translate(c[47], 0, b);
    bleed.splice(52, 2, ...expandArc(c[48], b));
    bleed[54] = corner(line(outerL, bottom + rise), c[49], c[50], b);
    set(55, 55, d1, 2 * (dw + dh));
    set(56, 56, dg, 2 * (dw + dh));
    set(57, 57, 0, 2 * (dw + dh) - chamfer);
    set(58, 58, 0, 2 * dw + dh + chamfer);
    for (let i = 54; i <= 56; i++) bleed[i + 5] = edge(i);
    set(62, 62, 0, dw + dh - chamfer);
    set(63, 64, 0, dw + chamfer);
    if (noRelief) {
        c.splice(20, 1);
        c.splice(10, 1);
    }
    return { cut: c, folds: scores, bleed };
}
