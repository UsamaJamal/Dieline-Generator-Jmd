#!/usr/bin/env node
// Compare two authorized, same-mode DXF exports. Does not fetch or modify files.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import DxfParser from 'dxf-parser';

const tau = Math.PI * 2;
const layers = { cut: /^(cut|cuts|cutcontour|knife)$/i, crease: /^(fold|folds|crease|creases|score)$/i, bleed: /^(bleed|bleeds)$/i };
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sample = (count, point) => Array.from({ length: count + 1 }, (_, i) => point(i / count));
function arcPoints(center, a, b, size, point) {
    let sweep = b - a;
    if (!Number.isFinite(sweep) || !Number.isFinite(size) || size <= 0) return [];
    if (sweep <= 0) sweep = ((sweep % tau) + tau) % tau || tau;
    // Bound chord sagitta, not just angular step. Very small fillets still get at least 16 samples.
    const step = Math.min(Math.PI / 24, Math.sqrt(8 * 0.0005 / size));
    return sample(Math.max(16, Math.ceil(sweep / step)), t => point(center, a + sweep * t));
}

function entityPoints(e, mmPerUnit) {
    if (e.type === 'LINE') return e.vertices;
    if (e.type === 'ARC' || e.type === 'CIRCLE') {
        const a = e.type === 'CIRCLE' ? 0 : e.startAngle;
        const b = e.type === 'CIRCLE' ? tau : e.endAngle;
        return arcPoints(e.center, a, b, e.radius * mmPerUnit, (c, t) => ({ x: c.x + e.radius * Math.cos(t), y: c.y + e.radius * Math.sin(t) }));
    }
    if (e.type === 'ELLIPSE' && e.majorAxisEndPoint && Number.isFinite(e.axisRatio)) {
        const { x, y } = e.majorAxisEndPoint, r = e.axisRatio;
        return arcPoints(e.center, e.startAngle, e.endAngle, Math.hypot(x, y) * mmPerUnit, (c, t) => ({
            x: c.x + x * Math.cos(t) - y * r * Math.sin(t), y: c.y + y * Math.cos(t) + x * r * Math.sin(t),
        }));
    }
    if (e.type === 'SPLINE' && e.degreeOfSplineCurve === 2 && e.controlPoints?.length === 3
        && (e.weights ?? []).every(w => w === 1)
        && e.knotValues?.length === 6
        && e.knotValues[0] === e.knotValues[1] && e.knotValues[1] === e.knotValues[2]
        && e.knotValues[3] === e.knotValues[4] && e.knotValues[4] === e.knotValues[5]
        && e.knotValues[2] < e.knotValues[3]) {
        const [a, b, c] = e.controlPoints;
        return sample(64, t => lerp(lerp(a, b, t), lerp(b, c, t), t));
    }
    if ((e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') && e.vertices?.length && e.vertices.every(p => !p.bulge)) {
        return e.shape ? [...e.vertices, e.vertices[0]] : e.vertices;
    }
    return [];
}

function parse(dxf) {
    const unit = dxf.header?.$INSUNITS;
    const factor = { 1: 25.4, 4: 1, 5: 10, 6: 1000 }[unit];
    if (!factor) throw new Error('Missing or unsupported $INSUNITS; export the drawing with explicit units.');
    const segments = { cut: [], crease: [], bleed: [] };
    const unsupported = [];
    for (const entity of dxf.entities ?? []) {
        const name = Object.keys(layers).find(key => layers[key].test(entity.layer ?? ''));
        if (!name) continue;
        const p = entityPoints(entity, factor) ?? [];
        if (p.length < 2 || p.some(v => !Number.isFinite(v.x) || !Number.isFinite(v.y))) {
            unsupported.push({ layer: name, type: entity.type, handle: entity.handle });
            continue;
        }
        const positions = p.map(v => ({ x: v.x * factor, y: v.y * factor }));
        for (let i = 1; i < positions.length; i++) {
            if (dist(positions[i - 1], positions[i]) > 1e-8) segments[name].push([positions[i - 1], positions[i]]);
        }
    }
    if (!segments.cut.length) throw new Error('No supported CUT-layer entities; cannot align this pair.');
    const cut = segments.cut.flat();
    const origin = { x: Math.min(...cut.map(p => p.x)), y: Math.min(...cut.map(p => p.y)) };
    const overall = { width: Math.max(...cut.map(p => p.x)) - origin.x, height: Math.max(...cut.map(p => p.y)) - origin.y };
    // Translation only. Use matching sheet orientation and one part per DXF.
    for (const name of Object.keys(segments)) segments[name] = segments[name].map(([a, b]) => [
        { x: a.x - origin.x, y: a.y - origin.y }, { x: b.x - origin.x, y: b.y - origin.y },
    ]);
    return { segments, unsupported, overall };
}

function distanceToSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
}
// Index the sampled segments once per layer. A branch outside the current
// nearest distance cannot improve the result, even at a slot or a corner.
function segmentIndex(segments) {
    let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
    for (const [a, b] of segments) {
        left = Math.min(left, a.x, b.x);
        right = Math.max(right, a.x, b.x);
        bottom = Math.min(bottom, a.y, b.y);
        top = Math.max(top, a.y, b.y);
    }
    const bounds = { left, right, bottom, top };
    if (segments.length <= 8) return { ...bounds, segments };
    const axis = right - left >= top - bottom ? 'x' : 'y';
    segments.sort(([a, b], [c, d]) => (a[axis] + b[axis]) - (c[axis] + d[axis]));
    const middle = Math.floor(segments.length / 2);
    return { ...bounds, first: segmentIndex(segments.slice(0, middle)), second: segmentIndex(segments.slice(middle)) };
}
function lowerBound(p, box) {
    return Math.max(0, box.left - p.x, p.x - box.right, box.bottom - p.y, p.y - box.top);
}
function nearestSegment(p, node, nearest) {
    if (node.segments) {
        for (const [a, b] of node.segments) nearest = Math.min(nearest, distanceToSegment(p, a, b));
        return nearest;
    }
    let { first, second } = node;
    if (lowerBound(p, first) > lowerBound(p, second)) [first, second] = [second, first];
    nearest = nearestSegment(p, first, nearest);
    return lowerBound(p, second) > nearest ? nearest : nearestSegment(p, second, nearest);
}
function maxDistance(source, target) {
    const index = segmentIndex(target.slice());
    let max = 0, at = null;
    for (const [a, b] of source) {
        for (const p of sample(Math.max(2, Math.ceil(dist(a, b) / 2)), t => lerp(a, b, t))) {
            const nearest = nearestSegment(p, index, Infinity);
            if (nearest > max) { max = nearest; at = p; }
        }
    }
    return { maxMm: max, at };
}

export function compareDielineDxf(referenceText, candidateText, toleranceMm = 0.02) {
    if (!Number.isFinite(toleranceMm) || toleranceMm <= 0) throw new Error('Tolerance must be a positive number in mm.');
    const reference = parse(new DxfParser().parseSync(referenceText));
    const candidate = parse(new DxfParser().parseSync(candidateText));
    const out = {};
    for (const name of Object.keys(layers)) {
        const a = reference.segments[name], b = candidate.segments[name];
        const unavailable = [...reference.unsupported, ...candidate.unsupported].some(e => e.layer === name);
        if (unavailable) out[name] = { status: 'unsupported entities; not verified', count: [a.length, b.length] };
        else if (!a.length || !b.length) out[name] = { status: a.length === b.length ? 'absent in both; not checked' : 'missing on one side', count: [a.length, b.length] };
        else {
            const forward = maxDistance(a, b), reverse = maxDistance(b, a);
            out[name] = { status: Math.max(forward.maxMm, reverse.maxMm) <= toleranceMm ? 'sampled match' : 'mismatch',
                count: [a.length, b.length], referenceToCandidate: forward, candidateToReference: reverse };
        }
    }
    return { toleranceMm, referenceOverallMm: reference.overall, candidateOverallMm: candidate.overall, layers: out,
        unsupportedReference: reference.unsupported, unsupportedCandidate: candidate.unsupported };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const [reference, candidate, tolerance = '0.02'] = process.argv.slice(2);
        if (!reference || !candidate) throw new Error('Usage: node scripts/compare-dieline-dxf.mjs reference.dxf candidate.dxf [tolerance-mm]');
        const result = compareDielineDxf(readFileSync(reference, 'utf8'), readFileSync(candidate, 'utf8'), Number(tolerance));
        console.log(JSON.stringify(result, null, 2));
        if (Object.values(result.layers).some(l => !['sampled match', 'absent in both; not checked'].includes(l.status))) process.exitCode = 1;
    } catch (error) {
        console.error(error.message);
        process.exitCode = 2;
    }
}
