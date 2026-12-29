import type { Panel, Pt, SheetLabel } from '../../../types/design';
import { bounds, pt, translate } from '../geometry';

/** Space between the sheets laid out together (mm)… */
const SHEET_GAP = 30;
/** …plus this much above each row for the sheet names, written LABEL_GAP above the sheets (mm). */
const LABEL_SPACE = 30;
const LABEL_GAP = 8;

/** A group of panels moved so its top-left corner is at (x, y). */
export function place(group: Panel[], x: number, y: number): Panel[] {
    const box = bounds(group.map((p) => p.polygon));
    const dx = x - box.minX;
    const dy = y - box.minY;
    const move = (q: Pt) => pt(q.x + dx, q.y + dy);
    const moveSeg = (seg: { a: Pt; b: Pt }) => ({ a: move(seg.a), b: move(seg.b) });
    return group.map((p) => ({
        ...p,
        polygon: translate(p.polygon, dx, dy),
        ...(p.hinge ? { hinge: moveSeg(p.hinge) } : {}),
        ...(p.holes ? { holes: p.holes.map((hole) => translate(hole, dx, dy)) } : {}),
        ...(p.creases ? { creases: p.creases.map(moveSeg) } : {}),
        ...(p.slits ? { slits: p.slits.map(moveSeg) } : {}),
        ...(p.bends ? { bends: p.bends.map(moveSeg) } : {}),
        ...(p.roll ? { roll: { ...p.roll, ...moveSeg(p.roll) } } : {}),
    }));
}

/**
 * Several sheets shown together (a combined sheet, Pacdora style): one row per piece of the box,
 * its sheets side by side in columns (each column as wide as its widest sheet), each sheet named
 * above it.
 */
export function sheetGrid(rows: [name: string, panels: Panel[]][][], gap: number = SHEET_GAP, options: { packRows?: boolean } = {}): { panels: Panel[]; labels: SheetLabel[] } {
    const size = (group: Panel[]) => bounds(group.map((p) => p.polygon));
    const columns = Math.max(...rows.map((row) => row.length));
    const colX: number[] = [0];
    for (let c = 1; c < columns; c++) {
        const widest = Math.max(0, ...rows.map((row) => (row[c - 1] ? size(row[c - 1][1]).width : 0)));
        colX.push(colX[c - 1] + widest + gap);
    }
    const panels: Panel[] = [];
    const labels: SheetLabel[] = [];
    let y = 0;
    for (const row of rows) {
        // Pacdora 36012001 packs each row's sheets together instead of
        // aligning them under the widest sheet of the row above.
        let packedX = 0;
        row.forEach(([name, group], c) => {
            const x = options.packRows ? packedX : colX[c];
            panels.push(...place(group, x, y));
            labels.push({ text: name, x, y: y - LABEL_GAP, width: size(group).width });
            packedX += size(group).width + gap;
        });
        y += Math.max(...row.map(([, group]) => size(group).height)) + gap + LABEL_SPACE;
    }
    return { panels, labels };
}
