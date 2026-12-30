import fs from 'node:fs';

// Locate each visible face in the reference DXF using a draft grid. The grid
// supplies annotation anchors only; cut, crease, and bleed paths are untouched.
for (const id of [360012, 360150, 362030]) {
    const root = 'resources/js/lib/dieline/reference';
    const source = JSON.parse(fs.readFileSync(`${root}/rigid-${id}.json`, 'utf8'));
    const output = Array.isArray(source) ? [] : {};
    for (const [name, { cuts, folds }] of Object.entries(source)) {
        const xy = cuts.flat();
        const x0 = Math.floor(Math.min(...xy.map(p => p[0]))) - 4;
        const y0 = Math.floor(Math.min(...xy.map(p => p[1]))) - 4;
        const w = Math.ceil(Math.max(...xy.map(p => p[0]))) - x0 + 5;
        const h = Math.ceil(Math.max(...xy.map(p => p[1]))) - y0 + 5;
        const grid = new Uint8Array(w * h);
        for (const path of [...cuts, ...folds]) {
            for (let i = 1; i < path.length; i++) {
                const [a, b] = [path[i - 1], path[i]];
                const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2));
                for (let u = 0; u <= count; u++) {
                    const x = Math.round(a[0] + (b[0] - a[0]) * u / count - x0);
                    const y = Math.round(a[1] + (b[1] - a[1]) * u / count - y0);
                    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) grid[(y + dy) * w + x + dx] = 1;
                }
            }
        }
        const faces = [];
        for (let i = 0; i < grid.length; i++) {
            if (grid[i]) continue;
            const region = [i];
            grid[i] = 2;
            let outside = false, tx = 0, ty = 0;
            for (let r = 0; r < region.length; r++) {
                const at = region[r], x = at % w, y = Math.floor(at / w);
                tx += x; ty += y;
                if (x === 0 || x === w - 1 || y === 0 || y === h - 1) outside = true;
                for (const next of [x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w]) {
                    if (grid[next] !== 0) continue;
                    grid[next] = 2;
                    region.push(next);
                }
            }
            if (outside || region.length < 45) continue;
            const cx = tx / region.length, cy = ty / region.length;
            let best = region[0], distance = Infinity;
            for (const at of region) {
                const d = (at % w - cx) ** 2 + (Math.floor(at / w) - cy) ** 2;
                if (d < distance) { best = at; distance = d; }
            }
            faces.push([best % w + x0, Math.floor(best / w) + y0]);
        }
        if ((id === 360012 && name.endsWith('Greyboard')) || (id === 362030 && name === '6')) {
            // The board drawing uses separate crease and relief strokes.
            // Read the four sides of the floor as a grid for its center,
            // walls, and four clipped corner flaps.
            const floor = folds.slice(0, 4).flat();
            const mids = axis => {
                const lo = Math.min(...xy.map(p => p[axis]));
                const hi = Math.max(...xy.map(p => p[axis]));
                const a = Math.min(...floor.map(p => p[axis]));
                const b = Math.max(...floor.map(p => p[axis]));
                return [(lo + a) / 2, (a + b) / 2, (b + hi) / 2];
            };
            output[name] = mids(1).flatMap(y => mids(0).map(x => [x, y]));
        } else {
            output[name] = faces.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        }
        console.log(id, name, faces.length);
    }
    fs.writeFileSync(`${root}/rigid-${id}-letters.json`, JSON.stringify(output) + '\n');
}
