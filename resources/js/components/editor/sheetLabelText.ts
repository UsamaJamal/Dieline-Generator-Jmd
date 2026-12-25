/** A sheet name may run this far (mm) past its sheet's width when no other name follows it in its row. */
export const SHEET_LABEL_ROOM = 24;
/** Average width of a character of the sheet names, in em (bold Arial). */
export const LABEL_CHAR_EM = 0.55;
/** Height of one line of a name, in em (as the canvas sets it). */
export const LABEL_LINE_EM = 1.16;
/** Clear space kept before the next name in the row, and above a name's top line, in em. */
const GAP_EM = 0.8;
const CLEAR_EM = 0.3;
/** A name is set on at most this many lines. */
const MAX_LINES = 3;
/** The last name of a row may run past the sheet's edge by this share of the sheet's width, where nothing is drawn. */
const OVERHANG = 0.2;

type Pt = { x: number; y: number };
/** A sheet's name and where it is written: its left end `x`, its foot `y`, over a sheet `width` wide. */
export type SheetName = { text: string; x: number; y: number; width: number };

/**
 * The largest size the sheet names are written in, in the sheet's units: large enough to read with the whole sheet on
 * screen, whatever the sheet's size.
 */
export function sheetLabelSize(overall: { width: number; height: number }): number {
    return Math.max(12, Math.min(32, Math.max(overall.width, overall.height) * 0.022));
}

/** `text` on lines of at most `fits` characters, broken between words; null when a word is longer than a line. */
function wrap(text: string, fits: number): string[] | null {
    const lines: string[] = [];
    for (const word of text.split(' ')) {
        if (word.length > fits) return null;
        const last = lines[lines.length - 1];
        if (last !== undefined && last.length + 1 + word.length <= fits) lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
    }
    return lines;
}

/** How far up a name at `name` may reach over `[name.x, name.x + across]` before it meets a line of the drawing above it. */
function roomAbove(name: SheetName, across: number, drawing: { a: Pt; b: Pt }[]): number {
    let foot = -Infinity;
    for (const { a, b } of drawing) {
        // The name's own row of sheets starts under it.
        if (Math.min(a.y, b.y) >= name.y - 1) continue;
        if (Math.max(a.x, b.x) <= name.x || Math.min(a.x, b.x) >= name.x + across) continue;
        foot = Math.max(foot, Math.min(name.y, Math.max(a.y, b.y)));
    }
    return name.y - foot;
}

/** The name on lines at `size`, whole, clear of the next name in its row and of the drawing above it; null if it cannot be. */
function whole(name: SheetName, names: SheetName[], size: number, sheetWidth: number, drawing: { a: Pt; b: Pt }[]): string[] | null {
    const next = names.filter((other) => other !== name && Math.abs(other.y - name.y) < size && other.x > name.x).reduce<number | null>((x, other) => (x === null || other.x < x ? other.x : x), null);
    // The last name of a row: over its own sheet where that is enough, else on past it.
    const rooms = next === null ? [name.width + SHEET_LABEL_ROOM, name.width + Math.max(SHEET_LABEL_ROOM, sheetWidth * OVERHANG)] : [next - name.x - GAP_EM * size];
    for (const room of rooms) {
        const lines = wrap(name.text, Math.floor(room / (LABEL_CHAR_EM * size)));
        if (!lines || lines.length > MAX_LINES) continue;
        const across = Math.max(...lines.map((line) => line.length)) * LABEL_CHAR_EM * size;
        if (lines.length * LABEL_LINE_EM * size + CLEAR_EM * size <= roomAbove(name, across, drawing)) return lines;
    }
    return null;
}

/**
 * The sheet names as written over a combined sheet: every name whole, on up to three lines, all in one size that is as
 * large as the names allow (up to the size that reads with the whole sheet on screen). `drawing` is the sheet's cut
 * lines, which a name does not cross. Only where a name cannot be whole at half that size is it cut short with "…".
 */
export function sheetLabelLayout(names: SheetName[], overall: { width: number; height: number }, drawing: { a: Pt; b: Pt }[] = []): { size: number; texts: string[] } {
    const most = sheetLabelSize(overall);
    const least = most / 2;
    for (let size = most; size >= least - 1e-9; size -= 0.5) {
        const texts = names.map((name) => whole(name, names, size, overall.width, drawing));
        if (texts.every((lines) => lines)) return { size, texts: texts.map((lines) => lines!.join('\n')) };
    }
    return {
        size: least,
        texts: names.map((name) => {
            const lines = whole(name, names, least, overall.width, drawing);
            if (lines) return lines.join('\n');
            const fits = Math.max(2, Math.floor((name.width + SHEET_LABEL_ROOM) / (LABEL_CHAR_EM * least)));
            return name.text.length <= fits ? name.text : `${name.text.slice(0, fits - 1).trimEnd()}…`;
        }),
    };
}
