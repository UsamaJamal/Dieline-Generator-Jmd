// Pacdora 156410 die-cut mm. One half of the tray, mirrored around
// the closure centre. Keep the two buckle tangencies independent.
import { traceSection } from './sectionPath';
type P = number[];
type Line = P[];
type Drawing = { size: P; bounds: P; cut: Line; bleed: Line; folds: Line };
const rad = Math.PI / 180;
function sample(cmd: Line) {
    const out: Line = [];
    traceSection(cmd, (x, y) => out.push([x, y]), 0.00008);
    return out;
}
function arc(x: number, y: number, r: number, start: number, end: number, offset = false, ry = r) {
    const at = (a: number) => [x + r * Math.cos(a * rad), y + ry * Math.sin(a * rad)];
    const path = [[0, ...at(start)]];
    if (!offset) path.push([2, x, y, r, ry, start, end - start, 0, ...at(end)]);
    else {
        // Offset curves use tangent quadratics, at most 45 degrees each.
        const n = Math.ceil(Math.abs(end - start) / 45);
        const step = (end - start) / n;
        for (let i = 1; i <= n; i++) {
            const a = start + i * step,
                c = (a - step / 2) * rad,
                k = Math.cos((step * rad) / 2);
            path.push([3, x + (r * Math.cos(c)) / k, y + (ry * Math.sin(c)) / k, ...at(a)]);
        }
    }
    return sample(path);
}
// Trim offset curves where adjacent flaps overlap. Segment interpolation
// follows the same chord error as the editor's flat path.
function join(a: Line, b: Line) {
    for (let i = 0; i < a.length - 1; i++) {
        const [x, y] = a[i],
            u = a[i + 1][0] - x,
            v = a[i + 1][1] - y;
        for (let j = 0; j < b.length - 1; j++) {
            const [p, q] = b[j],
                s = b[j + 1][0] - p,
                t = b[j + 1][1] - q;
            const d = u * t - v * s;
            if (Math.abs(d) < 1e-12) continue;
            const m = ((p - x) * t - (q - y) * s) / d,
                n = ((p - x) * v - (q - y) * u) / d;
            if (m >= 0 && m <= 1 && n >= 0 && n <= 1) return [...a.slice(0, i + 1), [x + u * m, y + v * m], ...b.slice(j + 1)];
        }
    }
    return [...a, ...b];
}
export function buckleMotion(p: Drawing, [L, W, H]: P, [width, height]: P, t: number, b: number) {
    const [l, w, h] = p.size,
        dw = W - w,
        dh = H - h,
        dc = (width - p.bounds[0]) / 2;
    const flute = t === 3;
    const score = flute ? t : 0.5,
        extra = p.cut.length === 124;
    if (
        ((t < 0.26 || t > 0.5) && !flute) ||
        b !== 5 ||
        W < 115 ||
        W > 155 ||
        H < 74 ||
        H > 100 ||
        L < 150 ||
        p.folds.length !== 19 ||
        (!extra && (flute || p.cut.length !== 122))
    )
        return;
    const X = p.folds[0][0] + 2 * dh,
        A = p.folds[0][1] + dw + dh,
        B = A + W;
    const Y = B + H - t,
        R = flute ? 10 : 5,
        outer = H - t;
    const ledge = flute ? p.cut[109][1] + Math.floor(H / 4) - Math.floor(h / 4) : Math.ceil(H / 4 - 0.5) + 1;
    const tail = height - (flute ? Math.floor(H / 4) : ledge) + 1;

    const wing = X + 2 * score,
        wr = Math.round(W / 10),
        wx = wing - Math.round(W / 4);
    const a = 20 * rad;
    const upper = 29 + (wing - wx) * Math.tan(a) + wr * Math.tan(35 * rad);
    const fillet = Math.min(t, 1),
        cy = 25 + W - score - fillet;
    const lower = cy - fillet / Math.cos(a) - (wing - fillet - wx) * Math.tan(a) - wr * Math.tan(35 * rad);
    const hinge = 25 + W + score;
    const tab = Math.round(W * 0.2);
    // The paper clearance is shared by the tab edge and both hook centres.
    const clearance = flute ? 2 : p.folds[0][0] - w / 2 - Math.round(w * 0.2) - p.cut[7][1];
    const left = X - W / 2 - tab - clearance,
        rx = left + tab;
    // Apply the flute half-score before rounding. At W120, B-flute reaches 47 mm.
    const tip = X - Math.round(0.375 * W + (flute ? score / 2 : 0));
    const small = flute ? Math.min(5, Math.floor(H / 16)) : 5,
        large = Math.round(0.05 * W);
    const trans = (cmd: Line, dx: number, dy = 0) => sample(cmd).map(([x, y]) => [x + dx, y + dy]);
    const cap = p.cut.slice(extra ? 27 : 26, extra ? 31 : 30);
    const slot = p.bleed.findIndex(
        (c) => c[0] === 1 && Math.abs(c[2] - (25 - score - b)) < 0.001 && c[1] > p.bounds[0] / 2 - 40 && c[1] < p.bounds[0] / 2,
    );
    if (slot < 0) return;
    // The top latch has fixed pitch. Its bleed can be stored in either direction.
    const capBleed =
        p.bleed[slot + 1][0] === 1 && p.bleed[slot + 1][2] < 10
            ? trans(p.bleed.slice(slot, slot + 4), dc)
            : trans(p.bleed.slice(slot - 3, slot + 1), dc).reverse();
    function half(back: boolean, d: number) {
        const bleed = d > 0,
            base = back ? B : A,
            root = back ? B + score : hinge;
        const mid = (back ? B : hinge - 2 * score) + H / 2 - clearance;
        const shoulder = mid - (Math.floor(H / 4) - small - (flute ? 5 : t));
        const angle = Math.atan2(root - mid, tip - rx - t) + Math.acos(t / Math.hypot(root - mid, tip - rx - t));
        const y = back ? Y : A - score,
            dir = back ? 1 : -1;
        const corner = arc(left + large, y - large, large + d, 90, 180, bleed);
        const ear = arc(left + small, shoulder, small + d, 180, 270, bleed);
        const hook = arc(rx - small, shoulder, small + d, -90, 0, bleed);
        const sideY = back ? B - score - R + d : A + score - d;
        const edge: Line = [[-d, sideY]];
        if (back) edge.push([ledge - d, sideY], [ledge - d, B - score + d]);
        const bevel = d * (Math.SQRT2 - 1);
        edge.push([outer - score - bevel, base + dir * (d - score)], [outer - bevel, base + dir * d]);
        const round = arc(outer, base - dir * R, R + d, dir * 90, 0, bleed);
        const inside = arc(X, base - dir * R, R - score, 180, 180 - dir * 90, false, R);
        let path: Line;
        if (!bleed) {
            path = [
                ...edge,
                ...round,
                ...inside,
                [X, back ? root : y],
                ...corner,
                ...ear,
                ...hook,
                ...arc(rx + t, mid, t, 180, 90),
                ...arc(rx + t, mid, t, 90, angle / rad),
                [tip, root],
            ];
            if (back) path.push(...path.splice(edge.length + round.length + inside.length + 1).reverse());
        } else {
            const rimY = base - dir * (R - d);
            const rim = join(
                [...edge, ...round],
                [
                    [outer, rimY],
                    [X, rimY],
                ],
            );
            const slope = Math.tan(angle);
            const endX = tip + d * (slope - 1 / Math.cos(angle));
            const diagonal = [
                [endX - (mid - root + d) * slope, mid],
                [endX, root - d],
            ];
            const lip = join(hook, diagonal);
            if (back) {
                // Corrugated trays retain a short inner return between scores.
                if (flute) {
                    const neck = p.bleed.slice(89, 91);
                    rim.splice(rim.length - 1, 1, ...trans(neck, 2 * dh, 2 * dw + dh).reverse());
                } else lip[lip.length - 1] = [endX - (B - root + d) * slope, B];
                path = [...rim.slice(0, flute ? rim.length : rim.length - 1), ...lip.reverse(), ...ear.reverse(), ...corner.reverse()];
            } else path = [...join(rim, corner), ...ear, ...lip];
        }
        if (back) {
            const inset = flute ? X + 4 : p.cut[extra ? 90 : 88][1] + 2 * dh;
            path.push([inset - d, Y + d], [inset - d, tail - d], [inset - score - d, tail - d], [inset - score - d, height + d]);
        } else {
            if (!bleed)
                path.push(
                    [X, hinge],
                    ...arc(X + score, 25 + W, score, 180, 270),
                    ...arc(wing - fillet, cy, fillet, 90, 0),
                    ...arc(wing - fillet, cy, fillet, 0, -70),
                );
            else if (flute) path.push(...trans(p.bleed.slice(10, 12), 2 * dh, dw));
            else path.push([extra ? p.bleed[82][1] + 2 * dh : wing - 23.273, hinge - b]);
            path.push(
                ...arc(wx + wr, lower, wr + d, 110, 180, bleed),
                ...arc(wx + wr, upper, wr + d, 180, 250, bleed),
                [wing - d, 29 - d * Math.tan(35 * rad)],
                [wing - d, 25 - score - d],
                ...(bleed ? capBleed : trans(cap, dc)),
            );
        }
        return path;
    }
    const contour = (d: number) => {
        const front = half(false, d),
            rear = half(true, d);
        const mirror = (q: Line) => q.map(([x, y]) => [width - x, y]).reverse();
        return [...front, ...mirror(front), ...mirror(rear).reverse(), ...rear.reverse(), front[0]].map((v, i) => [i ? 1 : 0, ...v]);
    };
    const cut = contour(0);
    for (const c of p.cut.slice(-9)) {
        const move = c.slice();
        for (const n of c[0] === 2 ? [1, 8] : [1]) {
            move[n] += dc;
            if (c[n + 1] > p.bounds[1] / 2) move[n + 1] += 2 * dw + 2 * dh;
        }
        cut.push(move);
    }
    const folds = p.folds.map((f) =>
        f.map((v, j) => {
            if (j % 2 === 0) {
                const u = Math.min(v, p.bounds[0] - v);
                const delta = u < h + 15 ? dh : u < h * 2 + 35 ? 2 * dh : dc;
                return v + (v > p.bounds[0] / 2 ? 2 * dc - delta : delta);
            }
            return (
                v +
                (v < 40 ? 0 : v < 25 + w + h / 2 ? dw : v < 25 + w + h + w / 2 ? dw + dh : v < 25 + 2 * w + 1.5 * h ? 2 * dw + dh : 2 * dw + 2 * dh)
            );
        }),
    );
    return { cut, bleed: contour(b), folds };
}
