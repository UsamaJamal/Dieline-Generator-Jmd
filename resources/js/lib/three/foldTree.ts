import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import type { BoxStyle, Panel, Pt } from '../../types/design';
import { centroid } from '../dieline/geometry';

/**
 * Turns flat dieline panels into a hinge tree the 3D view can fold.
 *
 * Mapping from the dieline (mm, Y down) to the 3D world (mm, Y up):
 *   dieline (x, y)  →  world (-x, 0, y)
 * The dieline is drawn as seen from the printed outside. In 3D the sheet lies on the XZ
 * plane printed side down (-Y), like a real sheet folded on a table, so seen from below
 * it must read the right way round: hence the mirrored X. Every fold lifts panels
 * upwards (+Y) and the printed side ends up outside the box.
 */
export type FoldNode = {
    panel: Panel;
    /** Hinge start point in dieline coordinates (the group's pivot). Root uses (0, 0). */
    origin: Pt;
    /** Pivot relative to the parent's pivot, in world units. */
    offset: [number, number, number];
    /** Unit hinge axis in world space, or null for the root. */
    axis: [number, number, number] | null;
    /** +1 or -1 so that a positive foldAngle always lifts the panel up (+Y). */
    sign: 1 | -1;
    /** [start, end] window in global progress (0..1) over which this panel folds. */
    stage: [number, number];
    /** Optional custom angle curve (in degrees) overriding monotonic 0..foldAngle interpolation. */
    angleDeg?: (progress: number) => number;
    children: FoldNode[];
};

function smoothstepRange(start: number, end: number, progress: number): number {
    const p = Math.max(0, Math.min(1, progress));
    if (p <= start) return 0;
    if (p >= end || end <= start) return 1;
    const t = (p - start) / (end - start);
    return t * t * (3 - 2 * t);
}

const MAILER_STAGES: Record<string, [number, number]> = {
    back: [0, 0.4],
    front: [0, 0.4],
    'side-left': [0, 0.4],
    'side-right': [0, 0.4],
    'ear-left': [0.2, 0.5],
    'ear-right': [0.2, 0.5],
    'front-inner': [0.36, 0.7],
    'side-left-inner': [0.36, 0.7],
    'side-right-inner': [0.36, 0.7],
    'lid-dust-left': [0.46, 0.78],
    'lid-dust-right': [0.46, 0.78],
    lid: [0.56, 0.98],
    'lid-front': [0.68, 1],
};

const TUCK_STAGES: Record<string, [number, number]> = {
    'side-1': [0, 0.42],
    front: [0, 0.42],
    'side-2': [0, 0.42],
    glue: [0, 0.42],
    'bottom-dust-1': [0.34, 0.6],
    'bottom-dust-2': [0.34, 0.6],
    'bottom-lid': [0.48, 0.76],
    'bottom-tuck': [0.58, 0.82],
    'top-dust-1': [0.48, 0.74],
    'top-dust-2': [0.48, 0.74],
    'top-lid': [0.64, 0.98],
    'top-tuck': [0.74, 1],
};

function makeStageResolver(panels: Panel[]) {
    const ids = new Set(panels.map((p) => p.id));
    const isMailer = ids.has('side-left-inner');
    const isTuck = ids.has('top-lid');
    const isBurger = ids.has('lid') && ids.has('lid-left');
    const isTray = !ids.has('lid') && [...ids].some((id) => id.startsWith('corner-'));
    const isSleeve = ids.has('bottom') && ids.has('top');
    const isRigidTray = [...ids].some((id) => id.includes('-ear-')) && [...ids].some((id) => id.includes('-turnin-'));

    return (panel: Panel, depth: number): [number, number] => {
        if (depth === 0) return [0, 1];
        if (isMailer && MAILER_STAGES[panel.id]) return MAILER_STAGES[panel.id];
        if (isTuck && TUCK_STAGES[panel.id]) return TUCK_STAGES[panel.id];
        if (isBurger) {
            // 1. Stand up all corner flaps ("naps") first
            if (panel.id.startsWith('corner-') || panel.id.startsWith('lid-corner-')) return [0, 0.25];
            // 2. Fold the walls that carry the corner flaps + tent center back
            if (panel.id === 'front' || panel.id === 'lid-front') return [0.25, 0.5];
            // 3. Fold the remaining side walls to form both open trays
            if (panel.id === 'left' || panel.id === 'right' || panel.id === 'lid-left' || panel.id === 'lid-right') {
                return [0.5, 0.75];
            }
            // 4. Fold the back wall and lid over to close the box
            if (panel.id === 'back' || panel.id === 'back-upper' || panel.id === 'lid') return [0.75, 1];
        }
        if (isTray) {
            if (panel.id === 'back' || panel.id === 'front') return [0, 0.6];
            if (panel.id.startsWith('corner-')) return [0.25, 0.85];
            if (panel.id === 'left' || panel.id === 'right') return [0.4, 1];
        }
        if (isSleeve) return [0, 1];
        if (isRigidTray) {
            if (panel.id.includes('-ear-')) return [0, 0.16];
            if (panel.id.includes('-turnin-left') || panel.id.includes('-turnin-right')) return [0.56, 0.78];
            if (panel.id.includes('-turnin-back') || panel.id.includes('-turnin-front')) return [0.78, 1];
            if (panel.id.includes('-turnin-')) return [0.78, 1];
            if (panel.id.endsWith('-back') || panel.id.endsWith('-front')) return [0.16, 0.34];
            if (panel.id.endsWith('-left') || panel.id.endsWith('-right')) return [0.34, 0.56];
        }
        if (depth === 1) return [0, 0.72];
        if (depth === 2) return [0.22, 0.9];
        return [0.38, 1];
    };
}

function makeAngleResolver(panels: Panel[]): ((panel: Panel) => ((progress: number) => number) | undefined) {
    const ids = new Set(panels.map((p) => p.id));
    const isBurger = ids.has('lid') && ids.has('lid-left') && ids.has('back-upper');
    if (!isBurger) return () => undefined;

    return (panel: Panel) => {
        // Step 2 (0.25..0.50): center back tents up (+75° / -150° / +75° so lid stays flat on floor).
        // Step 4 (0.75..1.00): back-upper unfolds (-150° -> 0°) while back & lid finish (75° -> 90°) to close.
        if (panel.id === 'back' || panel.id === 'lid') {
            return (p: number) => 75 * smoothstepRange(0.25, 0.5, p) + 15 * smoothstepRange(0.75, 1, p);
        }
        if (panel.id === 'back-upper') {
            return (p: number) => -150 * (smoothstepRange(0.25, 0.5, p) - smoothstepRange(0.75, 1, p));
        }
        return undefined;
    };
}

export function toWorld(p: Pt): Vector3 {
    return new Vector3(-p.x, 0, p.y);
}

export function buildFoldTree(panels: Panel[]): FoldNode[] {
    const byParent = new Map<string | undefined, Panel[]>();
    for (const panel of panels) {
        const key = panel.parentId && panels.some((p) => p.id === panel.parentId) ? panel.parentId : undefined;
        byParent.set(key, [...(byParent.get(key) ?? []), panel]);
    }

    const resolveStage = makeStageResolver(panels);
    const resolveAngle = makeAngleResolver(panels);
    const visited = new Set<string>();

    const build = (panel: Panel, parentOrigin: Pt, depth: number): FoldNode => {
        visited.add(panel.id);
        let origin: Pt = parentOrigin;
        let axis: FoldNode['axis'] = null;
        let sign: 1 | -1 = 1;

        if (panel.hinge && panel.parentId) {
            origin = panel.hinge.a;
            const u = toWorld(panel.hinge.b).sub(toWorld(panel.hinge.a)).normalize();
            const r = toWorld(centroid(panel.polygon)).sub(toWorld(panel.hinge.a));
            // Y component of u × r tells which way a positive rotation moves the panel.
            const lift = u.z * r.x - u.x * r.z;
            sign = lift >= 0 ? 1 : -1;
            axis = [u.x, u.y, u.z];
        }

        const children = (byParent.get(panel.id) ?? []).filter((c) => !visited.has(c.id)).map((c) => build(c, origin, depth + 1));

        return {
            panel,
            origin,
            offset: [-(origin.x - parentOrigin.x), 0, origin.y - parentOrigin.y],
            axis,
            sign,
            stage: resolveStage(panel, depth),
            angleDeg: resolveAngle(panel),
            children,
        };
    };

    return (byParent.get(undefined) ?? []).map((root) => build(root, { x: 0, y: 0 }, 0));
}

/** Smoothly maps global fold progress (0..1) into a single panel's stage window. */
export function panelFoldProgress(node: FoldNode, progress: number): number {
    return smoothstepRange(node.stage[0], node.stage[1], progress);
}

/** Rotation of one node for a given fold progress (0 = flat, 1 = fully folded). */
export function nodeQuaternion(node: FoldNode, progress: number): Quaternion {
    const q = new Quaternion();
    if (!node.axis) return q;
    const deg = node.angleDeg ? node.angleDeg(progress) : node.panel.foldAngle * panelFoldProgress(node, progress);
    const angle = ((deg * Math.PI) / 180) * node.sign;
    return q.setFromAxisAngle(new Vector3(...node.axis), angle);
}

/**
 * World matrices for every panel (maps a flat dieline point, in world coordinates, to its folded position).
 * Used by tests and later for click-to-select and camera framing.
 */
export function panelMatrices(roots: FoldNode[], progress: number): Map<string, Matrix4> {
    const out = new Map<string, Matrix4>();
    const walk = (node: FoldNode, parent: Matrix4) => {
        const local = new Matrix4().compose(new Vector3(...node.offset), nodeQuaternion(node, progress), new Vector3(1, 1, 1));
        const world = parent.clone().multiply(local);
        // Geometry is authored relative to the pivot, so shift by -origin before applying the node transform.
        const pivot = toWorld(node.origin);
        out.set(node.panel.id, world.clone().multiply(new Matrix4().makeTranslation(-pivot.x, 0, -pivot.z)));
        node.children.forEach((child) => walk(child, world));
    };
    roots.forEach((root) => walk(root, new Matrix4()));
    return out;
}

/**
 * Styles whose root panel is a wall rather than the base (tuck end cartons) are folded
 * lying on their back; this turns them upright, top closure up and front panel facing +Z.
 */
const UPRIGHT_STYLES: BoxStyle[] = ['reverse-tuck', 'straight-tuck', 'rsc', 'gable', 'carry-handle', 'flip-top', 'shopping-bag', 'polygon'];

/** Styles that sit upside down: the insert's top (the tray base) faces up with its legs below. */
const FLIPPED_STYLES: BoxStyle[] = ['insert'];

export function styleOrientation(style: BoxStyle | undefined): Quaternion {
    const q = new Quaternion();
    if (style && UPRIGHT_STYLES.includes(style)) {
        q.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
    } else if (style && FLIPPED_STYLES.includes(style)) {
        q.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
    }
    return q;
}

/** Bounding box of every panel at the given fold progress, after an optional orientation. */
export function foldedBounds(panels: Panel[], progress: number, orientation = new Quaternion()): Box3 {
    const matrices = panelMatrices(buildFoldTree(panels), progress);
    const rotate = new Matrix4().makeRotationFromQuaternion(orientation);
    const box = new Box3();
    for (const panel of panels) {
        const m = rotate.clone().multiply(matrices.get(panel.id)!);
        for (const p of panel.polygon) box.expandByPoint(toWorld(p).applyMatrix4(m));
    }
    return box;
}
