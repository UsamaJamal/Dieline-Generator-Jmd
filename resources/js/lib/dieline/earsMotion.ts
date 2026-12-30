// 161013 double-ears-lid-base, die-cut mm, default flaps. The lid's
// wall is 2 mm deeper, and the two flat blanks are separated by 20 mm.
// The ear reaches are driven by each floor width, radii by its wall depth.
// Preserve the measured caliper-specific inner slit tangencies.
type Profile = { size: number[]; bounds: number[]; cut: number[][]; folds: number[][]; bleed: number[][] };
type Point = [number, number];
type Quad = [Point, Point, Point];

const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function prefix([a, b, c]: Quad, t: number): Quad {
    const p = lerp(a, b, t);
    return [a, p, lerp(p, lerp(b, c, t), t)];
}

// Each 90-degree outer offset comprises two tangent quadratic segments.
// Trim the segments at the side wall and at the adjacent ear, where the
// intersection can cross the 45-degree boundary as the radius changes.
function quarter(x: number, y: number, r: number, dir: number): Quad[] {
    const s = Math.SQRT1_2 * r,
        k = (Math.SQRT2 - 1) * r;
    const m: Point = [x - s, y + dir * s];
    return [
        [[x - r, y], [x - r, y + dir * k], m],
        [m, [x - k, y + dir * r], [x, y + dir * r]],
    ];
}
function bisect(left: number, right: number, test: (v: number) => boolean) {
    for (let n = 0; n < 36; n++) {
        const m = (left + right) / 2;
        if (test(m)) left = m;
        else right = m;
    }
    return (left + right) / 2;
}
function trim(arcs: Quad[], y: number, dir: number) {
    const i = (y - arcs[0][2][1]) * dir > 0 ? 1 : 0;
    const t = bisect(0, 1, (v) => (prefix(arcs[i], v)[2][1] - y) * dir < 0);
    return [...arcs.slice(0, i), prefix(arcs[i], t)];
}

function quadrant(H: number, W: number, top: number, r: number, t: number, b: number, inset: number) {
    const cx = 20 + 2 * H - Math.round(W / 3) + r;
    const outer = r + b;
    const low = trim(quarter(cx, top - 3 - r, outer, 1), top - b, 1);
    const inner = quarter(cx, top - H + t + r, outer, -1);
    const upper = quarter(cx + t, top - H - 3 - r, outer, 1);
    const join = bisect(inner[1][2][1], upper[1][2][1], (v) => trim(inner, v, -1).at(-1)![2][0] > trim(upper, v, 1).at(-1)![2][0]);
    const end = quarter(cx + t, top - 2 * H + t + r, outer, -1);
    const tabX = 20 + 2 * H - t + inset - b * Math.tan((35 * Math.PI) / 180);
    const tabY = top - 2 * H + t - b;
    // A segment is [end x, end y] or [end x, end y, control x, control y].
    const path: number[][] = [
        [-b, top + Math.min(1, 2 * t) + 20 - b * (Math.SQRT2 - 1)],
        [20 - b, top + Math.min(1, 2 * t) - b * (Math.SQRT2 - 1)],
        [20 - b, top - b],
        low[0][2],
    ];
    function add(arcs: Quad[], reverse = false) {
        if (reverse) arcs.reverse();
        for (const [a, p, c] of arcs) path.push([...(reverse ? a : c), ...p]);
    }
    add(low, true);
    path.push(inner[0][0]);
    add(trim(inner, join, -1));
    add(trim(upper, join, 1), true);
    path.push(end[0][0]);
    add(end);
    path.push([tabX, tabY], [tabX + 20 * Math.tan(Math.PI / 9), tabY - 20]);
    return path;
}

export function earsMotion(profile: Profile, [L, W, H]: number[], [width, height]: number[], t: number, b: number) {
    const [l, w, h] = profile.size,
        [oldWidth, oldHeight] = profile.bounds;
    const tray = (a: number, d: number) => a + 2 * (20 + 2 * d - t);
    const first = tray(l, h),
        next = tray(L, H);
    if (
        profile.cut.length !== 156 ||
        profile.folds.length !== 41 ||
        b !== 5 ||
        Math.abs(width - next - 20 - tray(L + 5, H + 2)) > 0.001 ||
        Math.abs(height - W - 5 - 2 * (20 + 2 * (H + 2) - t)) > 0.001 ||
        Math.round((W + 5) / 3) > 2 * H ||
        H < 30 ||
        t > 0.8
    )
        return;
    const dh = H - h;
    const change = (x: number, y: number, fold = false) => {
        const lid = x > first + 10;
        if (fold && x > first && x < first + 20) return [x + next - first, y + (height - oldHeight) / 2];
        const origin = lid ? first + 20 : 0,
            right = lid ? oldWidth : first;
        const fromRight = x > (origin + right) / 2,
            below = y > oldHeight / 2;
        const u = fromRight ? right - x : x - origin,
            v = below ? oldHeight - y : y;
        const wall = h + (lid ? 2 : 0),
            panel = w + (lid ? 5 : 0);
        const edge = 20 + 2 * wall,
            top = (oldHeight - panel) / 2;
        const reach = Math.round(panel / 3),
            radius = Math.round(wall / 7);
        let du = u < 20 + wall / 2 ? 0 : u < 20 + wall * 1.5 ? dh : 2 * dh;
        let dv = v > top - wall / 2 ? 2 * dh : v > top - wall * 1.5 ? dh : 0;
        // Mirroring decimal stock coordinates can shift the fixed 20 mm
        // side return by a few ulps. Identify the ear by its own tip and
        // corner centre instead of testing which side of the return it lies on.
        if (!fold && u >= edge - reach - 0.001 && u <= edge - reach + t + radius + 0.001) {
            const dr = Math.round((wall + dh) / 7) - radius;
            const outer = v < top - wall;
            const edgeX = edge - reach + (outer ? t : 0);
            du = 2 * dh + reach - Math.round((W + (lid ? 5 : 0)) / 3);
            if (u > edgeX + radius / 2) du += dr;
            const d = top - (outer ? wall : 0) - v;
            if (Math.abs(d - 3 - radius) < 0.01) dv -= dr;
            if (Math.abs(d - wall + t + radius) < 0.01) dv += dr;
        }
        return [fromRight ? (lid ? width : next) - u - du : (lid ? next + 20 : 0) + u + du, below ? height - v - dv : v + dv];
    };
    const cut = profile.cut.map((c) => {
        const [kind, x, y, r] = c;
        if (kind !== 2) return [kind, ...change(x, y)];
        const wall = h + (x > first + 10 ? 2 : 0);
        const radius = r > 1 ? Math.round((wall + dh) / 7) : r;
        return [kind, ...change(x, y), radius, radius, ...c.slice(5, -2), ...change(c[c.length - 2], c[c.length - 1])];
    });
    const folds = profile.folds.map(([x, y, u, v]) => [...change(x, y, true), ...change(u, v, true)]);
    const bleed: number[][] = [];
    for (const lid of [false, true]) {
        const start = lid ? next + 20 : 0,
            end = lid ? width : next;
        const wall = H + (lid ? 2 : 0),
            panel = W + (lid ? 5 : 0);
        const inset = profile.cut[lid ? 94 : 16][1] - profile.folds[lid ? 20 : 0][0];
        const q = quadrant(wall, panel, (height - panel) / 2, Math.round(wall / 7), t, b, inset);
        for (const [mx, my] of [
            [false, false],
            [true, false],
            [true, true],
            [false, true],
        ]) {
            const flip = mx !== my;
            const map = (x: number, y: number) => [mx ? end - x : start + x, my ? height - y : y];
            for (let n = 0; n < q.length; n++) {
                const i = flip ? q.length - 1 - n : n;
                const [x, y] = q[i];
                const control = q[flip ? i + 1 : i];
                if (n && control.length === 4) bleed.push([3, ...map(control[2], control[3]), ...map(x, y)]);
                else bleed.push([!n && !mx && !my ? 0 : 1, ...map(x, y)]);
            }
        }
        bleed.push([1, start + q[0][0], q[0][1]]);
    }
    return { cut, folds, bleed };
}
