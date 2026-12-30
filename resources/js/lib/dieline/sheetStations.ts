// Manufacture mm. Each array locates structural boundaries, in sheet order.
// A station is a reference for motion, not an extra score or a cutting line.
// Retain stock-specific offsets (scores, hinge gaps, slit widths and bleed)
// relative to the moving walls instead of scaling the whole sheet.
export function stations(id: string, [l, w, h]: number[], [x, y]: number[], t: number) {
    switch (id) {
        case '112100':
            return [
                [0, w - t, w + l - t, 2 * w + l - t, 2 * (w + l) - t, x],
                [0, l - w / 2, l, l + h, y],
            ];
        case '150040':
            return [
                [0, h - t, h + w - t, 2 * h + w - t, x - h + t, x],
                [0, h, (y - l) / 2, (y + l) / 2, y - h, y],
            ];
        case '150120': {
            const tray = x - Math.round((2 * l) / 3) - 20;
            const side = (tray - l) / 2;
            const tuck = y - 2 * (h + w);
            return [
                [0, side - h, side, side + l, tray - side + h, tray, tray + 20, x],
                [0, tuck, tuck + w, tuck + w + h, y - h, y],
            ];
        }
        case '156004': {
            const side = (x - l) / 2;
            const tuck = y - 3 * w - 2 * h;
            return [
                [0, side, side + l, x],
                [0, tuck, tuck + w, tuck + w + h, y - h - w, y - w, y],
            ];
        }
        case '156200': {
            const side = (x - l) / 2;
            const tab = y - 2 * w - 4 * h;
            return [
                [0, side - h, side, side + l, x - side + h, x],
                [0, tab, tab + h, tab + h + w, y - w - 2 * h, y - 2 * h, y - h, y],
            ];
        }
        case '156410': {
            const side = (x - l) / 2;
            return [
                [0, side - h, side, side + l, x - side + h, x],
                [0, 25, 25 + w - t, 25 + w + h - t, 25 + 2 * w + h - t, 25 + 2 * w + 2 * h - t, y],
            ];
        }
        case '157080': {
            // The API packs the tray to the left of the sleeve.
            const wing = h + 10 - t,
                tray = l + 2 * wing,
                lid = 13 + Math.hypot(w, h);
            return [
                [0, wing, wing + l, tray, x - 0.6 * l, x],
                [0, 13, lid, lid + w, lid + w + h, y - h - w, y - h, y],
            ];
        }
        case '161013': {
            const a = 20 + 2 * h - t,
                b = x - (20 + 2 * (h + 2) - t);
            return [
                [0, a - h, a, a + l, a + l + h, b - l - 5 - h - 2, b - l - 5, b, b + h + 2, x],
                [0, (y - w) / 2 - h, (y - w) / 2, (y + w) / 2, (y + w) / 2 + h, y],
            ];
        }
        case '188260': {
            const glue = x - 2 * l - w + Math.min(t, 1) + (t <= 0.55 ? 0.5 + t : Math.min(2, 1 + t));
            const lid = 25 + w;
            return [
                [0, glue, glue + l, glue + l + w / 2, glue + 2 * l + w / 2, x],
                [0, 25, lid, lid + h, lid + h + w, lid + 2 * h + w, y],
            ];
        }
    }
}

// Translate the two shoulders of each panel rigidly. Stretch only the free
// span. Keeping both shoulders disjoint makes the mapping monotone on resize.
export function stationMap(from: number[], to: number[]) {
    if (from.length !== to.length || from.some((v, i) => !Number.isFinite(v + to[i]) || (i > 0 && (v <= from[i - 1] || to[i] <= to[i - 1])))) return;
    const last = from.length - 1;
    const margins = from.slice(1).map((v, i) => Math.min(30, 0.32 * Math.min(v - from[i], to[i + 1] - to[i])));
    return (v: number) => {
        if (v <= 0) return v;
        if (v >= from[last]) return v + to[last] - from[last];
        let i = 0;
        while (from[i + 1] < v) i++;
        const span = from[i + 1] - from[i];
        const fraction = Math.max(0, Math.min(1, (v - from[i] - margins[i]) / (span - 2 * margins[i])));
        return v + to[i] - from[i] + fraction * (to[i + 1] - to[i] - span);
    };
}

// In these two families each group of features moves rigidly. The slot
// pitch and the flap reaches round independently of the wall positions.
export function featureMotion(id: string, [l, w, h]: number[], [width, height]: number[], [L, W, H]: number[], [sheetW, sheetH]: number[]) {
    const dx = L - l,
        dy = W - w,
        dz = H - h;
    const corner = Math.round(0.4 * W) - Math.round(0.4 * w);
    if (id === '150120' && dz === 0 && Math.min(l, L) >= 300 && Math.min(w, W) > 175) {
        const band = Math.round((2 * l) / 3),
            tray = width - band - 20;
        const side = (tray - l) / 2;
        const moveX = (x: number) => {
            if (x > width - band / 2) return x + sheetW - width;
            const left = x < tray / 2;
            const u = left ? x : tray - x;
            const ear = Math.abs(u - (side - Math.round(0.4 * w))) <= 7;
            return x + (left ? 0 : dx) + (ear ? (left ? -corner : corner) : 0);
        };
        const moveY = (y: number) => {
            const base = height - h - w;
            if (y < base - h - w / 2) return y;
            if (y < base + w * 0.1) return y + dy;
            if (y > base + w * 0.9) return y + 2 * dy;
            const n = Math.round((5 * (y - base)) / w);
            return y + 1.5 * dy + (n - 2.5) * (Math.round(0.2 * W) - Math.round(0.2 * w));
        };
        return { moveX, moveY };
    }
    if (id === '156200' && Math.min(l, L) >= 280 && Math.min(h, H) > 85) {
        const rim = (sheetW - width - dx) / 2 - dz;
        // Fixed handle and variable glue rims. Coordinates below are relative to
        // the nearest edge for mirrored ears and the two handle shoulders.
        const moveX = (x: number) => {
            const u = Math.min(x, width - x);
            const shift = u < 10 ? 0 : rim + (u < 38 ? 0 : u < 30 + h / 2 ? dz - corner : u < 30 + h + l / 6 ? dz : dz + dx / 2);
            return x + (x < width / 2 ? shift : sheetW - width - shift);
        };
        const moveY = (y: number) => {
            const bottom = height - y;
            if (bottom < 2.45 * h) {
                const halfSteps = bottom < h / 4 ? 0 : bottom < 0.55 * h ? 1 : bottom < 1.35 * h ? 2 : bottom < 1.75 * h ? 3 : 4;
                return y + sheetH - height - (halfSteps * dz) / 2;
            }
            if (y < 25 + h + w / 2) return y + (y < 25 + h / 4 ? 0 : y < 25 + 0.75 * h ? dz / 2 : dz);
            return y + dy + (y < 25 + w + 1.5 * h ? dz : 2 * dz);
        };
        return { moveX, moveY };
    }
    if (id === '150040' && Math.min(h, H) >= 55) {
        const pitch = Math.round(0.2 * W) - Math.round(0.2 * w);
        const moveX = (x: number) => {
            if (x < h / 2) return x;
            const r = (x - h) / w;
            if (r < 0.1) return x + dz;
            if (r < 0.9) return x + dz + dy / 2 + (Math.round(r * 5) - 2.5) * pitch;
            if (x < h * 1.5 + w) return x + dz + dy;
            if (x < 2 * h + w * 1.5) return x + 2 * dz + dy;
            return x + (x < width - h / 2 ? 2 * dz + 2 * dy : sheetW - width);
        };
        const moveY = (y: number) => {
            const u = Math.min(y, height - y);
            const shift = u < 0.3 * h ? 0 : u < 0.86 * h ? 2 * dz - corner : u < 1.5 * h ? dz : 2 * dz;
            return y + (y < height / 2 ? shift : sheetH - height - shift);
        };
        return { moveX, moveY };
    }
}

// Some joins move in both axes. Keep the offset of the bleed normal to
// the sloped edge, even when the glue tab changes width.
export function jointMotion(
    id: string,
    [l, w, h]: number[],
    [width, height]: number[],
    [L, W, H]: number[],
    [sheetW, sheetH]: number[],
    t: number,
    cut: number[][],
    folds: number[][],
    moveX: (v: number) => number,
    moveY: (v: number) => number,
) {
    if (id === '156200' && Math.min(l, L) >= 280 && Math.min(h, H) > 85) {
        const bevel = ((sheetW - width - L + l) / 2 - H + h) * Math.tan(Math.PI / 12);
        return (x: number, y: number) => [moveX(x), moveY(y) + (Math.min(x, width - x) <= 0 ? (y < height - 2 * h - w / 2 ? bevel : -bevel) : 0)];
    }
    if (
        id === '156004' &&
        cut[8]?.[0] === 2 &&
        w - h > 10 &&
        (W - H > 10 || (t < 1 && W === H)) &&
        Math.max(w, W) < 120 &&
        Math.min(l, L) > 165 &&
        Math.max(l, L) < 235 &&
        Math.min(h, H) > 75 &&
        Math.max(h, H) < 100
    )
        return snapMotion(t >= 1, cut, folds[folds.length - 1], [l, w, h], [width, height], [L, W, H], [sheetW, sheetH]);
    if (id === '161013' && L === l && H === h && W !== w && t <= 0.55) {
        // Lid and tray have different wall heights and share a 20 mm gap.
        const tray = l + 2 * (20 + 2 * h - t);
        return (x: number, y: number) => {
            const lid = x > tray + 10;
            const edge = lid ? tray + 20 : 0;
            const span = lid ? width - edge : tray;
            const u = Math.min(x - edge, edge + span - x);
            const extra = lid ? 5 : 0;
            const reach = Math.round((w + extra) / 3);
            const tip = (span - l - extra) / 2 - reach;
            const shift =
                Math.abs(u - tip) <= 7 && Math.abs(y - height / 2) > w / 2 - 2
                    ? (reach - Math.round((W + extra) / 3)) * (x < edge + span / 2 ? 1 : -1)
                    : 0;
            return [x + shift, moveY(y)];
        };
    }
    if (id === '188260' && W === w && Math.min(l, L) > w && t <= 0.55 && Math.abs(sheetH - height - 2 * (H - h)) < 0.001) {
        const glue = width - 2 * l - w + 0.5 + 2 * t;
        const dx = L - l,
            dg = sheetW - width - 2 * dx,
            dz = H - h;
        const tilt = Math.tan(Math.PI / 12);
        const middle = 25 + 1.5 * w + h - 1.5 * t;
        function notch(length: number, b: number) {
            const s = length / (5 * w);
            const offset = b * Math.hypot(1, s);
            return { apex: length / 10 - offset, join: (s * b * Math.hypot(1, tilt) - offset) / (1 - s * tilt) };
        }
        return (x: number, y: number, b: number) => {
            const band = y < middle - (w + h) / 2 ? 0 : y > middle + (w + h) / 2 ? 2 : 1;
            const v = y + band * dz;
            if (x <= 0) return [x, v + (band === 0 || (band === 1 && y > middle) ? 1 : -1) * dg * tilt];
            const u = x - glue;
            if (Math.abs(y - middle) < 0.01 && Math.abs(u - notch(l, b).apex) < 0.01) return [glue + dg + notch(L, b).apex, v];
            if (Math.abs(y - middle) < 0.01 && Math.abs(u - 0.9 * l) < 0.01) return [x + dg + 0.9 * dx, v];
            if (b && band === 1 && Math.abs(u - notch(l, b).join) < 0.01) {
                const delta = notch(L, b).join - notch(l, b).join;
                return [x + dg + delta, v + (y < middle ? 1 : -1) * delta * tilt];
            }
            return [x + dg + (u < l / 2 ? 0 : u < 1.5 * l + w / 2 ? dx : 2 * dx), v];
        };
    }
    if (id === '150040' && Math.min(h, H) >= 55 && H !== h) {
        const arc = cut.find(([kind, cx, cy, r]) => kind === 2 && Math.abs(cx + r - width) < 0.001 && cy < height / 2);
        if (!arc) return;
        const [, cx, cy, r] = arc;
        const delta = Math.min(15, Math.round(H / 4)) - Math.min(15, Math.round(h / 4));
        return (x: number, y: number, b: number) => {
            if (x < cx - 0.0001) return [moveX(x), moveY(y)];
            const sign = y < height / 2 ? 1 : -1;
            const u = Math.min(y, height - y);
            return [moveX(x) - ((width + b - x) * delta) / (r + b), moveY(y) + sign * delta * (1 + (u - cy) / (r + b))];
        };
    }
}

// 157080 lid holes are ellipses on the sloped panel. Re-space complete
// ovals instead of stretching their radii when the panel gains a column.
export function renovateHoles(cut: number[][], [l, w, h]: number[], [L, W, H]: number[], t: number) {
    if (w !== W || h !== H || l === L) return;
    const diameter = w / 2;
    const columns = (length: number) => Math.floor(length / (diameter + 8));
    const count = columns(L);
    const start = cut.length - 3 * columns(l);
    if (count < 1 || start < 0 || cut[start]?.[0] !== 0) return;
    const [, , cy, rx, ry] = cut[start + 1];
    if (Math.abs(2 * rx - diameter) > 0.001 || !cut.slice(start).every(([kind, , , r], i) => (i % 3 === 0 ? kind === 0 : kind === 2 && r === rx)))
        return;
    const holes: number[][] = [];
    for (let i = 1; i <= count; i++) {
        const cx = h + 10 - t - rx + (i * (L + diameter)) / (count + 1);
        holes.push([0, cx - rx, cy], [2, cx, cy, rx, ry, 180, -180, 0, cx + rx, cy], [2, cx, cy, rx, ry, 0, -180, 0, cx - rx, cy]);
    }
    return { outline: cut.slice(0, start), holes };
}

// Single-tab snap carton. Work in one half of the drawing, measured from
// the centre line. Fit the outer and bleed arcs about the same centres.
function snapMotion(
    flute: boolean,
    cut: number[][],
    latch: number[],
    [l, w, h]: number[],
    [width, height]: number[],
    [L, W, H]: number[],
    [sheetW, sheetH]: number[],
) {
    const dw = W - w,
        dh = H - h;
    const tuck = cut[0][2];
    const dt = sheetH - height - 3 * dw - 2 * dh;
    // Half-length tabs use a different rounding phase on lightweight
    // paper. The master tab narrows by 1 mm between 0.46 and 0.50 mm.
    // The 0.33 mm reference measures 92 at L185.5 and 100 at L202.
    const masterTab = width - 2 * cut[1][1];
    const roundHalf = flute || masterTab >= Math.floor(l / 2) - 1e-6;
    const tabStep = (v: number) => (roundHalf ? Math.round(v / 2) : Math.floor(v / 2));
    const tab = (v: number) => masterTab + tabStep(v) - tabStep(l);
    // The 185.5 and 187 mm blanks share a 53 mm latch. At 190 mm it grows to 54.
    const tongue = (v: number) => Math.abs(latch[0] - latch[2]) + Math.floor((4 * v) / 13) - Math.floor((4 * l) / 13);
    const tip = (v: number) => Math.min(15, Math.round((tongue(v) + 1e-6) / 2) / 2);
    const flap = (v: number) => Math.round(v / 3);
    const corner = (v: number) => (flute ? Math.round(v / 5) + 2 : Math.ceil(v / 5));
    const r = cut[8][3],
        dr = corner(W - H) - corner(w - h);
    const rt = Math.ceil(tuck / 3),
        drt = flute ? 0 : Math.ceil((tuck + dt) / 3) - rt;

    const hinge = latch[1];
    return (x: number, y: number, b: number) => {
        const sign = x < width / 2 ? -1 : 1;
        const u = Math.abs(x - width / 2);
        let a = u,
            v = y;
        if (u > l / 2 + 10) {
            const edge = width / 2 - u;
            a += (sheetW - width) / 2;
            if (edge > 10) a -= dw / 2 + ((edge < w / 2 ? -1 : 1) * (flap(W) - flap(w))) / 2;
        } else if (u > l * 0.38) {
            a += (L - l) / 2;
            if (y <= tuck + r + 0.001) {
                if (W === H) return [sheetW / 2 + sign * (L / 2 + b), tuck + dt - b];
                a += dr * ((u - l / 2 + r) / (r + b) - 1);
                v += dr * (1 + (y - tuck - r) / (r + b));
            }
        } else if (u > l * (flute ? 0.17 : 0.18)) {
            a += (tab(L) - tab(l)) / 2;
            if (y <= rt + 0.001) {
                a += drt * ((u - tab(l) / 2 + rt) / (rt + b) - 1);
                v += (drt * (y + b)) / (rt + b);
            }
        } else if (u > 10) {
            a += (tongue(L) - tongue(l)) / 2;
            const radius = tip(l),
                delta = tip(L) - radius;
            const cy = hinge + 30 - radius;
            if (flute && y < hinge - 20 && y > hinge - h / 2) v -= dh;
            if (flute && y >= cy - 0.001 && y <= cy + radius + 0.001) v += dh;
            if (y >= cy - 0.001 && y <= cy + radius + 0.001) {
                a += delta * ((u - tongue(l) / 2 + radius) / radius - 1);
                v += delta * ((y - cy) / radius - 1);
            }
        }
        if (y > hinge + w / 2) v += sheetH - height;
        else if (y > tuck + 2 * w + 1.5 * h) v += dt + 2 * (dw + dh);
        else if (y > tuck + 1.8 * w + h) v += dt + 2 * dw + dh;
        else if (y > tuck + w + h / 2) {
            v += dt + dw + dh;
            if (y > tuck + w + h + w / 3) v += flap(L) - flap(l);
        } else if (y > tuck + w / 2) v += dt + dw;
        else if (y > tuck + r + 0.001 && u > l / 2 - 1) v += dt + dw - dh;
        else if (y > rt + 0.001) v += dt;
        return [sheetW / 2 + sign * a, v];
    };
}
