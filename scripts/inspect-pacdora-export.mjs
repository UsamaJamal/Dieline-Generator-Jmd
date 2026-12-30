import { readFileSync } from 'node:fs';
import DxfParser from 'dxf-parser';

function inspect(path, point, layer = 'cut') {
    const drawing = new DxfParser().parseSync(readFileSync(path, 'utf8'));
    const cut = drawing.entities.filter((e) => /^(cut|cuts|cutcontour|knife)$/i.test(e.layer ?? ''));
    const selected = layer === 'bleed'
        ? drawing.entities.filter((e) => /^(bleed|bleeds)$/i.test(e.layer ?? '')) : cut;
    const minX = Math.min(...cut.flatMap((e) => (e.vertices ?? []).map((v) => v.x)).filter(Number.isFinite));
    const minY = Math.min(...cut.flatMap((e) => (e.vertices ?? []).map((v) => v.y)).filter(Number.isFinite));
    const normalize = (p) => p && [+(p.x - minX).toFixed(4), +(p.y - minY).toFixed(4)];
    const creases = drawing.entities.filter((e) => /^(fold|folds|crease|creases|score)$/i.test(e.layer ?? ''));
    console.log(path, 'origin', minX, minY, 'entities', drawing.entities.length, 'cut', cut.length, 'crease', creases.length);
    console.log('LAYERS', Object.keys(drawing.tables?.layer?.layers ?? {}));
    console.log('CREASE', JSON.stringify(creases.map((e) => ({ type: e.type, v: e.vertices?.map(normalize), center: normalize(e.center), radius: e.radius }))));
    if (point) {
        const nearby = selected.filter((e) => {
            const p = (e.vertices ?? []).map(normalize);
            if (!p.length && e.center && Number.isFinite(e.radius)) {
                const c = normalize(e.center);
                return Math.abs(Math.hypot(c[0] - point[0], c[1] - point[1]) - e.radius) < 4;
            }
            if (!p.length && e.controlPoints?.length) {
                const controls = e.controlPoints.map(normalize);
                const xs = controls.map((v) => v[0]), ys = controls.map((v) => v[1]);
                return Math.min(...xs) - 4 <= point[0] && Math.max(...xs) + 4 >= point[0]
                    && Math.min(...ys) - 4 <= point[1] && Math.max(...ys) + 4 >= point[1];
            }
            if (!p.length && e.center && e.majorAxisEndPoint) {
                const c = normalize(e.center), rx = Math.hypot(e.majorAxisEndPoint.x, e.majorAxisEndPoint.y);
                return Math.abs(c[0] - point[0]) < rx + 4 && Math.abs(c[1] - point[1]) < rx + 4;
            }
            if (!p.length) return false;
            const xs = p.map((v) => v[0]), ys = p.map((v) => v[1]);
            return Math.min(...xs) - 2 <= point[0] && Math.max(...xs) + 2 >= point[0]
                && Math.min(...ys) - 2 <= point[1] && Math.max(...ys) + 2 >= point[1];
        }).slice(0, 20);
        console.log('NEAR', point, JSON.stringify(nearby.map((e) => ({ type: e.type, v: e.vertices?.map(normalize), center: normalize(e.center), radius: e.radius, majorAxisEndPoint: e.majorAxisEndPoint, axisRatio: e.axisRatio, controlPoints: e.controlPoints?.map(normalize), startAngle: e.startAngle, endAngle: e.endAngle }))));
    }
}

const [path, x, y, layer] = process.argv.slice(2);
if (!path) throw new Error('Usage: node scripts/inspect-pacdora-export.mjs file.dxf [x y]');
inspect(path, x === undefined ? undefined : [Number(x), Number(y)], layer);
