import type { DielineResult, DielineSizeSpec, Panel, Pt, SheetLabel } from '../../types/design';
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

const round2 = (v: number) => Math.round(v * 100) / 100;

/** A perforated fold: cuts this long (mm) with gaps this long between them. */
export const PERFORATION_CUT = 2.5;
export const PERFORATION_GAP = 2.5;

/** The short cuts of a perforated stretch, centred on it, with a gap at each end. */
export function perforationDashes(s: Segment, count?: number): Segment[] {
    const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
    const period = PERFORATION_CUT + PERFORATION_GAP;
    const n = count === undefined ? Math.floor((len - PERFORATION_GAP) / period)
        : Math.min(count, Math.floor((len + PERFORATION_GAP) / period));
    if (n < 1) return [];
    const start = (len - (n * period - PERFORATION_GAP)) / 2;
    const at = (d: number) => roundPt({ x: s.a.x + ((s.b.x - s.a.x) * d) / len, y: s.a.y + ((s.b.y - s.a.y) * d) / len });
    return Array.from({ length: n }, (_, i) => ({ a: at(start + i * period), b: at(start + i * period + PERFORATION_CUT) }));
}

/** Print defaults, in mm. */
export const BLEED_MM = 3;
export const SAFE_MM = 3;

export type BuildOptions = {
    /** Parts of fold lines that are cut through: the panels are drawn along them as well. */
    cutAlongHinges?: Segment[];
    /** Optional print outline adjustment before offsetting, in sheet coordinates. */
    bleedPolygon?: (panel: Panel) => Pt[];
    bleed?: number;
    /** The bleed runs round the glue flap as well, where Pacdora draws it so (103010; 128020's sleeve glue flap). */
    bleedGlue?: boolean;
    /** Areas added to the bleed, in sheet coordinates: a corner drawn to a point where the offset would blunt it. */
    bleedExtra?: Pt[][];
    /** The bleed is the customer's own and can be wide: keep its outline free of spurs. */
    tidyBleed?: boolean;
    /** Pacdora DXF bleed wraps the glue flap too (106010). */
    bleedIncludesGlue?: boolean;
    /** Glue flaps by panel id, where the id does not say so itself: no bleed round them. */
    bleedSkips?: string[];
    safe?: number;
    parts?: string[];
    foldPlane?: DielineResult['foldPlane'];
    sizes?: DielineSizeSpec;
    /** Show the parts together on one sheet (DielineResult.combinedSheet), with these names. */
    combinedSheet?: boolean;
    /** Overall arrows and sheet stats per piece, not the combined sheet (36601001). */
    perPieceOverallSize?: true;
    sheetLabels?: SheetLabel[];
    /** Creases on hole edges that replace those edges in the cut path. */
    creaseHoleEdges?: Segment[];
    /** Panels cut out of another one's hole (doors in a wall): an edge they share with it is cut once. */
    fillsHole?: (panel: Panel) => boolean;
    /** Keep each hinge as its own crease segment (112700 Art 200: dust and lid hinges are collinear). */
    keepCreasesSeparate?: boolean;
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
        ...(p.joinedEdges ? { joinedEdges: p.joinedEdges.map(moveSeg) } : {}),
        ...(p.solidCreases ? { solidCreases: p.solidCreases.map(moveSeg) } : {}),
        ...(p.slits ? { slits: p.slits.map(moveSeg) } : {}),
        ...(p.hingePath ? { hingePath: move(p.hingePath) } : {}),
        ...(p.bends ? { bends: p.bends.map(moveSeg) } : {}),
        ...(p.roll ? { roll: { ...p.roll, ...moveSeg(p.roll) } } : {}),
        ...(p.perforations ? { perforations: p.perforations.map(moveSeg) } : {}),
        ...(p.hingeGaps ? { hingeGaps: p.hingeGaps.map(moveSeg) } : {}),
    }));

    // The fold line of each panel as drawn on the sheet: the curved path when there is one.
    const foldLine = (p: Panel): Segment[] => {
        if (p.hingePath) return p.hingePath.slice(1).map((b, i) => ({ a: p.hingePath![i], b }));
        return p.hinge ? [{ a: p.hinge.a, b: p.hinge.b }] : [];
    };
    const hinges: Segment[] = panels.flatMap((p) => (p.hingeKind === 'bend' || p.hingeKind === 'glued' ? [] : foldLine(p)));
    const extraCreases: Segment[] = panels.flatMap((p) => p.creases ?? []);
    const solidCreases: Segment[] = panels.flatMap((p) => p.solidCreases ?? []);
    const perforated: Segment[] = panels.flatMap((p) => p.perforations ?? []);
    const uncut: Segment[] = panels.flatMap((p) => [...(p.hingeKind === 'bend' ? foldLine(p) : []), ...(p.bends ?? []), ...(p.perforations ?? [])]);
    // A piece of a wall left standing in a hole the same shape (the corner of a lock's slit): the hole's edge is
    // its outline, cut but for the line where the piece joins the wall.
    const islands = panels.filter((p) => p.hingeKind === 'bend' && p.faceOf && p.faceOf === p.parentId && panels.some((q) => q.id === p.parentId && q.holes?.some((h) => JSON.stringify(h) === JSON.stringify(p.polygon))));
    const edges = panels.filter((p) => !islands.includes(p)).flatMap((p) => polygonEdges(p.polygon));
    const slits: Segment[] = panels.flatMap((p) => p.slits ?? []);
    const holeEdges = panels.flatMap((p) => (p.holes ?? []).flatMap(polygonEdges));
    const creaseHoleEdges = (options.creaseHoleEdges ?? []).map(moveSeg);
    const cutHoleEdges = mergeSegments(holeEdges, [...creaseHoleEdges, ...islands.flatMap(foldLine), ...panels.filter((p) => options.fillsHole?.(p)).flatMap((p) => polygonEdges(p.polygon))]);

    // Slits merge with the outline so the part of a nick that runs along a panel edge is drawn once.
    const cutSegments = [
        ...mergeSegments([...edges, ...slits], [...(options.cutAlongHinges ? mergeSegments([...hinges, ...extraCreases], options.cutAlongHinges.map(moveSeg)) : [...hinges, ...extraCreases]), ...uncut]),
        ...cutHoleEdges,
        ...panels.flatMap(p => p.perforations?.flatMap(s => perforationDashes(s, p.perforationCount)) ?? []),
    ];
    // A crease stops where a hole cuts along it (a lock slot on a wall's crease), or a cut just beside it.
    // Put back on the panel's own crease: rounded to the sheet's precision, a gap on a slanting crease is a hair off its line.
    const onHinge = (h: Segment | undefined, q: Pt): Pt => {
        if (!h) return q;
        const [dx, dy] = [h.b.x - h.a.x, h.b.y - h.a.y];
        const u = ((q.x - h.a.x) * dx + (q.y - h.a.y) * dy) / (dx * dx + dy * dy || 1);
        return { x: h.a.x + u * dx, y: h.a.y + u * dy };
    };
    const gaps: Segment[] = panels.flatMap((p) => (p.hingeGaps ?? []).map((g) => ({ a: onHinge(p.hinge, g.a), b: onHinge(p.hinge, g.b) })));
    const creaseSegments = options.keepCreasesSeparate
        ? [...hinges, ...extraCreases, ...creaseHoleEdges].flatMap((s) => mergeSegments([s], [...perforated, ...cutHoleEdges, ...gaps]))
        : mergeSegments([...hinges, ...extraCreases, ...creaseHoleEdges], [...perforated, ...cutHoleEdges, ...gaps]);

    // Glue flaps are unprinted so ink does not block adhesion; bleed wraps printable panels only,
    // unless the reference wraps it round the glue flap as well (128020 sleeve).
    // Chipboard sheets (`*-board` parts) are cut, not printed: no bleed or safe zone.
    const board = (p: Panel) => !!p.part?.endsWith('-board');
    const printable = panels.filter((p) => (options.bleedIncludesGlue || options.bleedGlue || (p.id !== 'glue' && !p.id.endsWith('-glue'))) && !options.bleedSkips?.includes(p.id) && !board(p));
    const outline = union((printable.length ? printable : panels).map((p) => options.bleedPolygon?.(p) ?? p.polygon));
    const grown = offset(outline, bleed, options.tidyBleed);
    const bleedPolys = options.bleedExtra ? union([...grown, ...options.bleedExtra.map(move)]) : grown;
    const safePolys = offset(safeAreas(panels.some((p) => !board(p)) ? panels.filter((p) => !board(p)) : panels), -safe);
    // offset() merges overlapping results; panels only touch at edges so shrinking keeps them apart.

    const size = bounds(panels.map((p) => p.polygon));

    return {
        panels,
        cutPath: segmentsToPath(cutSegments),
        creasePaths: creaseSegments.map(segmentToPath),
        ...(solidCreases.length ? { solidCreasePaths: mergeSegments(solidCreases, [...perforated, ...holeEdges]).map(segmentToPath) } : {}),
        bleedPath: polygonsToPath(bleedPolys),
        ...(options.bleed !== undefined ? { bleed } : {}),
        ...(options.bleedGlue ? { bleedGlue: true } : {}),
        safePath: polygonsToPath(safePolys),
        overallSize: { width: size.width, height: size.height },
        ...(options.foldPlane ? { foldPlane: options.foldPlane } : {}),
        ...(options.sizes ? { sizes: options.sizes } : {}),
        ...(options.parts ? { parts: options.parts } : {}),
        ...(options.combinedSheet ? { combinedSheet: true } : {}),
        ...(options.perPieceOverallSize ? { perPieceOverallSize: true as const } : {}),
        ...(options.sheetLabels ? { sheetLabels: options.sheetLabels.map((l) => ({ ...l, x: round2(l.x + dx), y: round2(l.y + dy) })) } : {}),
    };
}

/**
 * The sheet's height added up from its parts, top to bottom, as Pacdora adds it. The size is the same; only the last
 * digit of a height that falls exactly between two hundredths follows Pacdora's: 242.025 is written 242.02 there, 241.425 is 241.43.
 */
export function withHeightOf(result: DielineResult, parts: number[]): DielineResult {
    const height = parts.reduce((sum, part) => sum + part, 0);
    // Where a limit changed a part, the drawing is right.
    return Math.abs(height - result.overallSize.height) < 0.001 ? { ...result, overallSize: { ...result.overallSize, height } } : result;
}

export type SheetBox = { part?: string; x: number; y: number; width: number; height: number };

/** The sizes the editor marks round a sheet: the nominal ones Pacdora names where they are not the cut's own, else sheetBoxes. */
export const markedBoxes = (result: DielineResult): SheetBox[] => result.editorStack ?? result.editorPieces ?? sheetBoxes(result);

/**
 * The pieces an overall size is given for, left to right: each of the two when a sheet shows two
 * parts side by side (drawer + sleeve, lid + base; they are cut apart, so their common size means
 * nothing), otherwise the whole sheet.
 */
export function sheetBoxes(result: DielineResult): SheetBox[] {
    const { width, height } = result.overallSize;
    // Two cut-apart pieces each keep their own overall size, as Pacdora
    // arrows them: a drawer and its sleeve (128020 at white 350 g: sleeve
    // 343.6 x 628.7, tray 631.5 x 531.5) and FEFCO 0300's base and lid
    // (160010 at E-flute: base 424 x 326, lid 433 x 336.5). The combined
    // size stays in overallSize (0300: 872 x 336.5, the two pieces plus
    // the 15 mm spacing; 128020: 995.1 x 761.2, i.e. Pacdora's
    // 1001.1 x 767.2 design area at 3 mm bleed).
    const cutApart = result.parts?.length === 2
        && ((result.parts.includes('sleeve') && result.parts.includes('drawer'))
            || (result.parts.includes('sleeve') && result.parts.includes('tray'))
            || (result.parts.includes('base') && result.parts.includes('lid')));
    if (result.combinedSheet && !cutApart) return [{ x: 0, y: 0, width, height }];
    const parts = [...new Set(result.panels.map((p) => p.part))];
    // 36601001 shows its four pieces in a grid; each piece gets its own overall size.
    if (result.perPieceOverallSize) {
        const ordered = (result.parts ?? []).filter((part) => parts.includes(part));
        const boxes = (ordered.length ? ordered : parts.filter((part): part is string => !!part)).map((part): SheetBox => {
            const b = bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
            return { part, x: b.minX, y: b.minY, width: b.width, height: b.height };
        });
        if (boxes.length > 1) return boxes;
    }
    if (parts.length === 2 && parts[0] && parts[1]) {
        const boxes = parts
            .map((part): SheetBox => {
                const b = bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
                return { part, x: b.minX, y: b.minY, width: b.width, height: b.height };
            })
            .sort((a, b) => a.x - b.x);
        if (boxes[0].x + boxes[0].width <= boxes[1].x) return boxes;
    }
    return [{ x: 0, y: 0, width, height }];
}
