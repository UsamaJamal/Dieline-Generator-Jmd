import { Box3, Matrix4, Quaternion, Vector3, type BufferAttribute, type BufferGeometry, type InterleavedBufferAttribute } from 'three';
import type { Panel, Pt } from '../../types/design';
import { pointInPolygon } from '../dieline/geometry';
import type { AssemblyPiece } from './assembly';
import { hasCurvedFolds } from './foldShape';
import { buildFoldTree, panelFoldProgress, panelMatrices, toWorld, type FoldNode } from './foldTree';
import { layerFade, panelLayers, stackLift } from './layers';

const JOIN_TOLERANCE = 0.05;
type Segment = { a: Pt; b: Pt };

export function panelEdgeJoins(node: FoldNode): Segment[] {
    // A child owns the crease, but it must be plain on both sides of the join.
    const joins = [node, ...node.children].flatMap(({ panel }) => {
        const path = panel.hingePath ?? (panel.hinge ? [panel.hinge.a, panel.hinge.b] : []);
        return path.slice(1).map((b, i) => ({ a: path[i], b }));
    });
    return node.panel.joinedEdges ? joins.concat(node.panel.joinedEdges) : joins;
}

export function isPanelJoin(a: Pt, b: Pt, joins: Segment[]): boolean {
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    if (span < JOIN_TOLERANCE) return true;
    const dx = (b.x - a.x) / span;
    const dy = (b.y - a.y) / span;
    const along = (p: Pt) => (p.x - a.x) * dx + (p.y - a.y) * dy;
    const off = (p: Pt) => Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx);
    const ranges = joins
        .flatMap((join) => {
            if (off(join.a) > JOIN_TOLERANCE || off(join.b) > JOIN_TOLERANCE) return [];
            const x = along(join.a);
            const y = along(join.b);
            return [{ start: Math.min(x, y), end: Math.max(x, y) }];
        })
        .sort((p, q) => p.start - q.start);
    let covered = 0;
    for (const { start, end } of ranges) {
        if (start > covered + JOIN_TOLERANCE) break;
        covered = Math.max(covered, end);
    }
    return covered >= span - JOIN_TOLERANCE;
}

type Board = {
    panel: Panel;
    world: Matrix4;
    inverse: Matrix4;
    inside: number;
    outside: number;
    bounds: Box3;
    thickness: number;
};

function placedBoards(
    roots: FoldNode[],
    thickness: number,
    plane: 'inside' | 'center',
    layers: Map<string, number>,
    progress: number,
    pose = new Matrix4(),
): Board[] {
    const matrices = panelMatrices(roots, progress);
    const nodes: FoldNode[] = [];
    const visit = (node: FoldNode) => {
        nodes.push(node);
        node.children.forEach(visit);
    };
    roots.forEach(visit);
    return nodes.map((node) => {
        const panel = node.panel;
        const world = new Matrix4().multiplyMatrices(pose, matrices.get(panel.id)!);
        const inside =
            thickness *
            ((plane === 'center' ? 0.5 : 0) +
                stackLift(panel, layers.get(panel.id) ?? 0, layerFade(panelFoldProgress(node, progress), panel.stackFade)));
        const outside = inside - thickness;
        const bounds = new Box3();
        panel.polygon.forEach((p) => {
            bounds.expandByPoint(toWorld(p).setY(inside).applyMatrix4(world));
            bounds.expandByPoint(toWorld(p).setY(outside).applyMatrix4(world));
        });
        return { panel, world, inverse: world.clone().invert(), inside, outside, bounds, thickness };
    });
}

/** Uses the same transforms as the renderer, including a separate lid or sleeve.
 * A cut wall is capped only if its outward opening is backed over most of its span.
 */
export function assemblyEdgeCoverage(pieces: AssemblyPiece[], thickness: number): Map<string, EdgeCoverage> {
    const everyBoard: Board[] = [];
    const boardSets = new Map<string, Board[]>();
    for (const piece of pieces) {
        // A rigid skin or bent sheet is not the same solid as a flat extruded panel.
        if (piece.skin || hasCurvedFolds(piece.result.panels)) continue;
        const pose = new Matrix4().compose(new Vector3(...piece.position), piece.orientation, new Vector3(...(piece.scale ?? [1, 1, 1])));
        if (piece.hingeRotation) {
            const { axis, pivot, angle } = piece.hingeRotation;
            const shift = new Matrix4().makeTranslation(...pivot);
            const turn = new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromAxisAngle(new Vector3(...axis), angle));
            pose.premultiply(shift.multiply(turn).multiply(new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2])));
        }
        const panels = piece.result.panels;
        const boards = placedBoards(
            buildFoldTree(panels),
            piece.thickness ?? thickness,
            piece.result.foldPlane ?? 'inside',
            panelLayers(panels),
            piece.fold,
            pose,
        );
        everyBoard.push(...boards);
        if (!piece.plainEdges) boardSets.set(piece.key, boards);
    }
    return new Map([...boardSets].map(([key, boards]) => [key, checkCoverage(boards, everyBoard)]));
}

export function closedEdgeCoverage(
    roots: FoldNode[],
    thickness: number,
    plane: 'inside' | 'center',
    layers: Map<string, number>,
    progress: number,
): EdgeCoverage {
    const boards = placedBoards(roots, thickness, plane, layers, progress);
    return checkCoverage(boards, boards);
}

export type EdgeCoverage = (id: string, a: Pt, b: Pt, normalX: number, normalZ: number) => boolean;

function checkCoverage(ownBoards: Board[], everyBoard: Board[]): EdgeCoverage {
    const byId = new Map(ownBoards.map((board) => [board.panel.id, board]));
    const point = new Vector3();
    const local = new Vector3();
    const direction = new Vector3();
    const origin = new Vector3();
    const trial = new Vector3();
    const hasBoard = (p: Vector3, own: Board) =>
        everyBoard.some((other) => {
            if (other === own || !other.bounds.containsPoint(p)) return false;
            local.copy(p).applyMatrix4(other.inverse);
            if (local.y < other.outside || local.y > other.inside) return false;
            const flat = { x: -local.x, y: local.z };
            return pointInPolygon(flat, other.panel.polygon) && !(other.panel.holes ?? []).some((hole) => pointInPolygon(flat, hole));
        });

    return (id: string, a: Pt, b: Pt, normalX: number, normalZ: number): boolean => {
        const board = byId.get(id);
        if (!board || !Number.isFinite(board.thickness) || board.thickness <= 0) return false;
        const { thickness } = board;
        direction.set(normalX, 0, normalZ).transformDirection(board.world);
        let count = 0;
        for (const fraction of [0.12, 0.32, 0.5, 0.68, 0.88]) {
            const x = -(a.x + (b.x - a.x) * fraction);
            const z = a.y + (b.y - a.y) * fraction;
            // Probe through the thickness and along the outward normal. The limit
            // permits small model clearances, not a wall across an open box.
            let backed = 0;
            for (const level of [0.2, 0.5, 0.8]) {
                origin.set(x, board.outside + thickness * level, z).applyMatrix4(board.world);
                if ([0.08, 0.3, 0.6, 1, 1.45].some((gap) => hasBoard(point.copy(origin).addScaledVector(direction, thickness * gap), board)))
                    backed++;
            }
            // A flap seated directly against an overlapping liner also has a
            // finished-looking seam, even if the edge normal points into a gap.
            trial.set(x + normalX * thickness * 0.12, board.inside + thickness * 0.18, z + normalZ * thickness * 0.12).applyMatrix4(board.world);
            if (backed >= 2 || hasBoard(trial, board)) count++;
        }
        return count >= 4;
    };
}

/** Split non-indexed ExtrudeGeometry side quads into flute and plain edge materials. */
export function classifyExtrudedEdgeGroups(
    geometry: BufferGeometry,
    node: FoldNode,
    positions: BufferAttribute | InterleavedBufferAttribute = geometry.getAttribute('position'),
    edgeCoverage?: EdgeCoverage,
) {
    const sides = geometry.groups.find((group) => group.materialIndex === 1);
    if (!sides) return;
    const { x: ox, y: oy } = node.origin;
    const normals = geometry.getAttribute('normal');
    const joins = panelEdgeJoins(node);
    geometry.groups = geometry.groups.filter((group) => group !== sides);
    for (let i = sides.start; i < sides.start + sides.count; i += 6) {
        const a = { x: ox - positions.getX(i), y: oy + positions.getY(i) };
        const b = { x: ox - positions.getX(i + 1), y: oy + positions.getY(i + 1) };
        const plain = isPanelJoin(a, b, joins) || edgeCoverage?.(node.panel.id, a, b, normals.getX(i), normals.getY(i));
        const material = plain ? 3 : 1;
        const prev = geometry.groups[geometry.groups.length - 1];
        if (prev?.materialIndex === material && prev.start + prev.count === i) prev.count += 6;
        else geometry.addGroup(i, 6, material);
    }
}
