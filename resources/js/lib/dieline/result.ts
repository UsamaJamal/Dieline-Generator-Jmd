import type { DielineResult, DielineSizeSpec, Panel, Pt } from '../../types/design';
import {
    bounds,
    mergeSegments,
    offset,
    polygonEdges,
    polygonsToPath,
    roundPt,
    segmentToPath,
    segmentsToPath,
    translate,
    union,
    type Segment,
} from './geometry';

/** Print defaults, in mm. */
export const BLEED_MM = 3;
export const SAFE_MM = 3;

export type BuildOptions = {
    bleed?: number;
    safe?: number;
    parts?: string[];
    foldPlane?: DielineResult['foldPlane'];
    sizes?: DielineSizeSpec;
};

/**
 * The areas the safe zone shrinks, one per piece of board between creases: a panel joined to its
 * parent by a sharp bend (a 'bend' hinge without a bend span: no crease, no cut, e.g. a snap lock
 * tab) is one face with it, so the safe line runs round both and not across the join.
 */
function safeAreas(panels: Panel[]): Pt[][] {
    const merged = (p: Panel) => p.hingeKind === 'bend' && !p.bendSpan && !!p.parentId && panels.some((q) => q.id === p.parentId);
    const root = (p: Panel): string => (merged(p) ? root(panels.find((q) => q.id === p.parentId)!) : p.id);
    const groups = new Map<string, Pt[][]>();
    for (const p of panels) groups.set(root(p), [...(groups.get(root(p)) ?? []), p.polygon]);
    return [...groups.values()].flatMap((polys) => (polys.length === 1 ? polys : union(polys)));
}

/**
 * Turn a list of panels (with hinges) into a full DielineResult:
 * - panels are moved so the cut outline starts at (0, 0)
 * - cut lines = every panel edge except the hinges, with shared edges drawn once
 * - crease lines = the hinges
 * - bleed = outer outline grown by `bleed`; safe = each panel shrunk by `safe`
 */
export function buildDielineResult(rawPanels: Panel[], options: BuildOptions = {}): DielineResult {
    const bleed = options.bleed ?? BLEED_MM;
    const safe = options.safe ?? SAFE_MM;

    const b = bounds(rawPanels.map((p) => p.polygon));
    const dx = -b.minX;
    const dy = -b.minY;

    const move = (poly: Pt[]) => translate(poly, dx, dy).map((q) => roundPt(q));
    const moveSeg = (s: Segment): Segment => ({ a: roundPt({ x: s.a.x + dx, y: s.a.y + dy }), b: roundPt({ x: s.b.x + dx, y: s.b.y + dy }) });

    const panels: Panel[] = rawPanels.map((p) => ({
        ...p,
        polygon: move(p.polygon),
        hinge: p.hinge ? moveSeg(p.hinge) : undefined,
        ...(p.holes ? { holes: p.holes.map(move) } : {}),
        ...(p.creases ? { creases: p.creases.map(moveSeg) } : {}),
        ...(p.slits ? { slits: p.slits.map(moveSeg) } : {}),
        ...(p.hingePath ? { hingePath: move(p.hingePath) } : {}),
        ...(p.bends ? { bends: p.bends.map(moveSeg) } : {}),
    }));

    // The fold line of each panel as drawn on the sheet: the curved path when there is one.
    const foldLine = (p: Panel): Segment[] => {
        if (p.hingePath) return p.hingePath.slice(1).map((b, i) => ({ a: p.hingePath![i], b }));
        return p.hinge ? [{ a: p.hinge.a, b: p.hinge.b }] : [];
    };
    const hinges: Segment[] = panels.flatMap((p) => (p.hingeKind === 'bend' ? [] : foldLine(p)));
    const extraCreases: Segment[] = panels.flatMap((p) => p.creases ?? []);
    const uncut: Segment[] = panels.flatMap((p) => [...(p.hingeKind === 'bend' ? foldLine(p) : []), ...(p.bends ?? [])]);
    const edges = panels.flatMap((p) => polygonEdges(p.polygon));
    const slits: Segment[] = panels.flatMap((p) => p.slits ?? []);
    const holeEdges = panels.flatMap((p) => (p.holes ?? []).flatMap(polygonEdges));

    // Slits merge with the outline so the part of a nick that runs along a panel edge is drawn once.
    const cutSegments = [...mergeSegments([...edges, ...slits], [...hinges, ...extraCreases, ...uncut]), ...mergeSegments(holeEdges)];
    const creaseSegments = mergeSegments([...hinges, ...extraCreases]);

    // Glue flaps are unprinted so ink does not block adhesion; bleed wraps printable panels only.
    const printable = panels.filter((p) => p.id !== 'glue' && !p.id.endsWith('-glue'));
    const outline = union((printable.length ? printable : panels).map((p) => p.polygon));
    const bleedPolys = offset(outline, bleed);
    const safePolys = offset(safeAreas(panels), -safe);
    // offset() merges overlapping results; panels only touch at edges so shrinking keeps them apart.

    const size = bounds(panels.map((p) => p.polygon));

    return {
        panels,
        cutPath: segmentsToPath(cutSegments),
        creasePaths: creaseSegments.map(segmentToPath),
        bleedPath: polygonsToPath(bleedPolys),
        safePath: polygonsToPath(safePolys),
        overallSize: { width: size.width, height: size.height },
        ...(options.foldPlane ? { foldPlane: options.foldPlane } : {}),
        ...(options.sizes ? { sizes: options.sizes } : {}),
        ...(options.parts ? { parts: options.parts } : {}),
    };
}
