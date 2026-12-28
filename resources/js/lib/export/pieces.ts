import type { DielineResult } from '../../types/design';
import { sheetBoxes } from '../dieline/result';

export type PieceBox = { name: string; part?: string; x: number; y: number; width: number; height: number };

const PART_NAMES: Record<string, string> = {
    base: 'Base',
    lid: 'Lid',
    sleeve: 'Sleeve',
    // The drawer's tray piece; "Drawer" alone reads as the whole box.
    drawer: 'Drawer tray',
    tray: 'Tray',
    liner: 'Liner',
};

const prettify = (part: string) => part.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/**
 * The cut-apart pieces of a combined sheet, for per-piece dimension labels
 * in the SVG/DXF exports: the two side-by-side pieces sheetBoxes reports
 * (FEFCO 0300 base/lid, Drawer sleeve/tray), or every labelled piece of a
 * combined layout (Flip Top Magnetic's six boards/wraps, named by its
 * sheetLabels in parts order). Single-piece sheets return []: their overall
 * size already says it.
 */
export function pieceBoxes(result: DielineResult): PieceBox[] {
    const boxes = sheetBoxes(result);
    if (boxes.length > 1) {
        return boxes.map((box) => ({ ...box, name: (box.part && PART_NAMES[box.part]) || (box.part ? prettify(box.part) : 'Piece') }));
    }
    const labels = result.sheetLabels ?? [];
    const parts = result.parts ?? [];
    if (!labels.length || labels.length !== parts.length) return [];
    const pieces: PieceBox[] = [];
    parts.forEach((part, i) => {
        const pts = result.panels.filter((p) => p.part === part).flatMap((p) => p.polygon);
        if (!pts.length) return;
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        pieces.push({ name: labels[i].text, part, x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y });
    });
    return pieces.length > 1 ? pieces : [];
}
