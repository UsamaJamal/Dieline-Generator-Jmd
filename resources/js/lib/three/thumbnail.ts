import { Matrix4, Vector3 } from 'three';
import type { BoxStyle, DielineResult, Pt } from '../../types/design';
import { centroid } from '../dieline/geometry';
import { buildAssembly } from './assembly';
import { densify, foldShape } from './foldShape';

/**
 * A small "3D" picture of a box for the style picker: every panel folded (as in the 3D view),
 * seen from the front, right and above, drawn back to front as flat-shaded SVG paths. Cut-outs
 * (windows, handle holes) stay open. No WebGL, so all the styles draw instantly.
 */

export type IsoFace = { d: string; fill: string };
export type IsoDrawing = { faces: IsoFace[]; viewBox: string };

/** Direction from the box to the viewer (Y up, +Z front) and to the light. */
const VIEW = new Vector3(0.62, 0.55, 1).normalize();
const LIGHT = new Vector3(0.35, 1, 0.55).normalize();
const RIGHT = new Vector3().crossVectors(new Vector3(0, 1, 0), VIEW).normalize();
const UP = new Vector3().crossVectors(VIEW, RIGHT).normalize();

function shade(normal: Vector3, style?: BoxStyle): string {
    // For envelopes, use uniform light color without shading
    if (style === 'envelope') {
        return 'rgb(230, 240, 245)';
    }
    const lit = Math.abs(normal.dot(LIGHT));
    const interior = normal.dot(VIEW) < 0 ? -14 : 0;
    const g = Math.round(184 + 71 * lit + interior);
    return `rgb(${Math.max(120, g - 4)}, ${Math.max(124, g)}, ${Math.min(255, Math.max(126, g + 2))})`;
}

export function isoDrawing(style: BoxStyle | undefined, result: DielineResult, thickness: number, progress = 1): IsoDrawing {
    type Projected = { rings: [number, number][][]; depth: number; fill: string };
    const projected: Projected[] = [];

    for (const piece of buildAssembly(style, result, progress, thickness)) {
        const panels = piece.result.panels;
        const shape = foldShape(panels, piece.fold);
        const place = new Matrix4().makeTranslation(...piece.position).multiply(new Matrix4().makeRotationFromQuaternion(piece.orientation));
        if (piece.hingeRotation) {
            const { pivot, axis, angle } = piece.hingeRotation;
            const hinge = new Matrix4()
                .makeTranslation(...pivot)
                .multiply(new Matrix4().makeRotationAxis(new Vector3(...axis).normalize(), angle))
                .multiply(new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
            place.premultiply(hinge);
        }
        for (const panel of panels) {
            const curved = shape.curved(panel.id);
            // A bent panel's outline is followed closely; it is shaded by the normal at its middle.
            const world = (ring: Pt[]) => (curved ? densify(ring, 4) : ring).map((p) => shape.place(panel.id, p).point.applyMatrix4(place));
            const outline = world(panel.polygon);
            if (outline.length < 3) continue;
            const normal = curved
                ? shape.place(panel.id, centroid(panel.polygon)).normal.transformDirection(place)
                : new Vector3().crossVectors(outline[1].clone().sub(outline[0]), outline[2].clone().sub(outline[0]));
            if (normal.lengthSq() === 0) continue;
            normal.normalize();
            const toScreen = (q: Vector3): [number, number] => [q.dot(RIGHT), -q.dot(UP)];
            const depth = outline.reduce((s, q) => s + q.dot(VIEW), 0) / outline.length;
            projected.push({
                rings: [outline, ...(panel.holes ?? []).map(world)].map((ring) => ring.map(toScreen)),
                depth,
                fill: shade(normal, style),
            });
        }
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const f of projected) {
        for (const [x, y] of f.rings[0]) {
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
        }
    }
    if (!projected.length) return { faces: [], viewBox: '0 0 1 1' };

    // Painter's order: farthest panels first.
    projected.sort((a, b) => a.depth - b.depth);
    const r = (v: number) => Math.round(v * 10) / 10;
    const faces = projected.map((f) => ({
        d: f.rings.map((ring) => `M${ring.map(([x, y]) => `${r(x)} ${r(y)}`).join('L')}Z`).join(''),
        fill: f.fill,
    }));
    const pad = Math.max(maxX - minX, maxY - minY) * 0.06;
    return { faces, viewBox: `${r(minX - pad)} ${r(minY - pad)} ${r(maxX - minX + 2 * pad)} ${r(maxY - minY + 2 * pad)}` };
}
