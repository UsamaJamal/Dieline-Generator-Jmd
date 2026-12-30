import type { DielineResult, SheetLabel } from '@/types/design';

/** Average width of a character of the sheet names, in em (bold Arial). */
const CHAR_EM = 0.57;
/** From one line of a name to the next, in em; fabric adds its own 1.13 to a line height of 1. */
export const LINE_EM = 1.13;
/** Clear space (mm) between a name and the next one beside it, and between a name and the sheet over it. */
const GAP = 8;
/** The bleed line of the sheet over a name takes up to 3 mm of this. */
const GAP_OVER = 5;
/** Past the last column a name may run this far (mm) off the sheet: the view leaves about that much. */
const OVERHANG = 24;

type Box = { x: number; y: number; right: number; bottom: number };
export type SheetName = { text: string; x: number; y: number; lines: number };

/** The name on two lines, broken where the longer one is shortest. A dash stays at the end of its line. */
export function inTwoLines(text: string): [string, string] {
    const words = text.split(' ');
    let best: [string, string] = [text, ''];
    for (let i = 1; i < words.length; i++) {
        if (words[i] === '-' || words[i] === '·') continue;
        const pair: [string, string] = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
        if (Math.max(pair[0].length, pair[1].length) < Math.max(best[0].length, best[1].length)) best = pair;
    }
    return best;
}

/**
 * The names over the sheets of a combined sheet: one size for all, as large as the room allows. A name may take the
 * whole way to the next sheet beside it, and two lines where one would make every name small.
 */
export function layOutSheetNames(result: DielineResult, inside = false): { size: number; names: SheetName[]; top: number } {
    const { width: W, height: H } = result.overallSize;
    const labels: SheetLabel[] = (result.sheetLabels ?? []).map((l) => ({ ...l, x: inside ? W - l.x - l.width : l.x }));
    if (!labels.length) return { size: 0, names: [], top: 0 };
    const boxes: Box[] = result.panels.map(({ polygon }) => {
        const [xs, ys] = [polygon.map((p) => p.x), polygon.map((p) => p.y)];
        const [min, max] = [Math.min(...xs), Math.max(...xs)];
        return { x: inside ? W - max : min, right: inside ? W - min : max, y: Math.min(...ys), bottom: Math.max(...ys) };
    });
    const rows: SheetLabel[][] = [];
    for (const label of [...labels].sort((a, b) => a.x - b.x)) {
        const row = rows.find(([first]) => Math.abs(first.y - label.y) < 25);
        if (row) row.push(label);
        else rows.push([label]);
    }
    /** All the names in this size, or null when one of them has no room. The last of a row may start left of its sheet. */
    const place = (size: number): SheetName[] | null => {
        const names: SheetName[] = [];
        for (const row of rows) {
            let taken = -Infinity;
            for (const [i, label] of row.entries()) {
                const last = i === row.length - 1;
                const limit = last ? W + OVERHANG : row[i + 1].x - GAP;
                const options = [[label.text], inTwoLines(label.text)].map((lines) => {
                    const width = CHAR_EM * size * Math.max(...lines.map((line) => line.length));
                    const x = last ? Math.min(label.x, limit - width) : label.x;
                    const top = label.y - LINE_EM * size * lines.length;
                    const free = x >= Math.min(taken, label.x) && x + width <= limit + 1e-6
                        && !boxes.some((b) => b.bottom < label.y && b.bottom + GAP_OVER > top && b.x < x + width && b.right > x);
                    return { free, shift: label.x - x, right: x + width, name: { text: lines.filter(Boolean).join('\n'), x, y: label.y, lines: lines.filter(Boolean).length } };
                });
                const fitting = options.filter((o) => o.free).sort((a, b) => a.shift - b.shift);
                if (!fitting.length) return null;
                names.push(fitting[0].name);
                taken = fitting[0].right + GAP;
            }
        }
        return names;
    };
    let [low, high] = [2, Math.max(14, Math.min(32, Math.max(W, H) * 0.024))];
    if (place(high)) low = high;
    else for (let n = 0; n < 20; n++) {
        const middle = (low + high) / 2;
        if (place(middle)) low = middle;
        else high = middle;
    }
    const names = place(low) ?? labels.map((l) => ({ text: l.text, x: l.x, y: l.y, lines: 1 }));
    return { size: low, names, top: Math.min(0, ...names.map((n) => n.y - n.lines * LINE_EM * low)) };
}
