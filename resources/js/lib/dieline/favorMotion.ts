// 112100 Barbie favor carton, manufacture dimensions, mm.
// Rebuild the default cut, scoring and offset curves as one construction.
// Slit relief and handle depth are measured against the same stock.
type Profile = { size: number[]; bounds: number[]; cut: number[][]; folds: number[][]; bleed: number[][] };
type P = [number, number];
const rad = Math.PI / 180;
const polar = (x: number, y: number, r: number, a: number): P => [x + r * Math.cos(a * rad), y + r * Math.sin(a * rad)];
const mix = (a: P, b: P, u: number): P => [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])];

// Offset a circle as tangent quadratic segments. Parameter intervals of
// a rational conic are not generally equal angular intervals.
function curve(path: number[][], x: number, y: number, r: number, start: number, sweep: number, n = 2, clip?: number) {
    const angle = (u: number) => start + (2 * Math.atan2(u * Math.sin((sweep * rad) / 2), 1 - u + u * Math.cos((sweep * rad) / 2))) / rad;
    for (let i = 0; i < n; i++) {
        const a = angle(i / n),
            z = angle((i + 1) / n);
        let p = polar(x, y, r, a),
            q = polar(x, y, r / Math.cos(((z - a) * rad) / 2), (a + z) / 2),
            v = polar(x, y, r, z);
        if (clip !== undefined && (p[1] > clip || v[1] > clip)) {
            const trimStart = p[1] > clip;
            let lo = 0,
                hi = 1;
            for (let j = 0; j < 32; j++) {
                const u = (lo + hi) / 2;
                if (mix(mix(p, q, u), mix(q, v, u), u)[1] > clip === trimStart) lo = u;
                else hi = u;
            }
            const first = mix(p, q, lo),
                last = mix(q, v, lo),
                end = mix(first, last, lo);
            if (trimStart) {
                p = end;
                q = last;
            } else {
                q = first;
                v = end;
            }
        }
        if (!i) path.push([1, ...p]);
        path.push([3, ...q, ...v]);
    }
}

// Intersection of two parallel-offset straight segments in cutting order.
function join(a: P, v: P, c: P, b: number): P {
    const normal = ([x, y]: P, [u, w]: P): P => {
        const d = Math.hypot(u - x, w - y);
        return [(w - y) / d, (x - u) / d];
    };
    const n = normal(a, v),
        m = normal(v, c);
    const d = b / (1 + n[0] * m[0] + n[1] * m[1]);
    return [v[0] + d * (n[0] + m[0]), v[1] + d * (n[1] + m[1])];
}

export function favorMotion(profile: Profile, [L, W, H]: number[], [width, height]: number[], thickness: number, b: number) {
    if ((thickness > 0.55 ? b !== 5 : b !== 3) || profile.cut.length !== 99 || W < 75 || L < W || L > 3 * W || H < 100) return;
    const [l, w] = profile.size;
    const cut: number[][] = [],
        bleed: number[][] = [],
        folds: number[][] = [];
    const line = (x: number, y: number) => cut.push([1, x, y]);
    const arc = (x: number, y: number, r: number, a: number, s: number) => cut.push([2, x, y, r, r, a, s, 0, ...polar(x, y, r, a + s)]);
    // Use measured stock relief: both N and F boards use a 1 mm
    // top relief, although their nominal physical thickness differs.
    const t = profile.cut[7][3],
        trim = w - profile.folds[2][0];
    const X = W - trim,
        Y = X + L,
        Z = Y + W,
        E = Z + L;
    const bottom = L + H;
    const R = Math.round(0.375 * L),
        inside = Math.round(R * 0.8);
    const handle = L - W / 2 + (profile.cut[9][2] - l + w / 2);
    const roof = L - t,
        corner = Math.round(W / 10);
    const slope = (Math.ceil(W / 2) / 2 - trim / 2) / roof;
    const sec = Math.hypot(1, slope),
        A = Math.atan(slope) / rad;
    const inset = t * sec;
    const center = (roof - corner) * slope + corner * sec;
    const reliefAngle = Math.atan2(3, 4) / rad;
    cut.push([0, 0, roof]);
    bleed.push([0, -b / sec, roof - (b * slope) / sec]);
    for (const [left, right, c] of [
        [0, X, X + L / 2],
        [Y, Z, Z + L / 2],
    ]) {
        const lo = left ? left + inset : 0,
            hi = right - inset;
        if (left) {
            arc(left, roof, t, 180, -90);
            arc(left, roof, t, 90, A - 90);
            line(lo, roof);
        }
        line(...polar(lo + center, corner, corner, A - 180));
        arc(lo + center, corner, corner, A - 180, 90 - A);
        line(hi - center, 0);
        arc(hi - center, corner, corner, -90, 90 - A);
        line(hi, roof);
        line(...polar(right, roof, t, 180 - A));
        arc(right, roof, t, 180 - A, A - 90);
        arc(right, roof, t, 90, -90);
        line(right + t, handle);
        line(c - R + 1, handle);
        arc(c - R, handle, 1, 0, -90);
        arc(c, handle - 1, R, 180, 180);
        arc(c + R, handle, 1, -90, -90);
        line(right + L - t, handle);
        line(right + L - t, roof);
        folds.push([lo, roof, hi, roof], [c - R + 1, handle, c - inside, handle], [c + inside, handle, c + R - 1, handle]);
        const low = (b * (sec + 1) - t - inset) / slope;
        if (left) bleed.push([1, lo + (roof - handle + b) * slope - b * sec, handle - b]);
        if (left && roof - low > handle - b) {
            bleed.pop();
            bleed.push([1, left - t + b, handle - b], [1, left - t + b, roof - low]);
        }
        curve(bleed, lo + center, corner, corner + b, A - 180, 90 - A);
        curve(bleed, hi - center, corner, corner + b, -90, 90 - A);
        if (roof - low > handle - b) bleed.push([1, right + t - b, roof - low], [1, right + t - b, handle - b]);
        else bleed.push([1, hi - (roof - handle + b) * slope + b * sec, handle - b]);
        // The bleed renderer computes the SVG arc centre after projecting
        // both endpoints to a single-precision unit circle. An almost
        // diametric chord can move the centre even for integer endpoints.
        const f = Math.fround,
            scale = f(1 / R);
        const half = Math.min(1, (f((c + R) * scale) - f((c - R) * scale)) / 2);
        const rise = Math.sqrt(1 - half * half);
        const angle = Math.asin(rise) / rad;
        for (const a of [180 + angle, 270]) curve(bleed, c, handle - 1 + R * rise, R + b, a, 90 - angle, R + b > 75 ? 4 : 2, handle - b);
    }
    const glue = width - E,
        taper = glue * Math.tan(15 * rad);
    arc(E, roof, t, 180, -90);
    line(width, L + taper);
    line(width, bottom - 0.2 - taper);
    line(E, bottom - 0.2);
    bleed.push([1, E - t + b, handle - b], [1, E - t + b, L - b], [1, E + b, L - b], [1, E + b, bottom - 0.2 + b]);
    const score = [0, X, Y, Z, E];
    for (let i = 1; i < score.length; i++) {
        const x = score[i];
        folds.push([x, L, x, bottom - 0.2], [x - 0.4, bottom, i === 1 ? 0 : score[i - 1] + 0.4, bottom]);
        if (i % 2 === 0) folds.push([score[i - 1], L, x, L]);
    }
    const depth = height - bottom;
    const notch = Math.max(Math.round(L / 3), Math.round(L - W));
    const twin = notch > W;
    const span = twin ? Math.round(notch / 3) : notch;
    const neck = twin ? (notch - t) / 3 : notch - t;
    const r = Math.min(6, Math.round(W / 16));
    const step = bottom + W / 2;
    const sc = bottom + Math.min(Math.round(W) / 2, Math.round((2 * L) / 3) / 2);
    const side = bottom + Math.min(depth, sc - bottom + Math.ceil((0.4 * L) / 3));
    const offset = ((side - sc - r) * Math.sin(15 * rad) - r) / Math.cos(15 * rad);
    const u = Z + L / 2;
    const right = u + (notch - t) / 2,
        left = u - (notch - t) / 2;
    const shoulder: P = [right, step],
        base: P = [E - 0.4, bottom];
    arc(E, bottom + 0.3, 0.5, -90, reliefAngle - 90);
    const kick = join([E, bottom - 0.2], base, shoulder, b);
    const grad = (right - base[0]) / (step - bottom);
    bleed.push([1, kick[0] + grad * (bottom - 0.2 + b - kick[1]), bottom - 0.2 + b]);
    bleed.push([1, ...join(base, shoulder, [right, height], b)]);
    for (const x of twin ? [right, left + neck] : [right]) {
        line(x, step);
        line(x, height - r);
        arc(x - r, height - r, r, 0, 90);
        line(x - neck + r, height);
        arc(x - neck + r, height - r, r, 90, 90);
        line(x - neck, step);
        curve(bleed, x - r, height - r, r + b, 0, 90);
        curve(bleed, x - neck + r, height - r, r + b, 90, 90);
        if (twin && x === right) bleed.push([1, x - neck - b, step + b], [1, left + neck + b, step + b]);
    }
    line(Z + 0.4, bottom);
    arc(Z, bottom + 0.3, 0.5, -reliefAngle, 2 * reliefAngle - 180);
    const next: P = [Z + 0.4, bottom];
    bleed.push([1, ...join([left, height], [left, step], next, b)]);
    const backSlope = (step - bottom) / (left - next[0]);
    bleed.push([1, Z - 0.4 + b, bottom + (b - 0.8) * backSlope + b * Math.hypot(1, backSlope)]);
    const mid = Y + W / 2 - 0.4;
    line(Z - 0.4, side);
    line(mid - offset, side);
    arc(mid - offset, side - r, r, 90, 105);
    line(mid, sc);
    line(Y + 0.4, bottom);
    arc(Y, bottom + 0.3, 0.5, -reliefAngle, reliefAngle - 180);
    line(Y - 0.5, height);
    bleed.push([1, Z - 0.4 + b, side + b]);
    curve(bleed, mid - offset, side - r, r + b, 90, 105);
    const q: P = [Y + 0.4, bottom],
        s: P = [mid, sc];
    bleed.push([1, ...join([mid - 1, sc + 1 / Math.tan(15 * rad)], s, q, b)]);
    const sideSlope = (sc - bottom) / (mid - q[0]);
    bleed.push([1, Y - 0.5 + b, bottom + (b - 0.9) * sideSlope + b * Math.hypot(1, sideSlope)], [1, Y - 0.5 + b, height + b]);
    const cx = X + L / 2;
    for (const x of twin ? [cx + notch / 2, cx - notch / 2 + span] : [cx + notch / 2]) {
        line(x + r, height);
        arc(x + r, height - r, r, 90, 90);
        line(x, step);
        line(x - span, step);
        line(x - span, height - r);
        arc(x - span - r, height - r, r, 0, 90);
        curve(bleed, x + r, height - r, r + b, 90, 90);
        bleed.push([1, x - b, step + b], [1, x - span + b, step + b]);
        curve(bleed, x - span - r, height - r, r + b, 0, 90);
    }
    line(X + 0.5, height);
    line(X + 0.5, bottom + 0.3);
    arc(X, bottom + 0.3, 0.5, 0, reliefAngle - 180);
    const tip = X - W / 2;
    line(tip, sc);
    line(...polar(tip + offset, side - r, r, -15));
    arc(tip + offset, side - r, r, -15, 105);
    line(0, side);
    line(0, roof);
    const top: P = [X - 0.4, bottom],
        a: P = [tip, sc],
        m = (sc - bottom) / (top[0] - tip);
    bleed.push(
        [1, X + 0.5 - b, height + b],
        [1, X + 0.5 - b, bottom + (b - 0.9) * m + b * Math.hypot(1, m)],
        [1, ...join(top, a, [tip + 1, sc + 1 / Math.tan(15 * rad)], b)],
    );
    curve(bleed, tip + offset, side - r, r + b, -15, 105);
    bleed.push([1, -b, side + b], [1, -b, roof - (b * slope) / (1 + sec)], [1, ...bleed[0].slice(1)]);
    for (const c of [cx, u]) {
        cut.push([0, c - inside, handle]);
        arc(c, handle, inside, 180, 180);
        line(c - inside, handle);
    }
    const rw = Math.floor((L - 30) / 15);
    const wx = X + 15,
        ex = Y - 15,
        wy = L + 20,
        ey = bottom - 20;
    cut.push([0, wx, wy + rw]);
    arc(wx + rw, wy + rw, rw, 180, 90);
    line(ex - rw, wy);
    arc(ex - rw, wy + rw, rw, -90, 90);
    line(ex, ey - rw);
    arc(ex - rw, ey - rw, rw, 0, 90);
    line(wx + rw, ey);
    arc(wx + rw, ey - rw, rw, 90, 90);
    line(wx, wy + rw);
    const sr = profile.cut[90][3],
        y2 = L - Math.floor((L - 2 * R) / 2) + 0.5 - sr,
        y1 = y2 - 2 * R - 0.5 + 2 * sr;
    for (const c of [X / 2, Y + W / 2]) {
        cut.push([0, c - sr, y1]);
        arc(c, y1, sr, 180, 180);
        line(c + sr, y2);
        arc(c, y2, sr, 0, 180);
        line(c - sr, y1);
    }
    return { cut, bleed, folds };
}
