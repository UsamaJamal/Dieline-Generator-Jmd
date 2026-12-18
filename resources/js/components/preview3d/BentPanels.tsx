import { signedArea } from '@/lib/dieline/geometry';
import { faceColorFor, faceIdOf } from '@/lib/faceColors';
import { curlsIn, foldShape, rolledUp, rulingDirection, type FoldShape } from '@/lib/three/foldShape';
import { buildFoldTree, panelFoldProgress, type FoldNode } from '@/lib/three/foldTree';
import { layerFade, panelLayers, stackLift } from '@/lib/three/layers';
import type { ResolvedFinishProps } from '@/lib/three/materials';
import { tessellate, type Tessellation } from '@/lib/three/tessellate';
import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { memo, useEffect, useLayoutEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Vector3, type Texture } from 'three';
import { createOutline, setOutlineSegment } from './outline';
import PanelMaterials from './PanelMaterials';
import PanelOutline from './PanelOutline';

/**
 * Panels of a box whose board bends (lib/three/foldShape.ts): every panel is a fine mesh whose
 * points are moved to where the fold puts them, inside face, outside face and cut edges, so a
 * bowed face is a smooth curve and a curved-crease flap follows its crease. Flat-panel boxes
 * keep the cheaper rigid meshes in FoldedBox.
 */

type Props = {
    result: DielineResult;
    progress: number;
    thickness: number;
    construction?: BoxParams['construction'];
    outsideColor: string;
    insideColor: string;
    faceColors: Record<string, string>;
    outsideTexture?: Texture | null;
    insideTexture?: Texture | null;
    bumpMap?: Texture | null;
    edgeTexture?: Texture | null;
    finishProps?: ResolvedFinishProps;
    transparent?: boolean;
    xRay?: boolean;
    selectedPanelId: string | null;
    onSelectPanel?: (id: string) => void;
};

/** Mesh grid size (mm): small enough that a bowed face looks smooth. */
const RENDER_CELL = 4;
/** The same across a tube's curled edge, a couple of mm round. */
const RIM_CELL = 0.8;
/** Length (mm) of a repeat of the edge texture along a cut edge. */
const edgePitch = (thickness: number) => Math.max(thickness * 2.5, 4);

type Layout = {
    mesh: Tessellation;
    /** Boundary edges as [from, to] point indices. */
    edges: [number, number][];
    /** The panel's outline: its cut edges and the crease it folds on, not where board only bends. `into` is the side (±1) the board is on. */
    lines: { a: number; b: number; into: number }[];
    geometry: BufferGeometry;
    outline: BufferGeometry;
};

/** Distance from p to the segment a–b. */
function segmentDistance(p: Pt, a: Pt, b: Pt): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
    return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

/**
 * Whether the outline edge a–b runs along another panel's outline: a crease, bend or join, where
 * the board carries on. Only real cut edges get an edge wall; a wall on a join would stick out
 * through the neighbouring panel as a row of teeth while the two meet at an angle.
 */
function joinedTo(others: Pt[][]) {
    return (a: Pt, b: Pt) => {
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        return others.some((ring) => ring.some((q, i) => segmentDistance(mid, q, ring[(i + 1) % ring.length]) < 1e-3));
    };
}

/** Index buffer, UVs and groups for one panel: inside cap, outside cap, then one quad per cut edge. */
function buildLayout(panel: Panel, others: Pt[][], ruling: Pt | null, sheet: { width: number; height: number }, thickness: number): Layout {
    // Strips along the panel's rulings: each is flat on the bend, so light and shadow lines stay clean.
    const mesh = tessellate(panel.polygon, panel.holes, RENDER_CELL, ruling ?? undefined, curlsIn(panel) ? RIM_CELL : undefined);
    const n = mesh.points.length;
    const joined = joinedTo(others);
    const edges: [number, number][] = mesh.loops
        .flatMap((loop) => loop.map((a, i): [number, number] => [a, loop[(i + 1) % loop.length]]))
        .filter(([a, b]) => !joined(mesh.points[a], mesh.points[b]));
    const crease = panel.hinge && panel.hingeKind !== 'bend' && !panel.faceOf ? (panel.hingePath ?? [panel.hinge.a, panel.hinge.b]) : [];
    const onCrease = (p: Pt) => crease.some((q, i) => i > 0 && segmentDistance(p, crease[i - 1], q) < 0.05);
    const lines = mesh.loops.flatMap((loop, k) => {
        const into = Math.sign(signedArea(loop.map((i) => mesh.points[i]))) * (k === 0 ? -1 : 1);
        return loop
            .map((a, i) => ({ a, b: loop[(i + 1) % loop.length], into }))
            .filter(({ a, b }) => a !== b && (!joined(mesh.points[a], mesh.points[b]) || (onCrease(mesh.points[a]) && onCrease(mesh.points[b]))));
    });
    const vertexCount = 2 * n + 4 * edges.length;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertexCount * 3), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(vertexCount * 3), 3));
    const uv = new Float32Array(vertexCount * 2);
    mesh.points.forEach((p, i) => {
        // Sheet space, as the flat caps: one texture of the whole printed sheet.
        for (const at of [i, n + i]) {
            uv[at * 2] = p.x / sheet.width;
            uv[at * 2 + 1] = 1 - p.y / sheet.height;
        }
    });
    let along = 0;
    edges.forEach(([a, b], e) => {
        const base = 2 * n + 4 * e;
        const len = Math.hypot(mesh.points[b].x - mesh.points[a].x, mesh.points[b].y - mesh.points[a].y);
        const u0 = along / edgePitch(thickness);
        const u1 = (along + len) / edgePitch(thickness);
        along += len;
        [
            [u0, 0],
            [u1, 0],
            [u1, 1],
            [u0, 1],
        ].forEach(([u, v], k) => {
            uv[(base + k) * 2] = u;
            uv[(base + k) * 2 + 1] = v;
        });
    });
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));

    const index: number[] = [];
    const tri = mesh.triangles;
    // Inside cap faces the inside (+normal), outside cap the outside: opposite windings.
    for (let t = 0; t < tri.length; t += 3) index.push(tri[t], tri[t + 1], tri[t + 2]);
    for (let t = 0; t < tri.length; t += 3) index.push(n + tri[t], n + tri[t + 2], n + tri[t + 1]);
    edges.forEach((_, e) => {
        const base = 2 * n + 4 * e;
        index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    geometry.setIndex(index);
    // Index ranges: inside cap (material 0), outside cap (material 2), cut edges (material 1).
    geometry.addGroup(0, tri.length, 0);
    geometry.addGroup(tri.length, tri.length, 2);
    geometry.addGroup(2 * tri.length, edges.length * 6, 1);
    return { mesh, edges, lines, geometry, outline: createOutline(2 * lines.length) };
}

/** Moves every vertex of a panel's mesh to its folded place. */
function placeLayout(layout: Layout, id: string, shape: FoldShape, inside: number, outside: number, closedSeam: Pt | null) {
    const { mesh, edges, lines, geometry, outline } = layout;
    const n = mesh.points.length;
    const pos = geometry.getAttribute('position') as BufferAttribute;
    const nor = geometry.getAttribute('normal') as BufferAttribute;
    const inPts: Vector3[] = [];
    const outPts: Vector3[] = [];
    const normals: Vector3[] = [];
    mesh.points.forEach((p, i) => {
        const { point, normal } = shape.place(id, p);
        const a = point.clone().addScaledVector(normal, inside);
        const b = point.clone().addScaledVector(normal, -outside);
        inPts.push(a);
        outPts.push(b);
        normals.push(normal);
        pos.setXYZ(i, a.x, a.y, a.z);
        nor.setXYZ(i, normal.x, normal.y, normal.z);
        pos.setXYZ(n + i, b.x, b.y, b.z);
        nor.setXYZ(n + i, -normal.x, -normal.y, -normal.z);
    });
    // The side edges of a rolled tube meet: no wall there, it would show as a line down the seam.
    const onSeam = (a: number, b: number) => {
        if (!closedSeam) return false;
        const along = { x: mesh.points[b].x - mesh.points[a].x, y: mesh.points[b].y - mesh.points[a].y };
        return Math.abs(along.x * closedSeam.y - along.y * closedSeam.x) < 1e-6 * Math.hypot(closedSeam.x, closedSeam.y);
    };
    lines.forEach(({ a, b, into }, e) => {
        const to = onSeam(a, b) ? a : b;
        const inward = inPts[b].clone().sub(inPts[a]).cross(normals[a]).normalize().multiplyScalar(into);
        setOutlineSegment(outline, 2 * e, inPts[a], inPts[to], inward);
        setOutlineSegment(outline, 2 * e + 1, outPts[a], outPts[to], inward);
    });
    outline.computeBoundingSphere();
    edges.forEach(([a, b], e) => {
        const base = 2 * n + 4 * e;
        const hidden = onSeam(a, b);
        const quad = hidden ? [inPts[a], inPts[a], inPts[a], inPts[a]] : [inPts[a], inPts[b], outPts[b], outPts[a]];
        // Lit from both sides (DoubleSide), so the wall normal's sign does not matter.
        const wall = inPts[b].clone().sub(inPts[a]).cross(normals[a]).normalize();
        quad.forEach((q, k) => {
            pos.setXYZ(base + k, q.x, q.y, q.z);
            nor.setXYZ(base + k, wall.x, wall.y, wall.z);
        });
    });
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
}

type PanelProps = Omit<Props, 'result' | 'progress' | 'faceColors'> & {
    panel: Panel;
    /** Outlines of the other panels (to tell joins from cut edges). */
    others: Pt[][];
    ruling: Pt | null;
    node: FoldNode | undefined;
    shape: FoldShape;
    progress: number;
    sheet: { width: number; height: number };
    foldPlane: 'inside' | 'center';
    layer: number;
    insideFace?: string;
    outsideFace?: string;
};

const BentPanel = memo(function BentPanel({ panel, others, ruling, node, shape, progress, sheet, foldPlane, layer, ...props }: PanelProps) {
    const layout = useMemo(() => buildLayout(panel, others, ruling, sheet, props.thickness), [panel, others, ruling, sheet, props.thickness]);
    useEffect(
        () => () => {
            layout.geometry.dispose();
            layout.outline.dispose();
        },
        [layout],
    );

    useLayoutEffect(() => {
        // Paper glued on the board is thinner than it; layers are still counted in boards.
        const t = props.thickness * (panel.boardScale ?? 1);
        // Flaps that close flat against another panel sit one board further in per layer.
        const lift = stackLift(panel, layer, layerFade(node ? panelFoldProgress(node, progress) : progress, panel.stackFade)) * props.thickness;
        const inside = (foldPlane === 'center' ? t / 2 : 0) + lift;
        const outside = (foldPlane === 'center' ? t / 2 : t) - lift;
        placeLayout(layout, panel.id, shape, inside, outside, rolledUp(panel, progress) ? ruling : null);
    }, [layout, panel, ruling, shape, progress, node, layer, foldPlane, props.thickness]);

    const translucent = !!(props.transparent || props.xRay);
    const finish = props.finishProps;
    const edgeMap = props.construction === 'corrugated' ? (props.edgeTexture ?? null) : null;
    return (
        <>
            <mesh
                geometry={layout.geometry}
                castShadow={!translucent}
                receiveShadow
                onClick={(e) => {
                    e.stopPropagation();
                    props.onSelectPanel?.(faceIdOf(panel));
                }}
            >
                <PanelMaterials
                    insideColor={props.insideFace ?? props.insideColor}
                    outsideColor={finish?.foilTint ?? props.outsideFace ?? props.outsideColor}
                    insideTexture={props.insideTexture}
                    outsideTexture={props.outsideTexture}
                    bumpMap={props.bumpMap}
                    edgeMap={edgeMap}
                    finish={finish}
                    translucent={translucent}
                    xRay={props.xRay}
                    transparentPanel={props.transparent}
                    selected={props.selectedPanelId === faceIdOf(panel)}
                    doubleSidedEdges
                />
            </mesh>
            {!translucent && <PanelOutline geometry={layout.outline} thickness={props.thickness * (panel.boardScale ?? 1)} />}
        </>
    );
});

export default function BentPanels({ result, progress, faceColors, ...props }: Props) {
    const roots = useMemo(() => buildFoldTree(result.panels), [result]);
    const nodes = useMemo(() => {
        const map = new Map<string, FoldNode>();
        const walk = (n: FoldNode) => {
            map.set(n.panel.id, n);
            n.children.forEach(walk);
        };
        roots.forEach(walk);
        return map;
    }, [roots]);
    const shape = useMemo(() => foldShape(result.panels, progress, roots), [result, progress, roots]);
    const layers = useMemo(() => panelLayers(result.panels), [result]);
    const others = useMemo(() => new Map(result.panels.map((p) => [p.id, result.panels.filter((q) => q !== p).map((q) => q.polygon)])), [result]);
    const rulings = useMemo(() => new Map(result.panels.map((p) => [p.id, rulingDirection(result.panels, p.id)])), [result]);
    const sheet = result.overallSize;
    const foldPlane = result.foldPlane ?? 'inside';
    return (
        <>
            {result.panels.map((panel) => (
                <BentPanel
                    key={panel.id}
                    panel={panel}
                    others={others.get(panel.id)!}
                    ruling={rulings.get(panel.id) ?? null}
                    node={nodes.get(panel.id)}
                    shape={shape}
                    progress={progress}
                    sheet={sheet}
                    foldPlane={foldPlane}
                    layer={layers.get(panel.id) ?? 0}
                    insideFace={faceColorFor(faceColors, 'inside', faceIdOf(panel))}
                    outsideFace={faceColorFor(faceColors, 'outside', faceIdOf(panel))}
                    {...props}
                />
            ))}
        </>
    );
}
