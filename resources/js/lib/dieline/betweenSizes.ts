import type { Panel, Pt } from '../../types/design';
import { bleedOf, type Measured } from './betweenGrades';
import { polygonToPath, pt, type Segment } from './geometry';
import { svgPathToPolylines } from './svgPath';

/**
 * A measured drawing in another size. A box of another length, width or depth has the same corners, locks and slots;
 * only what lies between them gets longer or shorter. So a drawing measured at one size is drawn at another by
 * stretching it in zones: `[from, to, add]` makes the part between two measured coordinates `add` mm longer and moves
 * everything after it along. The box's own file says where its zones lie and by what rule each grows, and the sheets
 * it gives are compared in customSize.test.ts.
 */
export type Zone = readonly [from: number, to: number, add: number];
/** The zones along and down the sheet that one face, or one score, goes by. */
export type Zones = { x: readonly Zone[]; y: readonly Zone[] };

export const stretched = (v: number, zones: readonly Zone[]) =>
    zones.reduce((sum, [from, to, add]) => sum + add * Math.max(0, Math.min(1, (v - from) / (to - from))), v);

/**
 * `row` in another size: `faces` and `scores` give the zones by index. `glue` is the face its print does not go round.
 */
export function resized<T extends Measured & { scores: readonly (readonly number[])[]; faces: readonly string[] }>(
    row: T, zones: { faces: (index: number) => Zones; scores: (index: number) => Zones }, glue?: number,
): T {
    const at = ({ x, y }: Zones, px: number, py: number) => pt(stretched(px, x), stretched(py, y));
    const faces = row.faces.map((d, i) => svgPathToPolylines(d, { precise: true })
        .map((ring) => polygonToPath(ring.pts.map((q) => at(zones.faces(i), q.x, q.y)))).join(' '));
    const scores = row.scores.map((s, i) => {
        const [a, b] = [at(zones.scores(i), s[0], s[1]), at(zones.scores(i), s[2], s[3])];
        return [a.x, a.y, b.x, b.y];
    });
    const made = { ...row, faces, scores } as T;
    return { ...made, bleed: bleedOf(made, row.bleedMm, glue) };
}

/** The same for a net of panels: `zones` gives those of a panel's outline and creases, and of its holes. */
export function resizedPanels(panels: readonly Panel[], zones: (id: string, hole: boolean) => Zones): Panel[] {
    return panels.map((panel) => {
        const by = (hole: boolean) => {
            const { x, y } = zones(panel.id, hole);
            return (q: Pt) => pt(stretched(q.x, x), stretched(q.y, y));
        };
        const [edge, hole] = [by(false), by(true)];
        const line = (s: Segment): Segment => ({ ...s, a: edge(s.a), b: edge(s.b) });
        return {
            ...panel,
            polygon: panel.polygon.map(edge),
            ...(panel.hinge && { hinge: line(panel.hinge) }),
            ...(panel.creases && { creases: panel.creases.map(line) }),
            ...(panel.slits && { slits: panel.slits.map(line) }),
            ...(panel.holes && { holes: panel.holes.map((ring) => ring.map(hole)) }),
        };
    });
}

/** The edge of the print `mm` round a net of panels but for the glue flap, laid out as the measured ones are. */
export const printEdge = (panels: readonly Panel[], mm: number, glue = 'glue') =>
    bleedOf({ faces: panels.filter((p) => p.id !== glue).map((p) => polygonToPath(p.polygon)) }, mm);
