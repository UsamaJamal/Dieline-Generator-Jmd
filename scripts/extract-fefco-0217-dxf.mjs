import { readFileSync, writeFileSync } from 'node:fs';
import DxfParser from 'dxf-parser';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node extract-fefco-0217-dxf.mjs input.dxf output.json');
const dxf = new DxfParser().parseSync(readFileSync(input, 'utf8'));
if (dxf.header?.$INSUNITS !== 4) throw new Error('Expected millimetre DXF');
const points = (e) => {
    if (e.type === 'LINE') return e.vertices;
    if (e.type === 'ARC') {
        let sweep = e.endAngle - e.startAngle;
        if (sweep <= 0) sweep += Math.PI * 2;
        const count = Math.max(16, Math.ceil(sweep * Math.sqrt(e.radius / .008)));
        const angles = Array.from({ length: count + 1 }, (_, i) => e.startAngle + sweep * i / count);
        for (let k = -4; k <= 8; k++) {
            const a = k * Math.PI / 2;
            if (a > e.startAngle && a < e.startAngle + sweep) angles.push(a);
        }
        return angles.sort((a,b) => a-b).map(a => {
            return { x: e.center.x + e.radius * Math.cos(a), y: e.center.y + e.radius * Math.sin(a) };
        });
    }
    if (e.type === 'SPLINE' && e.degreeOfSplineCurve === 2 && e.controlPoints?.length === 3) {
        const [a, b, c] = e.controlPoints;
        const ts = Array.from({ length: 65 }, (_, i) => i / 64);
        for (const axis of ['x','y']) {
            const den = a[axis] - 2*b[axis] + c[axis];
            const t = den ? (a[axis] - b[axis]) / den : -1;
            if (t > 0 && t < 1) ts.push(t);
        }
        return ts.sort((a,b) => a-b).map(t => {
            const u = 1 - t;
            return { x: u*u*a.x + 2*u*t*b.x + t*t*c.x, y: u*u*a.y + 2*u*t*b.y + t*t*c.y };
        });
    }
    throw new Error(`Unsupported entity ${e.type}`);
};
const layers = { cuts: 'cut', folds: 'crease', bleeds: 'bleed' };
const grouped = { cut: [], crease: [], bleed: [] };
for (const e of dxf.entities) if (layers[e.layer]) grouped[layers[e.layer]].push(points(e));
const cut = grouped.cut.flat();
const minX = Math.min(...cut.map(p => p.x)), maxX = Math.max(...cut.map(p => p.x));
const minY = Math.min(...cut.map(p => p.y)), maxY = Math.max(...cut.map(p => p.y));
const fmt = n => Number(n.toFixed(5));
const path = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${fmt(p.x - minX)},${fmt(maxY - p.y)}`).join(' ');
writeFileSync(output, JSON.stringify({
    overallSize: { width: fmt(maxX-minX), height: fmt(maxY-minY) },
    cutPath: grouped.cut.map(path).join(' '),
    creasePaths: grouped.crease.map(path),
    bleedPath: grouped.bleed.map(path).join(' '),
}));
