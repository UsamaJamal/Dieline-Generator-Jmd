import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import type { Panel, Pt } from '../../types/design';
import { centroid, pointInPolygon } from '../dieline/geometry';
import { arcPoint, bendArc, buildFoldTree, nodeLocalMatrix, panelFoldProgress, toWorld, type BendArc, type FoldNode } from './foldTree';

/**
 * Where every point of the sheet goes when folded: the one answer the 3D view, the clash check,
 * the bounds and the thumbnails all use.
 *
 * Most panels are rigid plates moved by one matrix (the hinge tree in foldTree.ts). Real board
 * also bends, and the shape then follows from physics rather than from stages:
 * - a 'bend' hinge with a `bendSpan` spreads its angle over a band of board, a cylinder;
 * - a panel with `curl` curls evenly from its hinge (a glue flap lying on a curved face);
 * - a sheet with `roll` rolls up into a tube about one line of it, and its edge strip curls in;
 * - a flap on a curved crease (`hingePath`) closes onto the mirror image of its parent's surface
 *   across the plane of the crease: the only shape board can take folded along a curve without
 *   stretching. Open, it simply carries on its parent's surface; over its foldStage it turns
 *   about the crease from one to the other, so a template orders its curved flaps like any others.
 */

export type Placed = { point: Vector3; normal: Vector3 };

export type FoldShape = {
    /** Folded position and inside normal (+Y of the flat sheet) of flat point `p` as part of panel `id`. */
    place(id: string, p: Pt): Placed;
    /** True when no single matrix moves the panel: it bends, curls or folds on a curved crease. */
    curved(id: string): boolean;
    /** The panel's rigid transform (exact unless `curved`). Maps toWorld(p) to its folded position. */
    matrix(id: string): Matrix4;
};

/** True when any panel bends, curls or folds on a curved crease (so a mesh must follow points). */
export function hasCurvedFolds(panels: Panel[]): boolean {
    return panels.some((p) => (p.hingeKind === 'bend' && !!p.bendSpan) || !!p.curl || (!!p.hingePath && !!p.parentId) || !!p.roll);
}

/**
 * Panels that can ever stop being flat plates: bent ones, the parents of bends (the band reaches
 * into them), curled ones and curved-crease flaps. Fixed per sheet, so meshes keep one layout.
 */
export function bendingPanels(panels: Panel[]): Set<string> {
    const out = new Set<string>();
    for (const p of panels) {
        if (p.hingeKind === 'bend' && p.bendSpan) {
            out.add(p.id);
            if (p.parentId) out.add(p.parentId);
        }
        if (p.curl || p.roll || (p.hingePath && p.parentId)) out.add(p.id);
    }
    return out;
}

/**
 * The direction (in the sheet) along which a bending panel stays straight: its rulings, parallel
 * to the bend's hinge. A curved-crease flap mirrors its parent's surface, so it has its parent's.
 * Null for a panel that does not bend.
 */
export function rulingDirection(panels: Panel[], id: string, seen = new Set<string>()): Pt | null {
    const panel = panels.find((p) => p.id === id);
    if (!panel || seen.has(id)) return null;
    seen.add(id);
    if (panel.roll) return { x: panel.roll.b.x - panel.roll.a.x, y: panel.roll.b.y - panel.roll.a.y };
    const along = (p: Panel) => (p.hinge ? { x: p.hinge.b.x - p.hinge.a.x, y: p.hinge.b.y - p.hinge.a.y } : null);
    if ((panel.hingeKind === 'bend' && panel.bendSpan) || panel.curl) return along(panel);
    const bentChild = panels.find((c) => c.parentId === id && c.hingeKind === 'bend' && c.bendSpan);
    if (bentChild) return along(bentChild);
    if (panel.hingePath && panel.parentId) return rulingDirection(panels, panel.parentId, seen);
    return null;
}

const UP = new Vector3(0, 1, 0);

/** Symmetric 3×3 eigen decomposition (Jacobi). Returns eigenvalues and column eigenvectors. */
function eigen3(m: number[][]): { values: number[]; vectors: Vector3[] } {
    const a = m.map((r) => [...r]);
    const v = [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
    ];
    for (let sweep = 0; sweep < 50; sweep++) {
        let off = 0;
        for (let p = 0; p < 3; p++) for (let q = p + 1; q < 3; q++) off += a[p][q] * a[p][q];
        if (off < 1e-18) break;
        for (let p = 0; p < 3; p++) {
            for (let q = p + 1; q < 3; q++) {
                if (Math.abs(a[p][q]) < 1e-15) continue;
                const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
                const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
                const c = 1 / Math.sqrt(t * t + 1);
                const s = t * c;
                for (let k = 0; k < 3; k++) {
                    const akp = a[k][p];
                    const akq = a[k][q];
                    a[k][p] = c * akp - s * akq;
                    a[k][q] = s * akp + c * akq;
                }
                for (let k = 0; k < 3; k++) {
                    const apk = a[p][k];
                    const aqk = a[q][k];
                    a[p][k] = c * apk - s * aqk;
                    a[q][k] = s * apk + c * aqk;
                }
                for (let k = 0; k < 3; k++) {
                    const vkp = v[k][p];
                    const vkq = v[k][q];
                    v[k][p] = c * vkp - s * vkq;
                    v[k][q] = s * vkp + c * vkq;
                }
            }
        }
    }
    return { values: [a[0][0], a[1][1], a[2][2]], vectors: [0, 1, 2].map((i) => new Vector3(v[0][i], v[1][i], v[2][i])) };
}

/** Plane through 3D points (least squares): centre and unit normal, or null when they lie on a line. */
function fitPlane(points: Vector3[]): { centre: Vector3; normal: Vector3 } | null {
    if (points.length < 3) return null;
    const centre = points.reduce((s, p) => s.add(p), new Vector3()).divideScalar(points.length);
    const m = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
    ];
    for (const p of points) {
        const d = [p.x - centre.x, p.y - centre.y, p.z - centre.z];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i][j] += d[i] * d[j];
    }
    const { values, vectors } = eigen3(m);
    const order = [0, 1, 2].sort((i, j) => values[i] - values[j]);
    // A straight crease (points on a line) has no plane of its own.
    if (values[order[1]] < 1e-6 * Math.max(values[order[2]], 1e-9)) return null;
    return { centre, normal: vectors[order[0]].normalize() };
}

/** Distance along the closest point of a polyline, as (segment index, fraction). */
function nearestOnPolyline(line: Pt[], p: Pt): { i: number; t: number; dist: number } {
    let best = { i: 0, t: 0, dist: Infinity };
    for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i];
        const b = line[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
        const dist = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
        if (dist < best.dist) best = { i, t, dist };
    }
    return best;
}

type Mirror = {
    centre: Vector3;
    normal: Vector3;
    /**
     * Each member's crease: flat, folded (on the parent's surface), its direction at each point
     * (smooth across the polyline's corners) and the gap at each point between it and the mirror.
     */
    creases: Map<string, { flat: Pt[]; image: Vector3[]; tangent: Vector3[]; gap: Vector3[]; turn: number[] }>;
};

/** Distance (mm, flat) from a curved crease over which a closing flap's points take up their own angle. */
const CREASE_BLEND = 1;

/** The angle `raw` moved by whole turns to lie within half a turn of `near`. */
function nearestBranch(raw: number, near: number): number {
    return raw + 2 * Math.PI * Math.round((near - raw) / (2 * Math.PI));
}

/** Curved-crease flaps joined by a `bends` edge (one piece of board) share one crease plane. */
function mirrorGroups(panels: Panel[]): string[][] {
    const ids = new Set(panels.map((p) => p.id));
    const flaps = panels.filter((p) => p.hingePath && p.parentId && ids.has(p.parentId));
    const parent = new Map(flaps.map((p) => [p.id, p.id]));
    const find = (id: string): string => (parent.get(id) === id ? id : find(parent.get(id)!));
    const near = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 1e-3 && Math.abs(a.y - b.y) < 1e-3;
    for (const a of flaps) {
        for (const edge of a.bends ?? []) {
            for (const b of flaps) {
                if (a === b) continue;
                if (b.polygon.some((q) => near(q, edge.a)) && b.polygon.some((q) => near(q, edge.b))) parent.set(find(a.id), find(b.id));
            }
        }
    }
    const groups = new Map<string, string[]>();
    for (const f of flaps) groups.set(find(f.id), [...(groups.get(find(f.id)) ?? []), f.id]);
    return [...groups.values()];
}

/** Distance (mm, flat) past the tube's end at which `p` lies on the strip that curls in; 0 on the wall. */
function pastRim(roll: NonNullable<Panel['roll']>, p: Pt): number {
    if (!roll.rim) return 0;
    const [from, to] = roll.rim.end === 'a' ? [roll.b, roll.a] : [roll.a, roll.b];
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    return Math.max(0, ((p.x - to.x) * (to.x - from.x) + (p.y - to.y) * (to.y - from.y)) / len);
}

/** Whether the panel has a part on the curling strip (its mesh must be fine across it, too). */
export function curlsIn(panel: Panel): boolean {
    return !!panel.roll?.rim && panel.polygon.some((p) => pastRim(panel.roll!, p) > 1e-6);
}

/** Whether a sheet that rolls into a tube is rolled right up, its two side edges meeting. */
export const rolledUp = (panel: Panel, progress: number) => !!panel.roll && progress >= panel.roll.stage[1];

const ramp = ([from, to]: [number, number], progress: number) => Math.max(0, Math.min(1, (progress - from) / Math.max(1e-6, to - from)));

/** Where a point of a sheet that rolls into a tube goes (see Panel.roll). */
function rolled(roll: NonNullable<Panel['roll']>, p: Pt, progress: number): Placed {
    const a = toWorld(roll.a);
    const u = toWorld(roll.b).sub(a);
    const length = u.length();
    u.divideScalar(length);
    const n = u.clone().cross(UP);
    const rel = toWorld(p).sub(a);
    // Round the tube: an arc of the sheet's own length, from flat to the full radius.
    const s = rel.dot(n);
    const k = ramp(roll.stage, progress) / roll.radius;
    const angle = k * s;
    const round = k > 1e-9 ? { side: Math.sin(angle) / k, up: (1 - Math.cos(angle)) / k } : { side: s, up: 0 };
    const inward = UP.clone().multiplyScalar(Math.cos(angle)).addScaledVector(n, -Math.sin(angle));
    const point = a.clone().addScaledVector(n, round.side).addScaledVector(UP, round.up);
    const past = pastRim(roll, p);
    if (!roll.rim || past <= 0) return { point: point.addScaledVector(u, rel.dot(u)), normal: inward };
    // Over the edge: half a turn of the curl, then straight on.
    const arc = Math.PI * roll.rim.radius;
    const turn = Math.PI * ramp(roll.rim.stage, progress);
    const on = Math.min(past, arc);
    const at = (turn * on) / arc;
    const curl = turn > 1e-6 ? arc / turn : 0;
    const along = (curl ? curl * Math.sin(at) : on) + (past - on) * Math.cos(at);
    const depth = (curl ? curl * (1 - Math.cos(at)) : 0) + (past - on) * Math.sin(at);
    const out = roll.rim.end === 'a' ? -1 : 1;
    return {
        point: point.addScaledVector(u, (out < 0 ? 0 : length) + out * along).addScaledVector(inward, depth),
        normal: inward.clone().multiplyScalar(Math.cos(at)).addScaledVector(u, -out * Math.sin(at)),
    };
}

export function foldShape(panels: Panel[], progress: number, roots: FoldNode[] = buildFoldTree(panels)): FoldShape {
    const nodes = new Map<string, FoldNode>();
    const groupM = new Map<string, Matrix4>();
    const hingeM = new Map<string, Matrix4>();
    const arcs = new Map<string, BendArc>();
    const walk = (node: FoldNode, parent: Matrix4) => {
        nodes.set(node.panel.id, node);
        hingeM.set(node.panel.id, parent.clone().multiply(new Matrix4().makeTranslation(...node.offset)));
        const arc = bendArc(node, progress);
        if (arc) arcs.set(node.panel.id, arc);
        const g = parent.clone().multiply(nodeLocalMatrix(node, progress));
        groupM.set(node.panel.id, g);
        node.children.forEach((c) => walk(c, g));
    };
    roots.forEach((r) => walk(r, new Matrix4()));

    const inFrame = (m: Matrix4, placed: Placed): Placed => ({
        point: placed.point.applyMatrix4(m),
        normal: placed.normal.transformDirection(m),
    });

    /** Curl of a panel: its own surface rolls from the hinge, in its own (group) frame. */
    const curlOf = (node: FoldNode) => {
        const curl = node.panel.curl;
        if (!curl || !node.axis) return null;
        const amount = curl.stage
            ? panelFoldProgress({ ...node, stage: curl.stage, panel: { ...node.panel, foldFollow: undefined } }, progress)
            : panelFoldProgress(node, progress);
        const angle = ((curl.angle * Math.PI) / 180) * amount;
        if (Math.abs(angle) < 1e-6) return null;
        const u = new Vector3(...node.axis);
        const pivot = toWorld(node.origin);
        const c = toWorld(centroid(node.panel.polygon)).sub(pivot);
        const n = c.sub(u.clone().multiplyScalar(c.dot(u))).normalize();
        const reach = Math.max(...node.panel.polygon.map((q) => toWorld(q).sub(pivot).dot(n)));
        return reach > 1e-6 ? { u, n, k: angle / reach } : null;
    };

    /** The panel's own surface (no mirroring): bends, curls and the rigid transform. */
    const surface = (id: string, p: Pt): Placed => {
        const node = nodes.get(id)!;
        if (node.panel.roll) return rolled(node.panel.roll, p, progress);
        const own = arcs.get(id);
        if (own) {
            const rel = toWorld(p).sub(toWorld(node.origin));
            if (rel.dot(own.n) < own.after) return inFrame(hingeM.get(id)!, arcPoint(own, rel));
        }
        for (const child of node.children) {
            const arc = arcs.get(child.panel.id);
            if (!arc) continue;
            const rel = toWorld(p).sub(toWorld(child.origin));
            const d = rel.dot(arc.n);
            if (d <= 0 && d > -arc.before) return inFrame(hingeM.get(child.panel.id)!, arcPoint(arc, rel));
        }
        const rel = toWorld(p).sub(toWorld(node.origin));
        const curl = curlOf(node);
        if (curl) {
            const along = rel.dot(curl.u);
            const d = Math.max(0, rel.dot(curl.n));
            const point = curl.u
                .clone()
                .multiplyScalar(along)
                .add(curl.n.clone().multiplyScalar(Math.sin(curl.k * d) / curl.k))
                .add(UP.clone().multiplyScalar((1 - Math.cos(curl.k * d)) / curl.k));
            const normal = UP.clone()
                .multiplyScalar(Math.cos(curl.k * d))
                .sub(curl.n.clone().multiplyScalar(Math.sin(curl.k * d)));
            return inFrame(groupM.get(id)!, { point, normal });
        }
        return inFrame(groupM.get(id)!, { point: rel, normal: UP.clone() });
    };

    /** Mirror image of a point across the crease plane (the closed flap), and its inside normal. */
    const reflect = (plane: { centre: Vector3; normal: Vector3 }, open: Placed, gap: Vector3): Placed => {
        const n = plane.normal;
        return {
            point: open.point
                .clone()
                .sub(n.clone().multiplyScalar(2 * open.point.clone().sub(plane.centre).dot(n)))
                .add(gap),
            // A mirror turns the board over: its inside face is the mirrored outside one.
            normal: open.normal
                .clone()
                .sub(n.clone().multiplyScalar(2 * open.normal.dot(n)))
                .negate(),
        };
    };
    const perpTo = (v: Vector3, axis: Vector3) => v.clone().sub(axis.clone().multiplyScalar(v.dot(axis)));

    const mirrors = new Map<string, Mirror | null>();
    for (const group of mirrorGroups(panels)) {
        const members = group.map((id) => panels.find((p) => p.id === id)!);
        const creaseImage = members.map((m) => m.hingePath!.map((q) => surface(m.parentId!, q).point));
        const plane = fitPlane(creaseImage.flat());
        const mirror: Mirror | null = plane && {
            ...plane,
            creases: new Map(
                members.map((m, i) => {
                    const flat = m.hingePath!;
                    const image = creaseImage[i];
                    const tangent = image.map((_, k, line) =>
                        line[Math.min(k + 1, line.length - 1)]
                            .clone()
                            .sub(line[Math.max(k - 1, 0)])
                            .normalize(),
                    );
                    // The crease's own points go to themselves; what the mirror misses is made up below.
                    const gap = image.map((q) => plane.normal.clone().multiplyScalar(2 * q.clone().sub(plane.centre).dot(plane.normal)));
                    // How far the board turns about the crease at each point, open → shut, always the way
                    // into the box (towards the parent's inside face). Measured just off the crease, on
                    // the flap's side. Near the middle of a pillow box's end that is close to half a turn,
                    // where an angle taken point by point flips between +180° and −180°: neighbours then
                    // swing opposite ways and the closing flap breaks into teeth. Every point's turn is
                    // kept on this branch.
                    const turn: (number | null)[] = flat.map((q, k) => {
                        const a = flat[Math.max(k - 1, 0)];
                        const b = flat[Math.min(k + 1, flat.length - 1)];
                        const len = Math.hypot(b.x - a.x, b.y - a.y);
                        if (len < 1e-9) return null;
                        const step = 0.3;
                        const side = [1, -1]
                            .map((s) => ({ x: q.x - (s * step * (b.y - a.y)) / len, y: q.y + (s * step * (b.x - a.x)) / len }))
                            .find((p) => pointInPolygon(p, m.polygon));
                        if (!side) return null;
                        const t = tangent[k];
                        if (t.lengthSq() < 1e-12) return null;
                        const open = surface(m.parentId!, side);
                        const u = perpTo(open.point.clone().sub(image[k]), t);
                        const v = perpTo(reflect(plane, open, gap[k]).point.sub(image[k]), t);
                        if (u.lengthSq() < 1e-12 || v.lengthSq() < 1e-12) return null;
                        const raw = Math.atan2(u.clone().cross(v).dot(t), u.dot(v));
                        const inward = t.clone().cross(u).dot(surface(m.parentId!, q).normal) >= 0;
                        if (inward) return raw < 0 ? raw + 2 * Math.PI : raw;
                        return raw > 0 ? raw - 2 * Math.PI : raw;
                    });
                    // Corners where neither side lies in the flap take their neighbour's turn.
                    const known = turn.findIndex((x) => x !== null);
                    for (let k = 0; k < turn.length; k++) turn[k] ??= k > 0 ? turn[k - 1] : known >= 0 ? turn[known] : 0;
                    return [m.id, { flat, image, tangent, gap, turn: turn as number[] }];
                }),
            ),
        };
        for (const id of group) mirrors.set(id, mirror);
    }

    const place = (id: string, p: Pt): Placed => {
        const node = nodes.get(id);
        if (!node) return { point: toWorld(p), normal: UP.clone() };
        if (!mirrors.has(id)) return surface(id, p);
        // Unfolded, a curved-crease flap simply carries on its parent's surface.
        const open = surface(node.panel.parentId!, p);
        const mirror = mirrors.get(id);
        const amount = panelFoldProgress(node, progress);
        if (!mirror || amount <= 0) return open;
        const crease = mirror.creases.get(id)!;
        const hit = nearestOnPolyline(crease.flat, p);
        const next = Math.min(hit.i + 1, crease.flat.length - 1);
        // Closed: the mirror image, carrying the crease's gap from a plane so it stays on its crease.
        const { point: shut, normal: shutNormal } = reflect(mirror, open, crease.gap[hit.i].clone().lerp(crease.gap[next], hit.t));
        if (amount >= 1) return { point: shut, normal: shutNormal };
        // On the way: turn about the crease's tangent at the nearest crease point, open → closed.
        const c = crease.image[hit.i].clone().lerp(crease.image[next], hit.t);
        // The turning axis follows the crease smoothly: a per-segment axis would kink the flap into steps.
        const tangent = crease.tangent[hit.i].clone().lerp(crease.tangent[next], hit.t);
        if (tangent.lengthSq() < 1e-12) return amount < 0.5 ? open : { point: shut, normal: shutNormal };
        tangent.normalize();
        const a = open.point.clone().sub(c);
        const b = shut.clone().sub(c);
        const aPerp = perpTo(a, tangent);
        const bPerp = perpTo(b, tangent);
        // The crease's turn here, the way into the box; this point's own angle is kept on its branch.
        // On (and right by) the crease a point barely moves, so its own offset is mostly the chord's
        // sag between crease points and says nothing of the angle: there it turns with the board
        // beside it, handing over to its own angle within a millimetre (the two agree in the limit).
        // Without this crease vertices hardly turned, kept the open normal and lit as a row of teeth.
        const creaseTurn = crease.turn[hit.i] + (crease.turn[next] - crease.turn[hit.i]) * hit.t;
        const own = aPerp.lengthSq() > 1e-12 && bPerp.lengthSq() > 1e-12 ? nearestBranch(Math.atan2(aPerp.clone().cross(bPerp).dot(tangent), aPerp.dot(bPerp)), creaseTurn) : creaseTurn;
        const angle = creaseTurn + (own - creaseTurn) * Math.min(1, hit.dist / CREASE_BLEND);
        const turn = new Quaternion().setFromAxisAngle(tangent, angle * amount);
        const point = c.add(a.applyQuaternion(turn)).add(tangent.multiplyScalar((b.dot(tangent) - a.dot(tangent)) * amount));
        return { point, normal: open.normal.clone().applyQuaternion(turn) };
    };

    const curvedIds = new Set<string>();
    for (const [id, node] of nodes) {
        if (node.panel.roll || arcs.has(id) || mirrors.has(id) || curlOf(node) || node.children.some((c) => arcs.has(c.panel.id))) curvedIds.add(id);
    }

    return {
        place,
        curved: (id) => curvedIds.has(id),
        matrix: (id) => {
            const node = nodes.get(id)!;
            const pivot = toWorld(node.origin);
            return groupM
                .get(id)!
                .clone()
                .multiply(new Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
        },
    };
}

/** The outline with extra points every `step` mm, so a bent outline is followed closely. */
export function densify(ring: Pt[], step: number): Pt[] {
    const out: Pt[] = [];
    ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
        for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    });
    return out;
}

/** Bounding box of every panel at the given fold progress, after an optional orientation. */
export function foldedBounds(panels: Panel[], progress: number, orientation = new Quaternion()): Box3 {
    const shape = foldShape(panels, progress);
    const rotate = new Matrix4().makeRotationFromQuaternion(orientation);
    const box = new Box3();
    for (const panel of panels) {
        const outline = shape.curved(panel.id) ? densify(panel.polygon, curlsIn(panel) ? 1 : 5) : panel.polygon;
        for (const p of outline) box.expandByPoint(shape.place(panel.id, p).point.applyMatrix4(rotate));
    }
    return box;
}

/**
 * The turn that sets a box that bends down on the middle of its root face (the root panel and
 * the panels bent onto it), inside facing up. Identity when nothing bends, so every flat-panel
 * box keeps sitting on its root panel exactly as before.
 */
export function restingTurn(panels: Panel[], progress: number): Quaternion {
    if (!hasCurvedFolds(panels)) return new Quaternion();
    const roots = buildFoldTree(panels);
    if (!roots.length) return new Quaternion();
    const shape = foldShape(panels, progress, roots);
    const face: Panel[] = [];
    const collect = (node: FoldNode) => {
        face.push(node.panel);
        node.children.filter((c) => c.panel.hingeKind === 'bend').forEach(collect);
    };
    collect(roots[0]);
    const normal = new Vector3();
    for (const panel of face) for (const q of densify(panel.polygon, 5)) normal.add(shape.place(panel.id, q).normal);
    if (normal.lengthSq() < 1e-12) return new Quaternion();
    return new Quaternion().setFromUnitVectors(normal.normalize(), UP);
}
