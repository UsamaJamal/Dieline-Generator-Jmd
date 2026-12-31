import { isFlipMagnetic360110 } from '@/lib/dieline/flipMagnetic';
import { boardThickness, bounds, formatMeasuredDimension, markedBoxes, mirrorPolygonX, round, sheetBoxes, sizeToMm, toMm } from '@/lib/dieline';
import { heldNumber } from '@/lib/dieline/heldNumbers';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import { heightShownTwice, shownSize, SIZE_KEYS, sizeModeOf, type SizeKey } from '@/lib/dieline/sizeMode';
import { fefco0300SizeModes } from '@/lib/dieline/styles/fefco0300';
import { isRhombus, magnetic361011SizeModes } from '@/lib/dieline/size';
import { drawerGift128020SizeOffset } from '@/lib/dieline/styles/drawerGift128020';
import type { BoxSide } from '@/store/useEditorStore';
import type { BoxParams, DielineResult, Panel, Pt } from '@/types/design';
import { FabricText, Line, Path, type FabricObject } from 'fabric';

export type DimensionSpec = {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    valueMm: number;
    /** A measured mm label may round differently from the underlying span. */
    labelMm?: number;
    orientation: 'horizontal' | 'vertical';
    color: string;
    labelColor?: string;
    placement: 'inside' | 'outside';
    /** How far both ends of the arrow stand out past its span, in pixels of the screen at every zoom; less than 0: short of it. */
    endsOutPx?: number;
    /** Free space (mm) right of a vertical arrow: on a low wall the label goes there, larger than would fit in the line. */
    roomRight?: number;
    /** The number may not run past `roomRight`, not even to stay readable. A number: the largest font size (mm) that has room. */
    withinRoom?: true | number;
    fontSizeMm?: number;
    /** Where the number stands (its middle) when its arrow is too short to carry one that can be read. */
    labelAt?: Pt;
    /** The number stays at `labelAt`: neither moved beside its arrow nor back inside its piece, which has no room for one that can be read. */
    labelExact?: true;
    /** The number is written upwards along the piece, over its arrow: the piece is narrower than the number. */
    labelTurned?: true;
    labelBelow?: boolean;
    labelBelowLine?: boolean;
    /** Distance (mm) from a labelBelowLine arrow line to its label centre. */
    labelOffsetMm?: number;
    /** An outside vertical label on the left of its line. */
    labelLeft?: boolean;
    crossingX?: number;
    /** Pacdora draws open (unfilled) arrowheads on its inside-panel dimensions. */
    arrowStyle?: 'filled' | 'open';
    /** Witness lines extending from the dieline edge to an overall dimension arrow. */
    witness?: [number, number, number, number][];
};

const AUXILIARY_PANEL_RE = /(turnin|dust|ear|glue|tuck|flap|corner|notch|wing|lip|chamfer|inner)/i;
/** The panel a tray-like box is drawn around. The front of a tuck end box is also an unhinged panel, but a wall. */
const STANDS_ON_RE = /(^|-)(base|cover)$/;
const BASIC_DIM_COLOR = '#18776d';
const PACDORA_DIM_COLOR = '#2563eb';
const OVERALL_LINE_COLOR = '#64748b';
const OVERALL_TEXT_COLOR = '#334155';
const DIMENSION_STROKE_WIDTH = 1.25;

export function formatDimension(valueMm: number, unit: 'mm' | 'in'): string {
    return formatMeasuredDimension(valueMm, unit);
}

type PanelBox = { panel: Panel; minX: number; maxX: number; minY: number; maxY: number; width: number; height: number; area: number };

function measurePanels(panels: Panel[], side: BoxSide, sheetWidth: number): PanelBox[] {
    return panels
        .map((panel) => {
            const poly: Pt[] = side === 'inside' ? mirrorPolygonX(panel.polygon, sheetWidth) : panel.polygon;
            const b = bounds([poly]);
            return {
                panel,
                minX: b.minX,
                maxX: b.maxX,
                minY: b.minY,
                maxY: b.maxY,
                width: b.width,
                height: b.height,
                area: b.width * b.height,
            };
        })
        .filter((b) => b.width >= 10 && b.height >= 10);
}

/**
 * A self-locking tray's back wall is a hair longer than the box and steps into the base at its lock
 * slots: its base and back wall are measured from crease to crease, so they read as the size asked for.
 */
function betweenCreases(panels: Panel[], base?: PanelBox, back?: PanelBox): [PanelBox | undefined, PanelBox | undefined] {
    const crease = (id: string) => panels.find((p) => p.id === id)?.hinge;
    const [left, right, foot] = [crease('left'), crease('right'), crease('back')];
    if (!base || !back || !left || !right || !foot || !crease('back-rim')) return [base, back];
    const width = Math.abs(right.a.x - left.a.x);
    const minX = (base.minX + base.maxX - width) / 2;
    return [
        { ...base, minX, maxX: minX + width, width },
        { ...back, maxY: foot.a.y, height: foot.a.y - back.minY },
    ];
}

/**
 * The box's own sizes in mm, and how far board allowances may put a panel off them. Null for rigid
 * boxes: their sheets are greyboard and wrap paper, cut to other sizes than the box's.
 */
type AskedSize = { L: number; W: number; D: number; slack: number };

function askedSize(params?: BoxParams | null): AskedSize | null {
    if (!params || params.construction === 'rigid') return null;
    const mm = (v: number) => toMm(v, params.unit);
    // These sheets are laid out with the box's length running down and its width across.
    const lengthRunsDown = params.style === 'flip-top-gift' || params.style === 'folding-display' || params.style === 'double-snap-lock' || params.options?.fefco0427;
    const [across, down] = lengthRunsDown ? [params.width, params.length] : [params.length, params.width];
    return { L: mm(across), W: mm(down), D: mm(params.depth), slack: Math.max(0.1, 4 * mm(boardThickness(params))) };
}

/** The panel whose span is nearest to `want`, the first of equals; undefined when none is within the slack. */
function nearest(boxes: PanelBox[], span: 'width' | 'height', want: number, slack: number): PanelBox | undefined {
    let best: PanelBox | undefined;
    for (const b of boxes) {
        const off = Math.abs(b[span] - want);
        if (off <= slack && (!best || off < Math.abs(best[span] - want) - 0.05)) best = b;
    }
    return best;
}

/**
 * A box that stands on its length × width panel (trays, lids and bases): both sizes on that panel and
 * the height on a wall, the way Pacdora labels them. Null for a box of any other shape.
 */
function traySizes(measured: PanelBox[], { L, W, D, slack }: AskedSize, onSide = false, side: BoxSide = 'outside'): DimensionSpec[] | null {
    const off = (m: PanelBox) => Math.max(Math.abs(m.width - L), Math.abs(m.height - W));
    // The mailer's base also holds its double side walls, hence the wider allowance.
    const base = measured.filter((m) => !m.panel.hinge && STANDS_ON_RE.test(m.panel.id) && off(m) <= 3 * slack).sort((a, b) => off(a) - off(b))[0];
    if (!base) return null;
    const across = (m: PanelBox, at: number): DimensionSpec => ({
        x1: m.minX,
        y1: m.minY + m.height * at,
        x2: m.maxX,
        y2: m.minY + m.height * at,
        valueMm: m.width,
        orientation: 'horizontal',
        color: BASIC_DIM_COLOR,
        placement: 'inside',
    });
    const down = (m: PanelBox, at: number): DimensionSpec => ({
        x1: m.minX + m.width * at,
        y1: m.minY,
        x2: m.minX + m.width * at,
        y2: m.maxY,
        valueMm: m.height,
        orientation: 'vertical',
        color: BASIC_DIM_COLOR,
        placement: 'inside',
    });
    const walls = measured.filter((m) => m.panel.parentId === base.panel.id);
    // The gift sleeve tray's long walls and the easy flip top's end flaps are a board or two lower than it is high: its height is on a side wall.
    const endWall = onSide ? undefined : nearest(walls, 'height', D, slack);
    const sideWall = nearest(walls, 'width', D, slack);
    // The inside view mirrors the sheet, so a vertical arrow's fraction mirrors too:
    // the width arrow at 75% across the base outside sits at 25% inside, the height
    // arrow at 10% across the back wall outside at 90% inside.
    const height = endWall ? { ...down(endWall, side === 'inside' ? 0.9 : 0.1), roomRight: endWall.width * 0.36 } : sideWall ? across(sideWall, 0.25) : null;
    // The easy flip top's base is two boards short of its width, which its side walls have: marked on the one without the height.
    const full = onSide && Math.abs(base.height - W) > 0.05 ? (nearest([...walls].reverse(), 'height', W, 0.05) ?? base) : base;
    // Two trays on one sheet: the text is sized by the tray, or it would run into the other arrow.
    const font = base.panel.part ? { fontSizeMm: Math.min(base.width, base.height) * 0.1 } : {};
    return [{ ...across(base, 0.75), ...font }, { ...down(full, side === 'inside' ? 0.25 : 0.75), ...font }, ...(height ? [height] : [])];
}

/**
 * Picks up to 3 representative inside-panel dimension arrows (matching the primary Length,
 * Width and Depth spans without repeating duplicate panels or overlapping labels). `params` tells
 * it which sizes were asked for: many boxes have panels a hair off them (a wall that tucks inside).
 */
export function pickBasicDimensions(result: DielineResult, side: BoxSide, params?: BoxParams | null): DimensionSpec[] {
    const specs = basicDimensions(result, side, params);
    return params && READABLE_ON_LOW.includes(params.style) ? withReadableNumbers(specs, result, side, params) : specs;
}

function basicDimensions(result: DielineResult, side: BoxSide, params?: BoxParams | null): DimensionSpec[] {
    // In Inner or Outer size mode the numbers are that mode's (sizeMode.ts), on the arrows of the Manufacture size.
    const mode = params ? sizeModeOf(params) : 'manufacture';
    const held = (key: SizeKey) => { const number = params ? heldNumber(params, key) : undefined; return number === undefined ? undefined : toMm(number, params!.unit); };
    const inMode = (key: SizeKey, mm: number) => held(key) ?? (mode === 'manufacture' || !result.sizes ? mm : params && (params.style === 'rigid-box-with-lid' || heightShownTwice(params, key)) ? toMm(shownSize(params)[key], params.unit) : round(mm + result.sizes[mode][key] - result.sizes.knife[key], 4));
    if (params?.options?.buttonholeFaceCream || params?.reverseTuck100010) {
        // Pacdora 10201103 / 100010: L across the back wall, W across the first side
        // wall, H down the front wall. No labels on tuck/dust panels.
        const box = (id: string) => {
            const panel = result.panels.find((p) => p.id === id);
            if (!panel) return undefined;
            const poly = side === 'inside' ? mirrorPolygonX(panel.polygon, result.overallSize.width) : panel.polygon;
            return bounds([poly]);
        };
        const back = box('back'), sideWall = box('side-1'), front = box('front');
        if (back && sideWall && front) {
            const [l, w, h] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            return [
                { ...common, orientation: 'horizontal', x1: back.minX, x2: back.maxX, y1: back.minY + back.height * 0.62, y2: back.minY + back.height * 0.62, valueMm: l },
                { ...common, orientation: 'horizontal', x1: sideWall.minX, x2: sideWall.maxX, y1: sideWall.minY + sideWall.height * 0.38, y2: sideWall.minY + sideWall.height * 0.38, valueMm: w },
                { ...common, orientation: 'vertical', x1: front.minX + front.width * 0.62, x2: front.minX + front.width * 0.62, y1: front.minY, y2: front.maxY, valueMm: h },
            ];
        }
    }
    if (params?.options?.faceCreamOpenTuck) {
        // The last wall is trimmed. Measure the first two full walls between
        // their scores, even when L and W happen to be identical.
        const score = (id: string) => result.panels.find(panel => panel.id === id)?.hinge;
        const glue = score('glue'), back = score('back'), sideWall = score('side-1'), far = score('side-2');
        if (glue && back && sideWall && far) {
            const x = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            const across = (a: number, b: number, y: number): DimensionSpec => ({
                ...common, orientation: 'horizontal', x1: x(a), x2: x(b), y1: y, y2: y, valueMm: Math.abs(b-a),
            });
            const heightX = x((sideWall.a.x + far.a.x) / 2);
            // Pacdora's height arrow spans the manufacture height; the wall score span is
            // shorter by the lid raise, so extend the arrow equally past both scores.
            const span = Math.abs(far.b.y - far.a.y);
            const depth = params.depth ?? span;
            const pad = (depth - span) / 2;
            const yTop = Math.min(far.a.y, far.b.y) - pad;
            return [
                across(glue.a.x, back.a.x, (back.a.y + 2 * back.b.y) / 3),
                across(back.a.x, sideWall.a.x, (2 * back.a.y + back.b.y) / 3),
                { ...common, orientation: 'vertical', x1: heightX, x2: heightX, y1: yTop, y2: yTop + depth, valueMm: depth },
            ];
        }
    }
    if (params?.rigidCoreProfile === 360012) {
        const board = result.panels.find(panel => panel.part === 'base-board');
        if (!board) return [];
        const b = bounds([board.polygon]);
        const [l, w, h] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
        const t = toMm(params.rigid?.boardThickness ?? params.thickness, params.unit);
        const mode = params.rigidGiftSizeMode ?? 'manufacture';
        const wall = h + (mode === 'inside' ? t : mode === 'outer' ? -t - .5 : 0);
        const x = b.minX + b.width / 2;
        const y = b.minY + b.height / 2;
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(l,w,h) * 0.105 };
        return [
            { ...common, x1: flip(x-l/2), x2: flip(x+l/2), y1: y-w/4, y2: y-w/4, valueMm: l, orientation: 'horizontal' },
            { ...common, x1: flip(x+l/4), x2: flip(x+l/4), y1: y-w/2, y2: y+w/2, valueMm: w, orientation: 'vertical' },
            { ...common, x1: flip(b.minX), x2: flip(b.minX + wall), y1: y+w/4, y2: y+w/4, valueMm: h, orientation: 'horizontal' },
        ];
    }
    if (params?.rigidCoreProfile === 36101111) {
        // Pacdora marks L, W and H only on the interior hard board: L and W across
        // its centre panel, H on the upper wall. No overall labels anywhere.
        const board = result.panels.find(panel => panel.part === 'base-board');
        if (!board) return [];
        const b = bounds([board.polygon]);
        const [l, w, h] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
        const x = b.minX + b.width / 2;
        const y = b.minY + b.height / 2;
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(l, w, h) * 0.105 };
        return [
            { ...common, x1: flip(x - l / 2), x2: flip(x + l / 2), y1: y - w / 4, y2: y - w / 4, valueMm: l, orientation: 'horizontal' },
            { ...common, x1: flip(x + l / 4), x2: flip(x + l / 4), y1: y - w / 2, y2: y + w / 2, valueMm: w, orientation: 'vertical' },
            { ...common, x1: flip(x - l / 4), x2: flip(x - l / 4), y1: b.minY, y2: b.minY + h, valueMm: h, orientation: 'vertical' },
        ];
    }
    if (params?.squarePerfume36018008) {
        // Pacdora 36018008 marks dimensions only on the bottom hard board
        // (top-left piece): L horizontal and W vertical across its centre
        // panel, H vertical on the top wall flap. No labels on other pieces.
        const board = result.panels.find(panel => panel.id === 'bottom-hard');
        if (!board) return [];
        const b = bounds([board.polygon]);
        const [l, w, h] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
        // Centre panel is inset by the wall depth h on every side.
        const cx = b.minX + h, cy = b.minY + h;
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        // Pacdora (130x110x30 screenshot) sizes the text by the centre panel,
        // not by h: font from min(l, w) — min(l, w, h) made it 3.15mm at
        // h30, invisible at sheet scale. L arrow low in the centre panel
        // with its label below the line, W arrow right of centre with its
        // (horizontal) label in the centre, H arrow on the top wall flap
        // in line with the W arrow, its label beside the short span
        // (no fontSizeMm + roomRight lets the renderer place it there).
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(l, w) * 0.14 };
        return [
            { ...common, x1: flip(cx), x2: flip(cx + l), y1: cy + w * 0.75, y2: cy + w * 0.75, valueMm: l, labelMm: l, orientation: 'horizontal', labelBelowLine: true },
            { ...common, x1: flip(cx + l * 0.75), x2: flip(cx + l * 0.75), y1: cy, y2: cy + w, valueMm: w, labelMm: w, orientation: 'vertical' },
            { color: BASIC_DIM_COLOR, placement: 'inside' as const, roomRight: l * 0.5, x1: flip(cx + l * 0.75), x2: flip(cx + l * 0.75), y1: b.minY, y2: b.minY + h, valueMm: h, labelMm: h, orientation: 'vertical' },
        ];
    }
    if (params?.snapCover362110) {
        // Pacdora 362110 marks dimensions only on the Hard board exterior piece
        // (main-greyboard, top row 2nd). Its wall panels are L-W-L-W, so:
        // H vertical in the first (L) panel, W horizontal in the second
        // panel, L horizontal in the third panel (at 200x250x50 Pacdora
        // shows 50 in panel 1, 250 under panel 2, 200 under panel 3 — the
        // L/W labels were previously swapped, invisible at the square
        // default). No overall labels anywhere. Font is sized from the
        // panel widths, not min(L,W,H): at H=50 the old min-based font
        // was 5.25mm (invisible) while sheet-based arrowheads were huge.
        // When the strip is too short for the text, Pacdora puts the
        // W/L text below the strip, arrows staying inside it.
        const [l, w, h] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        const fontSizeMm = Math.min(28, Math.max(10, Math.min(l, w) * 0.14));
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm };
        const wall = (n: number) => result.panels.find(p => p.id === `main-greyboard-wall-${n}`);
        const [p1, p2, p3] = [wall(1), wall(2), wall(3)];
        if (!p1 || !p2 || !p3) return [];
        const b1 = bounds([p1.polygon]), b2 = bounds([p2.polygon]), b3 = bounds([p3.polygon]);
        const below = h < fontSizeMm * 2.2
            ? { labelBelowLine: true, labelOffsetMm: h * 0.85 + fontSizeMm * 0.75 }
            : {};
        return [
            { ...common, fontSizeMm: Math.min(fontSizeMm, Math.max(10, h * 0.35)), x1: flip(b1.minX + b1.width / 2), x2: flip(b1.minX + b1.width / 2), y1: b1.minY, y2: b1.maxY, valueMm: b1.height, labelMm: h, orientation: 'vertical' },
            { ...common, ...below, x1: flip(b2.minX), x2: flip(b2.maxX), y1: b2.minY + b2.height * 0.15, y2: b2.minY + b2.height * 0.15, valueMm: b2.width, labelMm: w, orientation: 'horizontal' },
            { ...common, ...below, x1: flip(b3.minX), x2: flip(b3.maxX), y1: b3.minY + b3.height * 0.15, y2: b3.minY + b3.height * 0.15, valueMm: b3.width, labelMm: l, orientation: 'horizontal' },
        ];
    }
    if (params?.bookLuxury360091) {
        // Pacdora 360091 marks dimensions only on the bottom hard board:
        // L horizontal lower-centre and W vertical centre across its centre
        // panel, H vertical on the top flap strip right of centre.
        // No labels on other pieces, no overall labels anywhere.
        const board = result.panels.find(panel => panel.id === 'bottom-hard');
        if (!board) return [];
        const b = bounds([board.polygon]);
        const [l, w, h] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(l, w, h) * 0.105 };
        return [
            { ...common, x1: flip(b.minX), x2: flip(b.maxX), y1: b.minY + b.height * 0.75, y2: b.minY + b.height * 0.75, valueMm: b.width, labelMm: l, orientation: 'horizontal' },
            { ...common, x1: flip(b.minX + b.width / 2), x2: flip(b.minX + b.width / 2), y1: b.minY, y2: b.maxY, valueMm: b.height, labelMm: w, orientation: 'vertical' },
            { ...common, x1: flip(b.minX + b.width * 0.75), x2: flip(b.minX + b.width * 0.75), y1: b.minY, y2: b.minY + Math.min(h, b.height), valueMm: Math.min(h, b.height), labelMm: h, orientation: 'vertical' },
        ];
    }
    if (params?.flipTop158230) {
        // Pacdora 158230: L horizontal inside leftmost main panel lower third,
        // H vertical inside same panel left quarter between its creases,
        // W horizontal inside narrow side panel upper-middle.
        const [l, w, h] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
        const main = result.panels.find(p => p.id === 'main');
        const sideP = result.panels.find(p => p.id === 'side-1');
        if (!main || !sideP) return [];
        const mb = bounds([main.polygon]);
        const sb = bounds([sideP.polygon]);
        return [
            { ...common, x1: flip(mb.minX), x2: flip(mb.maxX), y1: mb.minY + mb.height * 0.72, y2: mb.minY + mb.height * 0.72, valueMm: l, labelMm: l, orientation: 'horizontal' },
            { ...common, x1: flip(mb.minX + mb.width * 0.25), x2: flip(mb.minX + mb.width * 0.25), y1: mb.minY, y2: mb.maxY, valueMm: mb.height, labelMm: h, orientation: 'vertical' },
            { ...common, x1: flip(sb.minX), x2: flip(sb.maxX), y1: sb.minY + sb.height * 0.35, y2: sb.minY + sb.height * 0.35, valueMm: w, labelMm: w, orientation: 'horizontal' },
        ];
    }
    if (params?.christmas112031) {
        // Pacdora shows Width in Box Details only (W = L auto); on the 2D dieline
        // only Length and Height are labelled — no Width dimension.
        const [l, h] = [params.length, params.depth].map(v => toMm(v, params.unit));
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
        const wall1 = result.panels.find(p => p.id === 'wall-1');
        if (!wall1) return [];
        const b = bounds([wall1.polygon]);
        return [
            { ...common, x1: flip(b.minX), x2: flip(b.maxX), y1: b.minY + b.height * 0.18, y2: b.minY + b.height * 0.18, valueMm: l, labelMm: l, orientation: 'horizontal' },
            { ...common, x1: flip(b.maxX - 12), x2: flip(b.maxX - 12), y1: b.minY, y2: b.maxY, valueMm: b.height, labelMm: h, orientation: 'vertical' },
        ];
    }
    if (params?.hanging102052 || params?.tuckBottle110430) {
        // Pacdora labels only L/W/H on panels (hanging 180/120/50, tuck 89/237/89),
        // fixed manufacture values: material change moves overall size, not these.
        const [l, w, h] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
        const flip = (v: number) => side === 'inside' ? result.overallSize.width - v : v;
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
        if (params.hanging102052) {
            const front = result.panels.find(p => p.id === 'front');
            const sideP = result.panels.find(p => p.id === 'side');
            if (!front || !sideP) return [];
            const fb = bounds([front.polygon]);
            const sb = bounds([sideP.polygon]);
            return [
                { ...common, x1: flip(fb.minX), x2: flip(fb.maxX), y1: fb.minY + fb.height * 0.18, y2: fb.minY + fb.height * 0.18, valueMm: l, labelMm: l, orientation: 'horizontal' },
                { ...common, x1: flip(fb.maxX - 12), x2: flip(fb.maxX - 12), y1: fb.minY, y2: fb.maxY, valueMm: fb.height, labelMm: h, orientation: 'vertical' },
                { ...common, x1: flip(sb.minX), x2: flip(sb.maxX), y1: sb.minY + sb.height * 0.65, y2: sb.minY + sb.height * 0.65, valueMm: w, labelMm: w, orientation: 'horizontal' },
            ];
        }
        const wall1 = result.panels.find(p => p.id === 'wall-1');
        const wall2 = result.panels.find(p => p.id === 'wall-2');
        if (!wall1 || !wall2) return [];
        const b1 = bounds([wall1.polygon]);
        const b2 = bounds([wall2.polygon]);
        return [
            { ...common, x1: flip(b2.minX), x2: flip(b2.maxX), y1: b2.minY + 18, y2: b2.minY + 18, valueMm: w, labelMm: w, orientation: 'horizontal' },
            { ...common, x1: flip(b2.minX + b2.width / 2), x2: flip(b2.minX + b2.width / 2), y1: b2.minY, y2: b2.maxY, valueMm: b2.height, labelMm: h, orientation: 'vertical' },
            { ...common, x1: flip(b1.minX), x2: flip(b1.maxX), y1: b1.maxY - 30, y2: b1.maxY - 30, valueMm: l, labelMm: l, orientation: 'horizontal' },
        ];
    }
    if (params?.rigidCoreProfile === 360150) return [];
    if (params?.rigidCoreProfile === 362030) {
        const panel = result.panels.find(p => p.part === 'interior-board');
        if (!panel) return [];
        const box = bounds([side === 'inside' ? mirrorPolygonX(panel.polygon, result.overallSize.width) : panel.polygon]);
        const t = params.rigid?.boardThickness ?? params.thickness;
        const manufacture = (params.doubleDoorGiftSizeMode ?? 'manufacture') === 'manufacture';
        const l = toMm(params.length + (manufacture ? 2 * t : 0), params.unit);
        const w = toMm(params.width + (manufacture ? 2 * t : 0), params.unit);
        const h = toMm(params.depth + (manufacture ? t : 0), params.unit);
        const x = (box.minX + box.maxX) / 2;
        const y = (box.minY + box.maxY) / 2;
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(l, w) * 0.07 };
        return [
            { ...common, x1: x-l/2, x2: x+l/2, y1: y+w/4, y2: y+w/4, valueMm: l, orientation: 'horizontal' },
            { ...common, x1: x, x2: x, y1: y-w/2, y2: y+w/2, valueMm: w, orientation: 'vertical' },
            { ...common, x1: x-l/4, x2: x-l/4, y1: box.minY, y2: box.minY+h, valueMm: h, orientation: 'vertical' },
        ];
    }
    if (params?.options?.doubleDoor) {
        const floor = result.panels.find((panel) => panel.id === 'double-door-interior-floor');
        const wall = result.panels.find((panel) => panel.id === 'double-door-interior-back');
        if (floor && wall) {
            const flip = (poly: Pt[]) => side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly;
            const f = bounds([flip(floor.polygon)]), t = bounds([flip(wall.polygon)]);
            const x = f.minX + f.width * .25;
            const dim = (x1:number,y1:number,x2:number,y2:number,valueMm:number,orientation:'horizontal'|'vertical'): DimensionSpec => ({x1,y1,x2,y2,valueMm,orientation,color:BASIC_DIM_COLOR,placement:'inside',fontSizeMm:Math.min(f.width,f.height)*.1});
            return [dim(f.minX,f.maxY-f.height*.2,f.maxX,f.maxY-f.height*.2,f.width,'horizontal'), dim(x,f.minY,x,f.maxY,f.height,'vertical'), dim(x,t.minY,x,t.maxY,t.height,'vertical')];
        }
    }
    const giftPositions = {
        // Length panel and height fraction, width fraction, height panel and horizontal fraction.
        'tuck-tongue-inserts': [2, .75, .25, 1, .75],
        'tuck-roof-type': [2, .67, .33, 2, .33],
        'tuck-lid': [0, .67, .33, 0, .33],
        'tuck-lid-110090': [2, .68, .52, 2, .5],
        'christmas-heart-112060': [2, .68, .52, 2, .5],
        'tuck-bottom-buckles': [0, .75, .5, 2, .5],
        'tuck-auto-lock-bottom': [0, .25, .75, 1, .25],
    };
    if (params && Object.hasOwn(giftPositions, params.style)) {
        const [lp, ly, wy, hp, hx] = giftPositions[params.style as keyof typeof giftPositions];
        const l = toMm(params.length, params.unit);
        const w = toMm(params.width, params.unit);
        const h = toMm(params.depth, params.unit);
        const roof = params.style === 'tuck-roof-type';
        const left = roof ? 0 : bounds([result.panels.find(p => p.id === 'glue')!.polygon]).maxX;
        const edge = left + l - (roof ? .5 : 0);
        const starts = [left, edge, edge + w];
        const top = bounds([result.panels.find(p => p.id === 'side-1')!.polygon]).maxY - h;
        const mirror = (x: number) => side === 'inside' ? result.overallSize.width - x : x;
        const x = mirror(starts[hp] + hx * (hp === 1 ? w : l));
        const pacdora110090 = params.style === 'tuck-lid-110090' || params.style === 'christmas-heart-112060';
        const common = { color: pacdora110090 ? PACDORA_DIM_COLOR : BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(h * .065, w * .115), ...(pacdora110090 ? { arrowStyle: 'open' as const } : {}) };
        const across = (start: number, y: number, valueMm: number): DimensionSpec => ({
            ...common, x1: mirror(start), x2: mirror(start + valueMm), y1: y, y2: y, valueMm, orientation: 'horizontal',
        });
        return [
            across(starts[lp], top + h * ly, l),
            across(edge, top + h * wy, w),
            { ...common, x1: x, x2: x, y1: top, y2: top + h, valueMm: h, orientation: 'vertical' },
        ];
    }
    // Square jewelry (36018006): manufacture size inside the bottom board -
    // length and width across its face, depth down its back wall. Blue,
    // inside the panels, as the rigid family marks them.
    if (params?.style === 'rigid-vslot-frame') {
        const floor = result.panels.find((panel) => panel.id === 'base-board-floor');
        const wallPanel = result.panels.find((panel) => panel.id === 'base-board-back');
        if (floor && wallPanel) {
            const flip = (poly: Pt[]) => (side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly);
            const f = bounds([flip(floor.polygon)]);
            const w = bounds([flip(wallPanel.polygon)]);
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: PACDORA_DIM_COLOR, placement: 'inside' as const, arrowStyle: 'open' as const, fontSizeMm: Math.min(f.width, f.height) * 0.14 };
            const x = side === 'inside' ? f.minX + f.width * 0.25 : f.minX + f.width * 0.75;
            return [
                { ...common, orientation: 'horizontal' as const, x1: f.minX + (f.width - length) / 2, x2: f.minX + (f.width + length) / 2, y1: f.minY + f.height * 0.75, y2: f.minY + f.height * 0.75, valueMm: length },
                { ...common, orientation: 'vertical' as const, x1: x, x2: x, y1: f.minY + (f.height - width) / 2, y2: f.minY + (f.height + width) / 2, valueMm: width },
                { ...common, orientation: 'vertical' as const, x1: x, x2: x, y1: w.minY + (w.height - depth) / 2, y2: w.minY + (w.height + depth) / 2, valueMm: depth },
            ];
        }
    }
    // The flip top luxury box (Pacdora 360130): the width down the left wall's board, the height across the right one's
    // and the length across the bottom of the cover's board, which is wider than the box is long.
    if (params?.style === 'rigid-flip-top-luxury') {
        const flip = (poly: Pt[]) => (side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly);
        const box = (id: string) => {
            const panel = result.panels.find((q) => q.id === id);
            return panel && bounds([flip(panel.polygon)]);
        };
        const [left, right, bottom] = [box('left-board'), box('right-board'), box('lid-board-bottom')];
        if (left && right && bottom) {
            const length = sizeToMm(params.length, params);
            // One size for the three numbers: as large as reads with the whole sheet on screen, yet inside the narrow
            // side boards they measure (Pacdora writes "200 mm" wider than its 100 mm board; ours stays inside it).
            const fontSizeMm = Math.min(readableDimensionFont(result.overallSize), Math.min(left.width, right.width) * 0.255);
            const dim = (x1: number, y1: number, x2: number, y2: number, valueMm: number): DimensionSpec => ({
                x1, y1, x2, y2, valueMm, orientation: x1 === x2 ? 'vertical' : 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm,
            });
            const x = side === 'inside' ? left.maxX - left.width * 0.25 : left.minX + left.width * 0.25;
            const y = right.minY + right.height * 0.75;
            const across = bottom.minY + bottom.height * 0.75;
            const from = bottom.minX + (bottom.width - length) / 2;
            return [
                dim(x, left.minY, x, left.maxY, inMode('width', left.height)),
                dim(right.minX, y, right.maxX, y, inMode('depth', right.width)),
                dim(from, across, from + length, across, inMode('length', length)),
            ];
        }
    }
    // The rigid box with lid (Pacdora 366012), on the tray's board: the length across the floor three quarters down it,
    // and three quarters across it the height up the head wall and the width down the floor.
    if (params?.style === 'rigid-box-with-lid') {
        const flip = (poly: Pt[]) => (side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly);
        const box = (id: string) => {
            const panel = result.panels.find((q) => q.id === id);
            return panel && bounds([flip(panel.polygon)]);
        };
        const [floor, wall] = [box('base-board-floor'), box('base-board-back')];
        if (floor && wall) {
            const dim = (x1: number, y1: number, x2: number, y2: number, valueMm: number): DimensionSpec => ({
                x1, y1, x2, y2, valueMm, orientation: x1 === x2 ? 'vertical' : 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm: Math.min(floor.width, floor.height) * 0.1,
            });
            const x = side === 'inside' ? floor.maxX - floor.width * 0.75 : floor.minX + floor.width * 0.75;
            const y = floor.minY + floor.height * 0.75;
            return [
                dim(floor.minX, y, floor.maxX, y, inMode('length', floor.width)),
                dim(x, wall.minY, x, wall.maxY, inMode('depth', wall.height)),
                dim(x, floor.minY, x, floor.maxY, inMode('width', floor.height)),
            ];
        }
    }
    // The luxury rigid box (Pacdora 360090), on the bottom box's board: the length across the floor three quarters down
    // it, the height up the head wall a quarter across the floor, and the width down the floor three quarters across it.
    // The book box with handle (361030) and the body lotion box (36101108) have the height three quarters across too.
    const oneTray = params?.style === 'rigid-book-handle' || params?.style === 'rigid-lotion-flip-top';
    if (params?.style === 'rigid-luxury-360090' || params?.style === 'rigid-square-drawer' || (params && oneTray)) {
        const flip = (poly: Pt[]) => (side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly);
        const box = (id: string) => {
            const panel = result.panels.find((q) => q.id === id);
            return panel && bounds([flip(panel.polygon)]);
        };
        const part = params.style === 'rigid-square-drawer' ? 'drawer' : 'base';
        const [floor, wall] = [box(`${part}-board-floor`), box(`${part}-board-back`)];
        if (floor && wall) {
            const dim = (x1: number, y1: number, x2: number, y2: number, value: number): DimensionSpec => ({
                x1, y1, x2, y2, valueMm: Math.round(value * 1e4) / 1e4, orientation: x1 === x2 ? 'vertical' : 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm: Math.min(floor.width, floor.height) * 0.1,
            });
            const across = (share: number) => (side === 'inside' ? floor.maxX - floor.width * share : floor.minX + floor.width * share);
            const y = floor.minY + floor.height * 0.75;
            const up = across(oneTray ? 0.75 : 0.25);
            // On a short one of these two the width's and the height's numbers keep off the fold beside them, a quarter of the floor away
            // (a letter is about 0.65 em). One still too long at the least size to read, as in inches, moves off it along the floor.
            const beside = (spec: DimensionSpec): DimensionSpec => {
                if (!oneTray) return spec;
                const letters = formatDimension(spec.valueMm, params.unit).length;
                const withinRoom = Math.max(readableDimensionFont(result.overallSize) * 0.6, (floor.width * 0.46) / (letters * 0.65));
                const half = (letters * 0.25 + 0.15) * withinRoom, x = Math.max(floor.minX + half, Math.min(floor.maxX - half, spec.x1));
                return { ...spec, withinRoom, ...(half > floor.width / 4 && half < floor.width / 2 ? { labelAt: { x, y: (spec.y1 + spec.y2) / 2 } } : {}) };
            };
            return [
                dim(floor.minX, y, floor.maxX, y, inMode('length', floor.width)),
                beside(dim(up, wall.minY, up, wall.maxY, inMode('depth', wall.height))),
                beside(dim(across(0.75), floor.minY, across(0.75), floor.maxY, inMode('width', floor.height))),
            ];
        }
    }
    // The luxury rigid box (Pacdora 360151), on the cover's board: the length across the top a quarter down it, the
    // height down the back two thirds across, and the width down the bottom three quarters across.
    if (params?.style === 'rigid-luxury-360151') {
        const flip = (poly: Pt[]) => (side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly);
        const box = (id: string) => {
            const panel = result.panels.find((q) => q.id === id);
            return panel && bounds([flip(panel.polygon)]);
        };
        const [top, back, bottom] = [box('lid-board-top'), box('lid-board-back'), box('lid-board-bottom')];
        if (top && back && bottom) {
            // One size for the three numbers, each wholly inside the narrow board they are written on.
            const fontSizeMm = Math.min(readableDimensionFont(result.overallSize), top.width * 0.17);
            const dim = (x1: number, y1: number, x2: number, y2: number, value: number): DimensionSpec => ({
                x1, y1, x2, y2, valueMm: Math.round(value * 1e4) / 1e4, orientation: x1 === x2 ? 'vertical' : 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm,
            });
            const across = (share: number) => (side === 'inside' ? top.maxX - top.width * share : top.minX + top.width * share);
            const y = top.minY + top.height * 0.25;
            return [
                dim(top.minX, y, top.maxX, y, inMode('length', top.width)),
                dim(across(2 / 3), back.minY, across(2 / 3), back.maxY, inMode('depth', back.height)),
                dim(across(0.75), bottom.minY, across(0.75), bottom.maxY, inMode('width', bottom.height)),
            ];
        }
    }
    const hasBaseBoard =
        result.parts?.includes('base-board') || result.panels.some((panel) => panel.part === 'base-board');
    // Rigid lid & base (Pacdora 366010), the double door box (362081) and the magnetic gift box (36101102): their sizes on the base board, as Pacdora marks them. The
    // board's floor is the inside length × width; the depth is its wall less the floor board (a lid & base: its whole wall).
    const lidBaseFloor = params && (params.rigidCoreProfile === 360120 || ['rigid-lid-base', 'lotion-lid-36601009', 'rigid-double-door', 'rigid-double-door-open', 'rigid-magnetic-gift', 'rigid-flip-magnetic', 'rigid-open-gift', 'rigid-half-center-open', 'rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-book', 'rigid-jewelry-gift', 'rigid-lined-lid'].includes(params.style)) ? result.panels.find((panel) => panel.id === 'base-board-floor') : undefined;
    const lidBaseWall = lidBaseFloor && result.panels.find((panel) => panel.id === 'base-board-back');
    if (lidBaseFloor && lidBaseWall) {
        const flip = (poly: Pt[]) => (side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly);
        const f = bounds([flip(lidBaseFloor.polygon)]);
        const w = bounds([flip(lidBaseWall.polygon)]);
        const board = Math.max(0, (w.width - f.width) / 2);
        const depth = params?.rigidCoreProfile === 36010101 || params?.rigidCoreProfile === 36010102 ? w.height : params?.style === 'rigid-lid-base' || params?.style === 'lotion-lid-36601009' || params?.style === 'rigid-flip-magnetic' || params?.style === 'rigid-jewelry' || params?.style === 'rigid-jewelry-drawer' || params?.style === 'rigid-jewelry-gift' || params?.style === 'rigid-lined-lid' ? w.height : w.height - (params?.style === 'rigid-magnetic-gift' ? toMm(params.rigid?.boardThickness ?? params.thickness, params.unit) : board);
        const flip360110 = !!params && isFlipMagnetic360110(params);
        // The jewelry gift box (36018004), the flip top magnetic gift box (360110) and the box with lid (360011) have them a quarter in.
        const inset = params?.style === 'rigid-jewelry-gift' || flip360110 || params?.style === 'rigid-lined-lid' ? 0.25 : 0.2;
        const x = side === 'inside' ? f.minX + f.width * inset : f.maxX - f.width * inset;
        // The jewelry box (361010) and 360110: the wall's arrow is over the other end of the floor.
        const wallX = params?.style === 'rigid-jewelry' || flip360110 ? f.minX + f.maxX - x : x;
        const font = { fontSizeMm: Math.min(f.width, f.height) * 0.1 };
        const dim = (x1: number, y1: number, x2: number, y2: number, valueMm: number, orientation: 'horizontal' | 'vertical'): DimensionSpec => ({
            x1,
            y1,
            x2,
            y2,
            valueMm,
            orientation,
            color: BASIC_DIM_COLOR,
            placement: 'inside',
            ...font,
        });
        if (params?.options?.skincareLid) {
            // Pacdora 36601001, Hard board paper of bottom box only: L across the floor,
            // W down its right side, D on the top wall. Values stay parametric.
            const L = toMm(params.length, params.unit);
            const W = toMm(params.width, params.unit);
            const D = toMm(params.depth, params.unit);
            const wx = side === 'inside' ? f.minX + f.width * 0.18 : f.maxX - f.width * 0.18;
            return [
                dim(f.minX, f.maxY - f.height * 0.18, f.maxX, f.maxY - f.height * 0.18, L, 'horizontal'),
                dim(wx, f.minY, wx, f.maxY, W, 'vertical'),
                dim(f.minX + f.width * 0.5, w.minY, f.minX + f.width * 0.5, w.minY + D, D, 'vertical'),
            ];
        }
        return [
            dim(f.minX, f.maxY - f.height * inset, f.maxX, f.maxY - f.height * inset, f.width, 'horizontal'),
            dim(x, f.minY, x, f.maxY, f.height, 'vertical'),
            dim(wallX, w.minY, wallX, w.minY + depth, depth, 'vertical'),
        ];
    }
    if (hasBaseBoard) {
        const baseBoard = result.panels.find((panel) => panel.id === 'base-board' && panel.part === 'base-board');
        if (!baseBoard) return [];

        const poly = side === 'inside' ? mirrorPolygonX(baseBoard.polygon, result.overallSize.width) : baseBoard.polygon;
        const b = bounds([poly]);
        const creaseCount = baseBoard.creases?.length ?? 0;
        const h = creaseCount >= 4 ? Math.max(0, (b.width - (creaseCount >= 2 ? 0 : 0)) * 0) : 0;
        const xCreases = (baseBoard.creases ?? [])
            .map((c) => {
                const pts = [c.a, c.b].map((p) => (side === 'inside' ? { x: result.overallSize.width - p.x, y: p.y } : p));
                return Math.abs(pts[0].x - pts[1].x) < 0.01 ? pts[0].x : null;
            })
            .filter((v): v is number => v !== null)
            .sort((a, bVal) => a - bVal);
        const yCreases = (baseBoard.creases ?? [])
            .map((c) => {
                const pts = [c.a, c.b].map((p) => (side === 'inside' ? { x: p.x, y: p.y } : p));
                return Math.abs(pts[0].y - pts[1].y) < 0.01 ? pts[0].y : null;
            })
            .filter((v): v is number => v !== null)
            .sort((a, bVal) => a - bVal);

        void h;
        const innerMinX = xCreases.length >= 2 ? xCreases[0] : b.minX;
        const innerMaxX = xCreases.length >= 2 ? xCreases[xCreases.length - 1] : b.maxX;
        const innerMinY = yCreases.length >= 2 ? yCreases[0] : b.minY;
        const innerMaxY = yCreases.length >= 2 ? yCreases[yCreases.length - 1] : b.maxY;
        const innerW = Math.max(0, innerMaxX - innerMinX);
        const innerH = Math.max(0, innerMaxY - innerMinY);
        const flapH = Math.max(0, innerMinY - b.minY);

        // Flip Top Magnetic 361011 in Inner/Outer size mode: the crease
        // spans read Manufacture (184 x 104 x 42.15 at 2 mm board) while
        // the fields read Pacdora's inner (180 x 100 x 40) or outer
        // (190.3 x 109.3 x 47.6). Centre the mode's spans on the same
        // crease box and top flap the manufacture arrows use.
        if (params?.style === 'rigid-magnetic' && params.rigidCoreProfile === 361011
            && params.magnetic361011SizeMode && params.magnetic361011SizeMode !== 'manufacture') {
            const modes = magnetic361011SizeModes(params);
            const shown = params.magnetic361011SizeMode === 'inside' ? modes.inner : modes.outer;
            const cx = (innerMinX + innerMaxX) / 2, cy = (innerMinY + innerMaxY) / 2;
            const flapCy = (b.minY + innerMinY) / 2;
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            return [
                { ...common, orientation: 'horizontal' as const, x1: cx - shown.length / 2, x2: cx + shown.length / 2, y1: innerMaxY - innerH * 0.14, y2: innerMaxY - innerH * 0.14, valueMm: shown.length },
                { ...common, orientation: 'vertical' as const, x1: innerMaxX - innerW * 0.08, x2: innerMaxX - innerW * 0.08, y1: cy - shown.width / 2, y2: cy + shown.width / 2, valueMm: shown.width },
                { ...common, orientation: 'vertical' as const, x1: cx, x2: cx, y1: flapCy - shown.depth / 2, y2: flapCy + shown.depth / 2, valueMm: shown.depth },
            ];
        }

        return [
            {
                x1: innerMinX,
                y1: innerMaxY - innerH * 0.14,
                x2: innerMaxX,
                y2: innerMaxY - innerH * 0.14,
                valueMm: innerW,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: innerMaxX - innerW * 0.08,
                y1: innerMinY,
                x2: innerMaxX - innerW * 0.08,
                y2: innerMaxY,
                valueMm: innerH,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: innerMinX + innerW * 0.5,
                y1: b.minY,
                x2: innerMinX + innerW * 0.5,
                y2: innerMinY,
                valueMm: flapH,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // 36021001 Drawer Gift Box: length across the drawer board strip,
    // width down its width panel and depth down its depth panel, blue
    // arrows inside the panels. Values follow custom sizes.
    if (params?.style === 'drawer-gift-36021001') {
        const depthPanel = result.panels.find((panel) => panel.id === 'drawer-board-face-3');
        const widthPanel = result.panels.find((panel) => panel.id === 'drawer-board-face-2');
        if (depthPanel && widthPanel) {
            const flip = (poly: Pt[]) => side === 'inside' ? mirrorPolygonX(poly, result.overallSize.width) : poly;
            const db = bounds([flip(depthPanel.polygon)]);
            const wb = bounds([flip(widthPanel.polygon)]);
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: PACDORA_DIM_COLOR, placement: 'inside' as const, arrowStyle: 'open' as const, fontSizeMm: Math.min(width, depth) * 0.11 };
            const widthX = wb.minX + wb.width * (side === 'inside' ? 0.25 : 0.75);
            const depthX = db.minX + db.width * (side === 'inside' ? 0.75 : 0.25);
            return [
                { ...common, x1: wb.minX, x2: wb.minX + length, y1: wb.maxY + depth * 0.88, y2: wb.maxY + depth * 0.88, valueMm: length, orientation: 'horizontal' },
                { ...common, x1: widthX, x2: widthX, y1: wb.minY, y2: wb.minY + width, valueMm: width, orientation: 'vertical' },
                { ...common, x1: depthX, x2: depthX, y1: db.minY, y2: db.minY + depth, valueMm: depth, orientation: 'vertical' },
            ];
        }
    }

    const hasDrawerBoard =
        result.parts?.includes('drawer-board') || result.panels.some((panel) => panel.part === 'drawer-board');
    if (hasDrawerBoard && params?.style !== 'long-sleeve-drawer') {
        const backdrop = result.panels.find((panel) => panel.id === 'board-backdrop');
        const foldTop = result.panels.find((panel) => panel.id === 'board-flap-top');
        const foldBottom = result.panels.find((panel) => panel.id === 'board-flap-bottom');
        if (!backdrop || !foldTop || !foldBottom) return [];

        const transform = (pts: Pt[]) => (side === 'inside' ? mirrorPolygonX(pts, result.overallSize.width) : pts);
        const sheet = bounds([transform(backdrop.polygon)]);
        const topB = bounds([transform(foldTop.polygon)]);
        const bottomB = bounds([transform(foldBottom.polygon)]);

        const baseMinX = topB.minX;
        const baseMaxX = topB.maxX;
        const baseMinY = topB.minY;
        const baseMaxY = bottomB.minY;
        const baseW = baseMaxX - baseMinX;
        const baseH = baseMaxY - baseMinY;
        const height = Math.max(0, baseMinY - sheet.minY);

        return [
            {
                x1: baseMinX,
                y1: baseMaxY - baseH * 0.14,
                x2: baseMaxX,
                y2: baseMaxY - baseH * 0.14,
                valueMm: baseW,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: baseMaxX - baseW * 0.08,
                y1: baseMinY,
                x2: baseMaxX - baseW * 0.08,
                y2: baseMaxY,
                valueMm: baseH,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: baseMinX + baseW * 0.5,
                y1: sheet.minY,
                x2: baseMinX + baseW * 0.5,
                y2: baseMinY,
                valueMm: height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const measured = measurePanels(result.panels, side, result.overallSize.width);
    if (!measured.length) return [];

    const primary = measured.filter((m) => !AUXILIARY_PANEL_RE.test(m.panel.id));
    const pool = (primary.length ? primary : measured).sort((a, b) => b.area - a.area);

    const byId = new Map(measured.map((m) => [m.panel.id, m]));
    if (params?.style === 'book-sleeve') {
        // Pacdora 128021 marks the tray: length and width on its floor, height up the wall behind it.
        const base = byId.get('base'), wall = byId.get('wall-back');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height) * 0.1 };
            const from = (m: PanelBox, at: number) => m.minX + m.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height * 0.75;
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: from(base, 0.25), x2: from(base, 0.25), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: from(wall, 0.75), x2: from(wall, 0.75), y1: wall.minY, y2: wall.maxY, valueMm: wall.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'folding-display') {
        // Pacdora 150022: width high on the base, length down its middle, height low on the back wall.
        const base = byId.get('base'), wall = byId.get('back');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, wall.width * 2) * 0.1 };
            const [high, low, x] = [base.minY + base.height * 0.25, base.minY + base.height * 0.75, base.minX + base.width / 2];
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: high, y2: high, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: low, y2: low, valueMm: wall.width, orientation: 'horizontal' },
            ];
        }
    }
    if (params?.style === 'triangle-twist') {
        // Pacdora 114070: length low on the first wall, height down the crease line beside the third.
        const first = byId.get('wall-up-1'), third = byId.get('wall-up-3');
        if (first && third) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(first.width, first.height * 1.5) * 0.1 };
            const y = first.minY + first.height * 0.74;
            const x = side === 'inside' ? third.maxX : third.minX;
            return [
                { ...common, x1: first.minX, x2: first.maxX, y1: y, y2: y, valueMm: first.width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: third.minY, y2: third.maxY, valueMm: third.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'tuck-back-open' || params?.style === 'square-box') {
        // Pacdora 103090 and 10001001: length low on the back, width high on the side beside it, height down the front.
        const [back, wall, front] = ['back', 'side-1', 'front'].map((id) => byId.get(id));
        if (back && wall && front && params) {
            const mm = (v: number) => (params.unit === 'in' ? v * 25.4 : v);
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(back.width, wall.width, front.height) * 0.1 };
            const depth = mm(params.depth);
            const x = front.minX + front.width * (side === 'inside' ? 0.26 : 0.74);
            const [low, high] = [front.minY + depth * 0.75, front.minY + depth * 0.25];
            return [
                { ...common, x1: back.minX, x2: back.maxX, y1: low, y2: low, valueMm: back.width, orientation: 'horizontal' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: high, y2: high, valueMm: wall.width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: front.minY, y2: front.minY + depth, valueMm: depth, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'ampoule-lock-top') {
        // Pacdora 10201801: length low across the front, width high across the first side, height down the back at its far quarter.
        const [front, wall, back] = ['front', 'side-1', 'back'].map((id) => byId.get(id));
        if (front && wall && back) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(front.width, wall.width, front.height) * 0.1 };
            const low = front.minY + front.height * 0.75, high = front.minY + front.height * 0.25, x = back.minX + back.width * (side === 'inside' ? 0.25 : 0.75);
            return [
                { ...common, x1: front.minX, x2: front.maxX, y1: low, y2: low, valueMm: inMode('length', front.width), orientation: 'horizontal' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: high, y2: high, valueMm: inMode('width', wall.width), orientation: 'horizontal' },
                // The arrow starts at the back's own top edge, which lies the dust flaps' drop under the lid's crease; the number is the front's height (69.5 mm of arrow for 70 on 0.5 mm board, 31 December 2026).
                { ...common, x1: x, x2: x, y1: back.minY, y2: front.maxY, valueMm: inMode('depth', front.height), orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'gusseted-polygon-tube') {
        // Pacdora 181230: the length on the floor from its crease to the middle, the height on the first wall, at three quarters of its
        // width, or nearer its middle where the number could not be read there without running into the next wall.
        const floor = byId.get('floor'), wall = byId.get('wall-1');
        if (floor && wall) {
            const L = sizeToMm(params.length, params), x = floor.minX + floor.width / 2;
            // Drawn, a character is up to 0.66 em wide; the rest keeps the number off the crease.
            const letters = (value: number) => formatDimension(value, params.unit).length * 0.66 + 1;
            // As large on a large sheet as on a small one: 2.6% of the sheet where that fits at three quarters, 1.6% at least (1.8% on a
            // tall sheet, which is shown smaller) where the wall has it.
            const sheet = Math.max(result.overallSize.width, result.overallSize.height);
            const { width: across, height: down } = result.overallSize, share = down > across * 0.8 ? 0.018 : 0.016;
            const least = Math.max(sheet * share, readableDimensionFont(result.overallSize)), em = wall.width / letters(wall.height);
            const fitted = Math.max(Math.min(sheet * 0.026, em / 2), Math.min(least, em));
            // A wall lower than its number: the number stands over the arrow, on the lid, a little smaller to stay off the pleat.
            const low = fitted > wall.height * 0.45, fontSizeMm = low ? Math.min(fitted, em * 0.85) : fitted;
            const half = (letters(wall.height) * fontSizeMm) / 2;
            const free = Math.min(wall.width / 2, Math.max(wall.width / 4, half)), w = side === 'inside' ? wall.minX + free : wall.maxX - free;
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm, orientation: 'vertical' as const };
            // On a tall, thin tube nothing that can be read fits the wall or the floor: the number stands beside its arrow, off the sheet
            // (in both views on the left; right of the sheet is the overall height).
            const off = sheet * 0.026, gap = off * 0.5, onFloor = Math.min(fontSizeMm, L / letters(L), L * 0.45);
            const beside = (value: number, right: number, y: number) => ({ fontSizeMm: off, labelExact: true as const, labelAt: { x: right - gap - (letters(value) * off) / 2, y } });
            const dusts = result.panels.filter((panel) => /^dust-/.test(panel.id)).flatMap((panel) => panel.polygon.map((q) => q.y));
            const length = { ...common, x1: x, x2: x, y1: floor.minY, y2: floor.minY + L, valueMm: L, fontSizeMm: onFloor,
                ...(onFloor < sheet * 0.0155 ? beside(L, floor.minX, Math.max(floor.minY + L / 2, Math.max(floor.minY, ...dusts) + (result.bleed ?? 3) + off * 0.6)) : {}) };
            // Just off the arrow's middle: the arrow is broken only for a number that stands on it.
            if (em < sheet * (down > across ? 0.0175 : 0.0155)) return [length, { ...common, x1: w, x2: w, y1: wall.minY, y2: wall.maxY, valueMm: wall.height, ...beside(wall.height, 0, wall.minY + wall.height * 0.49) }];
            return [
                length,
                { ...common, x1: w, x2: w, y1: wall.minY, y2: wall.maxY, valueMm: wall.height, roomRight: free * 2, withinRoom: Math.min((free * 2) / letters(wall.height), low ? em * 0.85 : Infinity), ...(low ? { labelExact: true as const, labelAt: { x: w, y: wall.minY - fontSizeMm * 0.8 } } : {}) },
            ];
        }
    }
    if (params?.style === 'six-grid') {
        // Pacdora 204030: height and length in the first wall, width across the second.
        const [first, second] = ['wall-1', 'wall-2'].map((id) => byId.get(id));
        if (first && second) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(first.width, second.width, first.height) * 0.1 };
            const low = first.minY + first.height * 0.75, high = first.minY + first.height * 0.24, x = first.minX + first.width * 0.25;
            return [
                { ...common, x1: first.minX, x2: first.maxX, y1: low, y2: low, valueMm: inMode('length', first.width), orientation: 'horizontal' },
                // The last wall is a millimetre short; the second is the whole width.
                { ...common, x1: second.minX, x2: second.maxX, y1: high, y2: high, valueMm: inMode('width', second.width), orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: first.minY, y2: first.maxY, valueMm: inMode('depth', first.height), orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'flip-top-fixed') {
        // Pacdora 150440: width and height down the base and the back at its two quarters. The length lies three quarters of the height
        // under the back's crease, on a narrow, high box so on the front (seven boxes read, 31 December 2026); ours keeps off the front's crease.
        const base = byId.get('base'), back = byId.get('back');
        if (base && back) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, back.height * 2) * 0.08 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const down = back.height * 0.75, clear = common.fontSizeMm * 0.9, past = down - base.height;
            const y = base.minY + (Math.abs(past) >= clear ? down : base.height + (past > 0 ? clear : -clear));
            // On a low, large box each number is as large as its own place takes, up to a fiftieth of the sheet: by the height alone all three were too small to read.
            const wish = Math.min(Math.max(result.overallSize.width, result.overallSize.height) * 0.02, base.width * 0.06);
            const upTo = (...rooms: number[]) => ({ fontSizeMm: Math.max(common.fontSizeMm, Math.min(wish, ...rooms)) });
            const lengthRoom = Math.min(y - base.minY, Math.abs(base.maxY - y)) * 1.4, widthRoom = Math.min(base.height * 0.2, Math.abs(y - (base.minY + base.maxY) / 2) * 1.4);
            // On a still lower wall neither the length nor the height has room for a number that can be read: both stand on the floor then, in one row
            // under the length's arrow, the height's below its own. The arrows stay. Our own rule, as on 128024.
            const row = y + wish * 0.85, half = (key: 'length' | 'depth', mm: number) => formatDimension(inMode(key, mm), params.unit).length * 0.33 * wish;
            const lengthHalf = half('length', base.width), heightHalf = half('depth', back.height), way = side === 'inside' ? -1 : 1, middle = base.minX + base.width / 2;
            const off = Math.max(base.width / 4, lengthHalf + heightHalf + wish * 0.6);
            const onFloor = back.height * 0.75 < wish * 0.6 && row + wish * 1.6 < base.minY + base.height / 2 && off + heightHalf < base.width / 2;
            return [
                { ...common, ...(onFloor ? { fontSizeMm: wish, labelBelowLine: true, labelOffsetMm: row - y } : upTo(lengthRoom)), x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: inMode('length', base.width), orientation: 'horizontal' },
                { ...common, ...upTo(widthRoom), x1: from(0.25), x2: from(0.25), y1: base.minY, y2: base.maxY, valueMm: inMode('width', base.height), orientation: 'vertical' },
                { ...common, ...(onFloor ? { fontSizeMm: wish, labelAt: { x: middle + way * off, y: row }, labelExact: true as const } : upTo(back.height * 0.75)), x1: from(0.75), x2: from(0.75), y1: back.minY, y2: back.maxY, valueMm: inMode('depth', back.height), orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'rotating-gift') {
        // Pacdora 184130: all three on the tray, the length down its floor, the width across it, the height up its end wall
        // all right of the middle or on it. Pacdora sets them at two thirds of the floor and five sixths of the wall, over each other's
        // lines, and a height that does not fit beside the wall (31 December 2026); ours stay inside their own piece, off every line and arrow.
        const floor = byId.get('tray'), wall = byId.get('tray-end-back');
        if (floor && wall) {
            const long = (mm: number) => formatDimension(mm, params.unit).length * 0.66;
            const [l, w, h] = [long(floor.height), long(floor.width), long(wall.height)];
            const wish = Math.max(Math.min(floor.width, floor.height) * 0.1, readableDimensionFont(result.overallSize));
            // The length over the width, whose arrow still shows at both its ends, or on a short, wide floor beside it, outward of its own arrow.
            const over = Math.min(floor.height * 0.2, floor.width / (l + 0.6), (floor.width - 2.2) / (w + 1.6)), beside = Math.min(floor.height * 0.6, (floor.width * 0.25) / (l + 0.8));
            const sideways = over < wish && beside > over, font = Math.min(wish, sideways ? beside : over);
            const way = side === 'inside' ? 1 : -1, middle = floor.minX + floor.width / 2, x = middle - (way * floor.width) / 4;
            const y = floor.minY + floor.height / 2, low = sideways ? y : floor.minY + floor.height * 0.75;
            const reach = floor.width / 2 - (l / 2 + 0.3) * font;
            const lengthAt = sideways ? x - way * (l / 2 + 0.4) * font : Math.max(middle - reach, Math.min(middle + reach, x));
            // The height beside its arrow, towards the middle; on a wall too low to read it on, right under it on the floor.
            const room = (floor.width * 0.75) / (h + 0.7), onWall = Math.min(font, room, wall.height * 0.75), under = Math.min(font, room), drop = onWall < under * 0.6 && !sideways;
            const high = drop ? under : onWall;
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, labelExact: true as const };
            const size = (mm: number) => ({ fontSizeMm: mm, withinRoom: mm });
            return [
                { ...common, ...size(font), x1: floor.minX, x2: floor.maxX, y1: low, y2: low, valueMm: inMode('width', floor.width), orientation: 'horizontal', labelAt: { x: middle, y: low } },
                { ...common, ...size(font), x1: x, x2: x, y1: floor.minY, y2: floor.maxY, valueMm: inMode('length', floor.height), orientation: 'vertical', labelAt: { x: lengthAt, y: sideways ? y + 0.01 : y } },
                { ...common, ...size(high), x1: x, x2: x, y1: wall.minY, y2: wall.maxY, valueMm: inMode('depth', wall.height), orientation: 'vertical', labelAt: { x: x + way * (h / 2 + 0.4) * high, y: drop ? floor.minY + high * 0.8 : (wall.minY + wall.maxY) / 2 + 0.01 } },
            ];
        }
    }
    if (params?.style === 'lock-end') {
        // Pacdora 203010: length and width across the base's floor, height across its left wall.
        const floor = byId.get('base'), wall = byId.get('base-left');
        if (floor && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(floor.width, floor.height, wall.width) * 0.1 };
            const low = floor.minY + floor.height * 0.75, x = floor.minX + floor.width * 0.25, y = floor.minY + floor.height * 0.84;
            return [
                { ...common, x1: floor.minX, x2: floor.maxX, y1: low, y2: low, valueMm: inMode('length', floor.width), orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: floor.minY, y2: floor.maxY, valueMm: inMode('width', floor.height), orientation: 'vertical' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: y, y2: y, valueMm: inMode('depth', wall.width), orientation: 'horizontal' },
            ];
        }
    }
    if (params?.style === 'tuck-end-handle' || params?.style === 'cake-handle') {
        // Pacdora 112043 and 11208301: length across the first wall, width across the second, height down the third.
        const [first, second, third] = ['wall-1', 'wall-2', 'wall-3'].map((id) => byId.get(id));
        if (first && second && third) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR };
            const fontSizeMm = Math.min(first.width, second.width, third.height) * 0.1;
            const y = first.minY + first.height * 0.5;
            // On a low box the number does not fit into its arrow: it stands right of it, in the same wall, as on Pacdora.
            const low = third.height < (first.width + second.width) * 0.2;
            const x = third.minX + third.width * (low ? 0.12 : 0.5);
            return [
                { ...common, fontSizeMm, x1: first.minX, x2: first.maxX, y1: y, y2: y, valueMm: first.width, orientation: 'horizontal' },
                { ...common, fontSizeMm, x1: second.minX, x2: second.maxX, y1: y, y2: y, valueMm: second.width, orientation: 'horizontal' },
                { ...common, ...(low ? { roomRight: third.width * 0.85, withinRoom: true as const } : { fontSizeMm }), x1: x, x2: x, y1: third.minY, y2: third.maxY, valueMm: third.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'hanging-flip-top-window') {
        // Pacdora 102051: length across the front a quarter of the way down it, height down the front three quarters
        // of the way across, width across the first side three quarters of the way down.
        const [front, side] = ['front', 'side-1'].map((id) => byId.get(id));
        if (front && side) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(front.width, front.height) * 0.1 };
            // The side lies right of the front seen from outside, left of it seen from inside.
            const right = side.maxX > front.maxX;
            const x = front.minX + front.width * (right ? 0.75 : 0.25);
            const [y, low] = [front.minY + front.height * 0.25, side.minY + side.height * 0.75];
            // The side's own piece starts a board inside the front (the lock slot's lip): the arrow starts on the crease.
            const [from, to] = right ? [front.maxX, side.maxX] : [side.minX, front.minX];
            // A side narrower than its number has it written upwards, over the arrow (drawn, a character is up to 0.66 em wide).
            const long = formatDimension(to - from, params.unit).length * 0.66;
            const most = Math.min(Math.max(common.fontSizeMm, readableDimensionFont(result.overallSize)), (to - from) * 0.7, (low - side.minY) / (long + 1.2));
            const turned = (to - from) < (long + 0.5) * common.fontSizeMm
                ? { labelTurned: true as const, labelExact: true as const, withinRoom: most, labelAt: { x: (from + to) / 2, y: low - (long / 2 + 0.7) * most } }
                : {};
            return [
                { ...common, x1: front.minX, x2: front.maxX, y1: y, y2: y, valueMm: front.width, orientation: 'horizontal' },
                { ...common, x1: from, x2: to, y1: low, y2: low, valueMm: to - from, orientation: 'horizontal', ...turned },
                { ...common, x1: x, x2: x, y1: front.minY, y2: front.maxY, valueMm: front.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'slide-square-gift') {
        // Pacdora 16302001: all three on the scalloped piece. Length across its floor, a quarter of the floor below the
        // middle; width down the floor, a quarter right of the middle; height across the wall at the right and its
        // petal, from the floor crease to the petal's tip, a quarter above the middle (through the upper petal's centre).
        const floor = byId.get('floor');
        if (floor) {
            const walls = bounds(result.panels.filter((panel) => /^wall-(left|right)/.test(panel.id)).map((panel) => panel.polygon));
            const reach = (walls.width - floor.width) / 2;
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(floor.width, reach) * 0.1 };
            const y = floor.minY + floor.height * 0.75, x = floor.minX + floor.width * 0.75, high = floor.minY + floor.height * 0.25;
            // The three numbers stand a quarter of the floor apart, one under the other: no larger than leaves them clear of each
            // other, and the width's, wide for its arrow's place, wholly on the floor (drawn, a character is up to 0.66 em wide).
            const long = formatDimension(floor.height, params.unit).length * 0.66;
            const withinRoom = Math.min(floor.height * 0.17, (floor.width * 0.9) / long);
            return [
                // Where the number is too wide for its arrow it goes under the arrow, clear of the width's number at the floor's middle.
                { ...common, x1: floor.minX, x2: floor.maxX, y1: y, y2: y, valueMm: floor.width, orientation: 'horizontal', withinRoom, labelBelow: true },
                { ...common, x1: floor.maxX, x2: floor.maxX + reach, y1: high, y2: high, valueMm: reach, orientation: 'horizontal', withinRoom },
                { ...common, x1: x, x2: x, y1: floor.minY, y2: floor.maxY, valueMm: floor.height, orientation: 'vertical', withinRoom, labelAt: { x: Math.min(x, floor.maxX - (long / 2 + 0.15) * withinRoom), y: (floor.minY + floor.maxY) / 2 } },
            ];
        }
    }
    if (params?.style === 'flip-top-folio') {
        // Pacdora 156260: length high on the base, width down it at seven tenths, height up the end strip above it at three quarters.
        const base = byId.get('base'), end = byId.get('end-top');
        if (base && end) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, end.height * 2) * 0.08 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height / 12;
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: from(0.7), x2: from(0.7), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: from(0.75), x2: from(0.75), y1: end.minY, y2: end.maxY, valueMm: end.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'fefco-0471') {
        // Pacdora 156000: length across the base at three quarters of its depth, width down it at a quarter, height up
        // the back wall at three quarters of the way between its two upright creases.
        const base = byId.get('base'), back = byId.get('back'), walls = [byId.get('wall-left'), byId.get('wall-right')];
        if (base && back && walls[0] && walls[1]) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, back.height * 2) * 0.08 };
            const at = (lo: number, hi: number, part: number) => lo + (hi - lo) * (side === 'inside' ? 1 - part : part);
            const middle = base.minX + base.width / 2;
            // The crease of each side wall: its edge towards the base.
            const [left, right] = walls.map((wall) => (wall!.minX + wall!.maxX < 2 * middle ? wall!.maxX : wall!.minX)).sort((a, b) => a - b);
            const y = base.minY + base.height * 0.75;
            const [x, up] = [at(base.minX, base.maxX, 0.25), at(left, right, 0.75)];
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: up, x2: up, y1: back.minY, y2: back.maxY, valueMm: back.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'snap-back-open') {
        // Pacdora 103010: length low on the back, width at mid height on the side beside it, height down the front's middle.
        const [back, wall, front] = ['back', 'side-1', 'front'].map((id) => byId.get(id));
        if (back && wall && front) {
            const mm = (v: number) => (params.unit === 'in' ? v * 25.4 : v);
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(back.width, wall.width * 1.4, front.height) * 0.1 };
            const depth = mm(params.depth);
            const [low, half] = [front.minY + depth * 0.75, front.minY + depth * 0.5];
            const x = front.minX + front.width / 2;
            return [
                { ...common, x1: back.minX, x2: back.maxX, y1: low, y2: low, valueMm: back.width, orientation: 'horizontal' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: half, y2: half, valueMm: wall.width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: front.minY, y2: front.minY + depth, valueMm: depth, orientation: 'vertical' },
            ];
        }
    }
    if (params?.giftTrayDrawer128091) {
        // Pacdora 128091 marks the tray: height a quarter down its lid, length at three quarters across it, width at a quarter
        // across the wall that carries it.
        const base = byId.get('tray-lid'), wall = byId.get('tray-front');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, wall.height * 2) * 0.1 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height * 0.25;
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: from(0.75), x2: from(0.75), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: from(0.25), x2: from(0.25), y1: wall.minY, y2: wall.maxY, valueMm: wall.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'gift-drawer-insert' || params?.style === 'four-fold-lid-base') {
        // Pacdora 128150 marks the sleeve, 160170 the base: length and width on its floor, height up the wall behind it.
        const sleeve = params.style === 'gift-drawer-insert';
        const base = byId.get(sleeve ? 'sleeve-bottom' : 'base'), wall = byId.get(sleeve ? 'sleeve-back' : 'wall-back');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, wall.height * 2) * 0.1 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height * 0.67;
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: from(0.33), x2: from(0.33), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: from(0.67), x2: from(0.67), y1: wall.minY, y2: wall.maxY, valueMm: wall.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'sweet-lid-base' || params?.style === 'tear-open' || params?.style === 'ribbon-tray') {
        // Pacdora 16101202 and 114090 mark the base: length high on its floor (114090 low), width at three quarters, height up the wall behind at a quarter.
        const base = byId.get('base'), wall = byId.get('wall-back');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, wall.height * 2) * 0.1 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height * (params.style === 'tear-open' ? 0.75 : 1 / 3);
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: from(0.75), x2: from(0.75), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: from(0.25), x2: from(0.25), y1: wall.minY, y2: wall.maxY, valueMm: wall.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'front-open') {
        // Pacdora 105110 marks the back: length a third up, height at four fifths across; width half way up the side's low end.
        const base = byId.get('back'), wall = byId.get('side-1');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height) * 0.06 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const [y, low] = [base.maxY - base.height / 3, wall.maxY - wall.height * 0.42];
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: low, y2: low, valueMm: wall.width, orientation: 'horizontal' },
                { ...common, x1: from(0.8), x2: from(0.8), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'heart-lock') {
        // Pacdora 110081 marks the back: length and the width beside it a third down, height at two thirds.
        const base = byId.get('back'), wall = byId.get('side-1');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height) * 0.06 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height / 3;
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: y, y2: y, valueMm: wall.width, orientation: 'horizontal' },
                { ...common, x1: from(2 / 3), x2: from(2 / 3), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'platform-lid-base') {
        // Pacdora 163030 marks the box: length low on its floor, width at a third, height up the back wall at two thirds.
        const base = byId.get('base'), wall = byId.get('back');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, wall.height) * 0.1 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height * 0.75;
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: from(1 / 3), x2: from(1 / 3), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: from(2 / 3), x2: from(2 / 3), y1: wall.minY, y2: wall.maxY, valueMm: wall.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'finger-lid-base') {
        // Pacdora 160161 marks the base: length and width on its floor, height across its left wall.
        const base = byId.get('base'), wall = byId.get('side-left');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height) * 0.08 };
            const x = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            const [low, high] = [base.minY + base.height * 0.76, base.minY + base.height * 0.27];
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: low, y2: low, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: high, y2: high, valueMm: toMm(params.depth, params.unit), orientation: 'horizontal' },
            ];
        }
    }
    if (params?.style === 'one-piece-folder') {
        // Pacdora 151110: length high on the base, width down it at a quarter, height across the left wall.
        const base = byId.get('base'), wall = byId.get('wall-left');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, wall.width * 2) * 0.08 };
            const x = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            const [high, low] = [base.minY + base.height * 0.16, base.minY + base.height * 0.33];
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: high, y2: high, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: wall.minX, x2: wall.maxX, y1: low, y2: low, valueMm: wall.width, orientation: 'horizontal' },
            ];
        }
    }
    if (params?.style === 'auto-lock-lid') {
        // Pacdora 161130: length low on the tube's first wall, width high on the side after it, height up the next wall.
        const back = byId.get('back'), side1 = byId.get('side-1'), front = byId.get('front');
        if (back && side1 && front) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(back.width, side1.width, back.height * 0.7) * 0.15 };
            const across = (wall: PanelBox, at: number): DimensionSpec => {
                const y = wall.minY + back.height * at;
                return { ...common, x1: wall.minX, x2: wall.maxX, y1: y, y2: y, valueMm: wall.width, orientation: 'horizontal' };
            };
            const x = front.minX + front.width * (side === 'inside' ? 0.34 : 0.66);
            return [across(back, 0.67), across(side1, 0.33), { ...common, x1: x, x2: x, y1: front.minY, y2: front.maxY, valueMm: toMm(params.depth, params.unit), orientation: 'vertical' }];
        }
    }
    if (params?.style === 'gusset-auto-lock') {
        // Pacdora 116730: length on the first long wall, width on the side after it, height up the second long wall.
        const back = byId.get('back'), front = byId.get('front');
        if (back && front) {
            const height = toMm(params.depth, params.unit), width = toMm(params.width, params.unit);
            const [bottom, x0] = [back.maxY, side === 'inside' ? front.maxX : back.maxX];
            const x = front.minX + front.width * (side === 'inside' ? 0.34 : 0.66);
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(height * 0.12, width * 0.15) };
            const [y1, y2] = [bottom - height * 0.34, bottom - height * 0.25];
            return [
                { ...common, x1: back.minX, x2: back.maxX, y1, y2: y1, valueMm: back.width, orientation: 'horizontal' },
                { ...common, x1: x0, x2: x0 + width, y1: y2, y2, valueMm: width, orientation: 'horizontal' },
                { ...common, x1: x, x2: x, y1: bottom - height, y2: bottom, valueMm: height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'gift-box-with-window') {
        const back = byId.get('back'), left = byId.get('left'), front = byId.get('front');
        if (back && left && front) {
            // The gable continues above the body. Measure up from the bottom fold.
            const height = toMm(params.depth, params.unit);
            const bottom = front.maxY;
            const x = front.minX + front.width * (side === 'inside' ? 0.12 : 0.88);
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR,
                fontSizeMm: Math.min(height * 0.08, left.width * 0.14, front.width * 0.08) };
            const across = (wall: PanelBox, y: number): DimensionSpec => ({
                ...common, x1: wall.minX, x2: wall.maxX, y1: y, y2: y, valueMm: wall.width, orientation: 'horizontal',
            });
            return [
                across(back, bottom - height * 0.25),
                across(left, bottom - height * 0.75),
                { ...common, x1: x, x2: x, y1: bottom - height, y2: bottom, valueMm: height, orientation: 'vertical' },
            ];
        }
    }
    // Tree-shaped holiday box (Pacdora 181600), as on Pacdora: the base and
    // height arrows inside the body tree panel (180 across near its base,
    // 200 from apex to base line, clear of the trunk below it) and the depth
    // arrow inside the body band. The generic pick would label the band's
    // slope width instead and run the base arrow across the slopes.
    const [treeFront, treeBand] = [byId.get('tree-front'), byId.get('band-0')];
    if (params?.style === 'tree-holiday' && treeFront && treeBand) {
        const [length, width] = [params.length, params.width].map((v) => toMm(v, params.unit));
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(length, width) * 0.09 };
        const at = (box: PanelBox, r: number) => box.minX + box.width * (side === 'inside' ? 1 - r : r);
        const baseY = treeFront.minY + width;
        return [
            { x1: treeFront.minX, y1: treeFront.minY + width * 0.85, x2: treeFront.minX + length, y2: treeFront.minY + width * 0.85, valueMm: length, orientation: 'horizontal', ...common },
            { x1: at(treeFront, 0.56), y1: treeFront.minY, x2: at(treeFront, 0.56), y2: baseY, valueMm: width, orientation: 'vertical', ...common },
            { x1: at(treeBand, 0.62), y1: treeBand.minY, x2: at(treeBand, 0.62), y2: treeBand.maxY, valueMm: treeBand.height, orientation: 'vertical', ...common },
        ];
    }
    // 150040 FEFCO 0421: width and length inside the base, depth across the
    // lid-hinge wall (D deep, where the left wall is D-t).
    if (params?.style === 'fefco-0421' || params?.style === 'fefco-0429') {
        const base = byId.get('base'), right = byId.get('right');
        if (base && right) {
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(length, width) * 0.09 };
            const at = (box: PanelBox, r: number) => box.minX + box.width * (side === 'inside' ? 1 - r : r);
            return [
                { x1: base.minX, y1: base.minY + base.height * 0.72, x2: base.maxX, y2: base.minY + base.height * 0.72, valueMm: width, orientation: 'horizontal', ...common },
                { x1: at(base, 0.82), y1: base.minY, x2: at(base, 0.82), y2: base.maxY, valueMm: length, orientation: 'vertical', ...common },
                { x1: right.minX, y1: right.minY + right.height * 0.3, x2: right.minX + depth, y2: right.minY + right.height * 0.3, valueMm: depth, orientation: 'horizontal', ...common },
            ];
        }
    }
    // 110080 round lock: Pacdora marks length and height inside the front panel and the
    // narrow width across the spine, crease to crease. The back is a caliper shorter
    // than the height asked for, so measuring panels generically read 309 for 310.
    if (params?.style === 'tuck-round-lock') {
        const front = byId.get('front');
        if (front) {
            const l = toMm(params.length, params.unit);
            const w = toMm(params.width, params.unit);
            const h = toMm(params.depth, params.unit);
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(front.height * 0.07, front.width * 0.09) };
            const y = front.minY + front.height * 0.75;
            const spineEdge = side === 'inside' ? front.maxX : front.minX;
            const heightX = front.minX + front.width * (side === 'inside' ? 0.75 : 0.25);
            return [
                { ...common, x1: front.minX, x2: front.maxX, y1: y, y2: y, valueMm: l, orientation: 'horizontal' },
                { ...common, x1: spineEdge + (side === 'inside' ? w : -w), x2: spineEdge, y1: y, y2: y, valueMm: w, orientation: 'horizontal', labelBelowLine: true },
                { ...common, x1: heightX, x2: heightX, y1: front.minY, y2: front.maxY, valueMm: h, orientation: 'vertical' },
            ];
        }
    }
    // 150083 flip top rectangle: Pacdora-style arrows inside the base (L x W)
    // and down a side wall (D), values following custom sizes.
    if (params?.style === 'flip-top-rectangle-150083') {
        const base = byId.get('base'), wall = byId.get('left');
        if (base && wall) {
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(base.width, base.height) * 0.1 };
            const baseX = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            const wallY = wall.minY + wall.height * 0.75;
            return [
                { ...common, orientation: 'horizontal', x1: base.minX, x2: base.minX + length, y1: base.minY + base.height * 0.75, y2: base.minY + base.height * 0.75, valueMm: length },
                { ...common, orientation: 'vertical', x1: baseX, x2: baseX, y1: base.minY, y2: base.minY + width, valueMm: width },
                { ...common, orientation: 'horizontal', x1: wall.minX, x2: wall.minX + depth, y1: wallY, y2: wallY, valueMm: depth },
            ];
        }
    }
    // 156004 tuck snap lock (DXF 162.5x102x82): length + depth inside
    // the front wall, width down the base, arrows inside the panels.
    if (params?.style === 'tuck-snap-lock') {
        const front = byId.get('front'), base = byId.get('base');
        if (front && base) {
            const [l, w, d] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(front.height * 0.09, front.width * 0.07) };
            const y = front.minY + front.height * 0.75;
            const depthX = front.minX + front.width * (side === 'inside' ? 0.75 : 0.25);
            const widthX = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            return [
                { ...common, x1: front.minX, x2: front.minX + l, y1: y, y2: y, valueMm: l, orientation: 'horizontal' },
                { ...common, x1: depthX, x2: depthX, y1: front.minY, y2: front.minY + d, valueMm: d, orientation: 'vertical' },
                { ...common, x1: widthX, x2: widthX, y1: base.minY, y2: base.minY + w, valueMm: w, orientation: 'vertical' },
            ];
        }
    }
    // 106010 back-open auto-lock: length + height inside the front panel,
    // width inside side-1, crease to crease, as on the tuck family.
    if (params?.style === 'back-open-auto-lock') {
        const front = byId.get('front'), sidePanel = byId.get('side-1');
        if (front && sidePanel) {
            const [l, w, h] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(front.height * 0.07, front.width * 0.09) };
            const y = front.minY + front.height * 0.75;
            const heightX = front.minX + front.width * (side === 'inside' ? 0.75 : 0.25);
            return [
                { ...common, x1: front.minX, x2: front.minX + l, y1: y, y2: y, valueMm: l, orientation: 'horizontal' },
                { ...common, x1: sidePanel.minX, x2: sidePanel.minX + w, y1: y, y2: y, valueMm: w, orientation: 'horizontal', labelBelowLine: true },
                { ...common, x1: heightX, x2: heightX, y1: front.minY, y2: front.minY + h, valueMm: h, orientation: 'vertical' },
            ];
        }
    }
    // Four-sided corner flip top (151240): Pacdora-style blue arrows inside
    // the base floor (length x width) and inside the front wall (depth),
    // following custom sizes.
    if (params?.style === 'four-sided-corner-flip-top') {
        const base = byId.get('base-center'), front = byId.get('base-front');
        if (base && front) {
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: '#008cff', placement: 'inside' as const, fontSizeMm: Math.min(base.width, base.height) * 0.1 };
            const baseX = base.minX + base.width * (side === 'inside' ? 0.75 : 0.25);
            const frontX = front.minX + front.width * (side === 'inside' ? 0.25 : 0.75);
            return [
                { ...common, orientation: 'horizontal', x1: base.minX, x2: base.minX + length, y1: base.minY + base.height * 0.75, y2: base.minY + base.height * 0.75, valueMm: length },
                { ...common, orientation: 'vertical', x1: baseX, x2: baseX, y1: base.minY, y2: base.minY + width, valueMm: width },
                { ...common, orientation: 'vertical', x1: frontX, x2: frontX, y1: front.minY, y2: front.minY + depth, valueMm: depth },
            ];
        }
    }
    // Flower lid (163020): Pacdora marks the manufacture size with blue arrows inside the lid top
    // and inside the base floor. The floor itself is cut 5 mm larger, so its arrows span the
    // asked-for size centred in the panel rather than the panel's own 105.6 mm at defaults.
    if (params?.style === 'flower-lid-base') {
        const lid = byId.get('lid-top'), base = byId.get('base');
        if (lid && base) {
            const [length, width] = [toMm(params.length, params.unit), toMm(params.width, params.unit)];
            const common = { color: '#008cff', placement: 'inside' as const, fontSizeMm: Math.min(lid.width, lid.height) * 0.1 };
            const across = (m: PanelBox, span: number, at: number): DimensionSpec => {
                const x1 = m.minX + (m.width - span) / 2, y = m.minY + m.height * at;
                return { ...common, orientation: 'horizontal', x1, x2: x1 + span, y1: y, y2: y, valueMm: span };
            };
            const down = (m: PanelBox, span: number, at: number): DimensionSpec => {
                const y1 = m.minY + (m.height - span) / 2, x = m.minX + m.width * at;
                return { ...common, orientation: 'vertical', x1: x, x2: x, y1, y2: y1 + span, valueMm: span };
            };
            const lidX = side === 'inside' ? 0.25 : 0.75, baseX = side === 'inside' ? 0.75 : 0.25;
            return [across(lid, length, 0.75), down(lid, width, lidX), across(base, length, 0.25), down(base, width, baseX)];
        }
    }
    // 157080 Packaging Renovate: Pacdora marks 150 across a main wall, 60 down it (width)
    // and 60 down the top wall (depth), arrows inside the panels. Values follow custom sizes.
    if (params?.style === 'flip-top-renovate') {
        const front = byId.get('wall-front'), top = byId.get('wall-top');
        if (front && top) {
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(front.width, front.height) * 0.14 };
            const y = front.minY + front.height * 0.75;
            const frontX = front.minX + front.width * (side === 'inside' ? 0.25 : 0.75);
            const topX = top.minX + top.width * (side === 'inside' ? 0.75 : 0.25);
            return [
                { ...common, x1: front.minX, x2: front.minX + length, y1: y, y2: y, valueMm: length, orientation: 'horizontal' },
                { ...common, x1: frontX, x2: frontX, y1: front.minY, y2: front.minY + width, valueMm: width, orientation: 'vertical' },
                { ...common, x1: topX, x2: topX, y1: top.minY, y2: top.minY + depth, valueMm: depth, orientation: 'vertical' },
            ];
        }
    }
    // Square box with lid (188260): blue arrows inside the base for the square,
    // down the back wall for the depth, and across the lid.
    if (params?.style === 'square-lid-base') {
        const lid = byId.get('lid'), base = byId.get('base'), back = byId.get('back');
        if (lid && base && back) {
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: '#008cff', placement: 'inside' as const, fontSizeMm: Math.min(base.width, base.height) * 0.1 };
            const across = (m: PanelBox, span: number, at: number): DimensionSpec => {
                const x1 = m.minX + (m.width - span) / 2, y = m.minY + m.height * at;
                return { ...common, orientation: 'horizontal', x1, x2: x1 + span, y1: y, y2: y, valueMm: span };
            };
            const baseX = side === 'inside' ? 0.25 : 0.75;
            return [
                across(base, length, 0.75),
                { ...common, orientation: 'vertical', x1: base.minX + base.width * baseX, x2: base.minX + base.width * baseX, y1: base.minY, y2: base.minY + width, valueMm: width },
                { ...common, orientation: 'vertical', x1: back.minX + back.width * 0.5, x2: back.minX + back.width * 0.5, y1: back.minY, y2: back.minY + depth, valueMm: depth },
                across(lid, length, 0.25),
            ];
        }
    }
    // Long sleeve drawer (360210): Pacdora marks the manufacture size inside
    // the interior hard board strip - length across its bottom band, depth
    // down band 2 and width down band 3 (live screenshot 2026-12-27).
    if (params?.style === 'long-sleeve-drawer') {
        const band2 = byId.get('drawer-board-face-2'), band3 = byId.get('drawer-board-face-3'), band4 = byId.get('drawer-board-face-4');
        if (band2 && band3 && band4) {
            const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
            const common = { color: PACDORA_DIM_COLOR, placement: 'inside' as const, arrowStyle: 'open' as const, fontSizeMm: Math.min(width, depth) * 0.22 };
            const across = (m: PanelBox, span: number, at: number): DimensionSpec => {
                const x1 = m.minX + (m.width - span) / 2, y = m.minY + m.height * at;
                return { ...common, orientation: 'horizontal', x1, x2: x1 + span, y1: y, y2: y, valueMm: span };
            };
            const down = (m: PanelBox, span: number, at: number): DimensionSpec => {
                const y1 = m.minY + (m.height - span) / 2, x = m.minX + m.width * at;
                return { ...common, orientation: 'vertical', x1: x, x2: x, y1, y2: y1 + span, valueMm: span };
            };
            const xAt = side === 'inside' ? 0.27 : 0.73;
            return [
                across(band4, length, 0.76),
                down(band2, depth, xAt),
                down(band3, width, xAt),
            ];
        }
    }
    // Double ears lid (161013): manufacture size marked inside the base floor and the lid
    // top (the lid floor itself is cut 5 mm larger, so its arrows span the asked-for size
    // centred in the panel), like the flower lid's blue arrows.
    if (params?.style === 'double-ears-lid-base') {
        const lid = byId.get('lid'), base = byId.get('base');
        if (lid && base) {
            const [length, width] = [toMm(params.length, params.unit), toMm(params.width, params.unit)];
            const common = { color: '#008cff', placement: 'inside' as const, fontSizeMm: Math.min(base.width, base.height) * 0.08 };
            const across = (m: PanelBox, span: number, at: number): DimensionSpec => {
                const x1 = m.minX + (m.width - span) / 2, y = m.minY + m.height * at;
                return { ...common, orientation: 'horizontal', x1, x2: x1 + span, y1: y, y2: y, valueMm: span };
            };
            const down = (m: PanelBox, span: number, at: number): DimensionSpec => {
                const y1 = m.minY + (m.height - span) / 2, x = m.minX + m.width * at;
                return { ...common, orientation: 'vertical', x1: x, x2: x, y1, y2: y1 + span, valueMm: span };
            };
            const baseX = side === 'inside' ? 0.25 : 0.75, lidX = side === 'inside' ? 0.75 : 0.25;
            return [across(base, length, 0.75), down(base, width, baseX), across(lid, length, 0.25), down(lid, width, lidX)];
        }
    }
    // Polygonal lid (181220): only the two sizes the form asks for. Height inside
    // the base middle wall, and the apothem (length) inside the base cap from its
    // wall edge to the polygon centre. Blue, inside panels.
    if (params?.style === 'polygonal-lid-181220') {
        const sides = Math.max(3, Math.min(12, Math.round(params.flapSizes?.polygonSides ?? 5)));
        const mid = Math.floor(sides / 2);
        const baseWall = byId.get(`base-wall-${mid}`), baseCap = byId.get('base-cap');
        if (baseWall && baseCap) {
            const length = toMm(params.length, params.unit);
            const common = { color: '#008cff', placement: 'inside' as const, fontSizeMm: Math.min(baseWall.width, baseWall.height) * 0.11 };
            const baseX = baseWall.minX + baseWall.width * (side === 'inside' ? 0.75 : 0.25);
            return [
                { ...common, orientation: 'vertical', x1: baseX, x2: baseX, y1: baseWall.minY, y2: baseWall.maxY, valueMm: baseWall.height },
                { ...common, orientation: 'vertical', x1: (baseWall.minX + baseWall.maxX) / 2, x2: (baseWall.minX + baseWall.maxX) / 2, y1: baseWall.maxY, y2: baseWall.maxY + length, valueMm: length },
            ];
        }
    }
    // FEFCO 0427 (150011) in Inner/Outer size mode: Pacdora reinterprets
    // the entered size (fields keep 315 x 202 x 62 in every mode; Inner
    // derives Manufacture 330 x 204 x 64 at E 1.5, design 600 x 599), so
    // sizes.inner is the entered size and the arrows read it, centred on
    // the same base and side wall the manufacture arrows use (width
    // across, length down). Outer reinterprets only at the exact E 1.5
    // default (arrows read the entered 315 x 202 x 62, design 582 x 571;
    // capture record disputed, gate in mailerFlaps); at every other
    // size/caliper Outer is convert locally (arrows read the derived
    // outer) until its Pacdora design number is captured.
    if (params?.options?.fefco0427 && params.fefco0427SizeMode && params.fefco0427SizeMode !== 'manufacture' && result.sizes) {
        const base = byId.get('base'), wall = byId.get('side-left');
        if (base && wall) {
            const shown = params.fefco0427SizeMode === 'inside' ? result.sizes.inner : result.sizes.outer;
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            const cx = (base.minX + base.maxX) / 2, cy = (base.minY + base.maxY) / 2;
            const wallCy = (wall.minY + wall.maxY) / 2;
            // The inside view mirrors the sheet, so a vertical arrow's
            // fraction mirrors too (0.75 across the base outside sits at
            // 0.25 inside; 0.1 across the side wall at 0.9), as in the
            // 0300/Drawer branches below. The horizontal arrow's height
            // fraction is unchanged by the mirror.
            const lengthX = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            const depthX = wall.minX + wall.width * (side === 'inside' ? 0.9 : 0.1);
            return [
                { ...common, orientation: 'horizontal' as const, x1: cx - shown.width / 2, x2: cx + shown.width / 2, y1: base.minY + base.height * 0.75, y2: base.minY + base.height * 0.75, valueMm: shown.width },
                { ...common, orientation: 'vertical' as const, x1: lengthX, x2: lengthX, y1: cy - shown.length / 2, y2: cy + shown.length / 2, valueMm: shown.length },
                { ...common, orientation: 'vertical' as const, x1: depthX, x2: depthX, y1: wallCy - shown.depth / 2, y2: wallCy + shown.depth / 2, valueMm: shown.depth, roomRight: wall.width * 0.36 },
            ];
        }
    }
    // FEFCO 0300 (160010) in Inner/Outer size mode: the stored size stays
    // Manufacture 302 x 204 x 61, so the tray spans would still read that
    // while the fields read Pacdora's inner (300 x 200 x 60 at E 1.5) or
    // outer (309 x 213.5 x 63). Centre the mode's spans on the tray base
    // (length across, width down) and its back wall (depth down), the
    // panels the manufacture arrows use.
    if (params?.style === 'fefco-0300' && params.measuredPaperPreset && params.fefco0300SizeMode && params.fefco0300SizeMode !== 'manufacture') {
        const base = byId.get('base-base'), wall = byId.get('base-back');
        if (base && wall) {
            const modes = fefco0300SizeModes(params);
            const shown = params.fefco0300SizeMode === 'inside' ? modes.inner : modes.outer;
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(base.width, base.height) * 0.1 };
            const cx = (base.minX + base.maxX) / 2, cy = (base.minY + base.maxY) / 2;
            const wallCy = (wall.minY + wall.maxY) / 2;
            const widthX = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            const depthX = wall.minX + wall.width * (side === 'inside' ? 0.9 : 0.1);
            return [
                { ...common, orientation: 'horizontal' as const, x1: cx - shown.length / 2, x2: cx + shown.length / 2, y1: base.minY + base.height * 0.75, y2: base.minY + base.height * 0.75, valueMm: shown.length },
                { ...common, orientation: 'vertical' as const, x1: widthX, x2: widthX, y1: cy - shown.width / 2, y2: cy + shown.width / 2, valueMm: shown.width },
                { ...common, orientation: 'vertical' as const, x1: depthX, x2: depthX, y1: wallCy - shown.depth / 2, y2: wallCy + shown.depth / 2, valueMm: shown.depth, roomRight: wall.width * 0.36 },
            ];
        }
    }
    // Drawer Gift 128020 size modes: the stored size stays Manufacture
    // 341.6 x 241.6 x 61. Pacdora labels the tray floor with the mode's
    // length (341.6 in Manufacture, 300 inner / 342.5 outer at white
    // 350 g) even though the floor panel itself is 340.6 wide (L - 1);
    // the generic tray span would read that panel width. Centre the
    // mode's spans on the tray floor (length across, width down) and
    // its back wall (depth down); in Manufacture the length arrow's
    // tips stay on the floor creases, as Pacdora draws them.
    if (params?.style === 'drawer' && params.drawer128020) {
        const base = byId.get('drawer-base'), wall = byId.get('drawer-back');
        if (base && wall) {
            const mode = params.drawer128020SizeMode ?? 'manufacture';
            // Reinterpret (live 2026-12-28): labels read the entered
            // size in every mode; geometry carries the mode offset.
            const shown = {
                length: toMm(params.length, params.unit),
                width: toMm(params.width, params.unit),
                depth: toMm(params.depth, params.unit),
            };
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(base.width, base.height) * 0.1 };
            const cx = (base.minX + base.maxX) / 2, cy = (base.minY + base.maxY) / 2;
            const wallCy = (wall.minY + wall.maxY) / 2;
            const widthX = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            const depthX = wall.minX + wall.width * (side === 'inside' ? 0.9 : 0.1);
            const [lengthX1, lengthX2] = mode === 'manufacture'
                ? [base.minX, base.maxX]
                : [cx - shown.length / 2, cx + shown.length / 2];
            return [
                { ...common, orientation: 'horizontal' as const, x1: lengthX1, x2: lengthX2, y1: base.minY + base.height * 0.75, y2: base.minY + base.height * 0.75, valueMm: shown.length },
                { ...common, orientation: 'vertical' as const, x1: widthX, x2: widthX, y1: cy - shown.width / 2, y2: cy + shown.width / 2, valueMm: shown.width },
                { ...common, orientation: 'vertical' as const, x1: depthX, x2: depthX, y1: wallCy - shown.depth / 2, y2: wallCy + shown.depth / 2, valueMm: shown.depth, roomRight: wall.width * 0.36 },
            ];
        }
    }
    // Sweet Box 15001002 has no inner/outer size mode: Pacdora's Info
    // shows Manufacture only, so its arrows always read the manufacture
    // size below (a stale sweetBoxSizeMode in a saved design is ignored).
    // Square Cosmetics Jar 10001038, as Pacdora marks it: the length across the
    // back (second panel from the left) near its top, the width down the top lid
    // above it, and the depth down the front. The generic pick below degenerates
    // when length = width: both horizontal arrows land on the two lids. In
    // Pacdora mode switch leaves the entered 50 x 50 x 45 in the fields
    // (live read 2026-12-28), so the arrows read the entered size in
    // every mode, centred on the same panels; converting them to the
    // selector values (49/50.5) contradicted the proven fields. The
    // geometry reinterpret offset and Pacdora's own Inner/Outer arrow
    // endpoints are capture-gated, not guessed here. Centring keeps the
    // Manufacture arrows exactly on the panel edges, as before.
    if (params?.options?.cosmeticsJar) {
        const back = byId.get('back'), lid = byId.get('top-lid'), front = byId.get('front');
        if (back && lid && front) {
            const shown = {
                length: toMm(params.length, params.unit),
                width: toMm(params.width, params.unit),
                depth: toMm(params.depth, params.unit),
            };
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            const lidX = lid.minX + lid.width * (side === 'inside' ? 0.25 : 0.75);
            const frontX = front.minX + front.width * (side === 'inside' ? 0.75 : 0.25);
            const backY = back.minY + back.height * 0.25;
            const backCx = (back.minX + back.maxX) / 2;
            const lidCy = (lid.minY + lid.maxY) / 2;
            const frontCy = (front.minY + front.maxY) / 2;
            return [
                { ...common, x1: backCx - shown.length / 2, x2: backCx + shown.length / 2, y1: backY, y2: backY, valueMm: shown.length, orientation: 'horizontal' },
                { ...common, x1: lidX, x2: lidX, y1: lidCy - shown.width / 2, y2: lidCy + shown.width / 2, valueMm: shown.width, orientation: 'vertical' },
                { ...common, x1: frontX, x2: frontX, y1: frontCy - shown.depth / 2, y2: frontCy + shown.depth / 2, valueMm: shown.depth, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'four-corner-tray' && params.measuredPaperPreset && params.unit === 'mm'
        && params.length === 305 && params.width === 202 && params.depth === 61 && result.dxfBleed) {
        const base = byId.get('base');
        if (base) {
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            const edge = side === 'inside' ? base.maxX : base.minX;
            const x = base.minX + base.width * (side === 'inside' ? .25 : .75);
            const y = base.minY + base.height * .75, z = base.minY + base.height * .25;
            return [
                { ...common, orientation: 'horizontal', x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width },
                { ...common, orientation: 'vertical', x1: x, x2: x, y1: base.minY, y2: base.maxY, valueMm: base.height },
                { ...common, orientation: 'horizontal', x1: edge + (side === 'inside' ? params.depth : -params.depth),
                    x2: edge, y1: z, y2: z, valueMm: params.depth },
            ];
        }
    }
    // 16001002 measures the tray. The lid has material clearance and its own overall arrows.
    if (params?.style === 'lid-base' && params.options?.perfumeLid) {
        const base = byId.get('base-floor'), wall = byId.get('base-top');
        if (base && wall) {
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            const y = base.minY + base.height * .75;
            const widthX = base.minX + base.width * (side === 'inside' ? .75 : .25);
            const depthX = base.minX + base.width * (side === 'inside' ? .25 : .75);
            return [
                { ...common, orientation: 'horizontal', x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width },
                { ...common, orientation: 'vertical', x1: widthX, x2: widthX, y1: base.minY, y2: base.maxY, valueMm: base.height },
                { ...common, orientation: 'vertical', x1: depthX, x2: depthX, y1: wall.minY, y2: base.minY, valueMm: base.minY - wall.minY },
            ];
        }
    }
    // 100242 has a split front and a shortened outer wall. The back spans the full height.
    if (params?.style === 'reverse-tuck' && params.measuredPaperPreset && params.options?.doubleTray && params.options.window) {
        const back = byId.get('back'), wall = byId.get('side-1'), front = byId.get('front');
        if (back && wall && front && byId.has('front-bottom') && Math.abs(back.height - toMm(params.depth, params.unit)) < .001) {
            const x = back.minX + back.width * (side === 'inside' ? .75 : .25);
            const y = (back.minY + front.maxY) / 2;
            const across = (panel: PanelBox): DimensionSpec => ({
                x1: panel.minX, x2: panel.maxX, y1: y, y2: y, valueMm: panel.width,
                orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside',
            });
            return [across(front), across(wall), {
                x1: x, x2: x, y1: back.minY, y2: back.maxY, valueMm: back.height,
                orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside',
            }];
        }
    }
    const knife = result.sizes?.knife;
    if (params?.style === 'mailer' && params.mailer150010Manufacture && knife
        && (params.mailer150010Manufacture === 'custom' || result.dxfBleed)
        && Math.abs(knife.length - toMm(params.length, params.unit)) < .001
        && Math.abs(knife.width - toMm(params.width, params.unit)) < .001
        && Math.abs(knife.depth - toMm(params.depth, params.unit)) < .001) {
        const base = byId.get('base');
        if (base) {
            const middle = base.minX + base.width / 2;
            const widthX = base.minX + base.width * (side === 'inside' ? 0.25 : 0.75);
            const y = base.maxY - base.height * 0.1;
            const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const };
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: knife.length, orientation: 'horizontal' },
                { ...common, x1: widthX, x2: widthX, y1: base.minY, y2: base.maxY, valueMm: knife.width, orientation: 'vertical' },
                { ...common, x1: middle, x2: middle, y1: base.minY - knife.depth, y2: base.minY, valueMm: knife.depth,
                    orientation: 'vertical', roomRight: base.width * 0.36 },
            ];
        }
    }
    if (params?.style === 'sleeve-mailer' || params?.style === 'sleeve-tuck-front') {
        // Pacdora 150120 marks the tray's floor: the length a tenth down it, the width a quarter across it, and the height
        // three quarters across the wall that carries the lid. Nothing on the sleeve.
        const mailer = params.style === 'sleeve-mailer';
        const base = byId.get(mailer ? 'sleeve-h' : 'base'), wall = byId.get(mailer ? 'sleeve-fb' : 'back');
        if (base && wall) {
            const common = { placement: 'inside' as const, color: BASIC_DIM_COLOR, fontSizeMm: Math.min(base.width, base.height, wall.height * 2) * 0.1 };
            const from = (at: number) => base.minX + base.width * (side === 'inside' ? 1 - at : at);
            const y = base.minY + base.height * 0.1;
            return [
                { ...common, x1: base.minX, x2: base.maxX, y1: y, y2: y, valueMm: base.width, orientation: 'horizontal' },
                { ...common, x1: from(0.25), x2: from(0.25), y1: base.minY, y2: base.maxY, valueMm: base.height, orientation: 'vertical' },
                { ...common, x1: from(0.75), x2: from(0.75), y1: wall.minY, y2: wall.maxY, valueMm: wall.height, orientation: 'vertical' },
            ];
        }
    }
    if (params?.style === 'tray-handles') {
        const base = byId.get('base'), wall = byId.get('right');
        if (base && wall) {
            const fontSizeMm = Math.min(base.width, base.height) * .1;
            return [
                { x1: base.minX, y1: base.maxY - base.height * .22, x2: base.maxX, y2: base.maxY - base.height * .22, valueMm: toMm(params.length, params.unit), orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: base.minX + base.width * .65, y1: base.minY, x2: base.minX + base.width * .65, y2: base.maxY, valueMm: toMm(params.width, params.unit), orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: wall.minX, y1: wall.minY + wall.height * .75, x2: wall.maxX, y2: wall.minY + wall.height * .75, valueMm: toMm(params.depth, params.unit), orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
            ];
        }
    }
    if (params?.style === 'fefco-0409') {
        const base = byId.get('base'), wall = byId.get('right');
        if (base && wall) {
            const fontSizeMm = Math.min(base.width, base.height) * .08;
            const x = side === 'inside' ? base.maxX - base.width * .25 : base.minX + base.width * .25;
            return [
                { x1: base.minX, y1: base.minY + base.height * .25, x2: base.maxX, y2: base.minY + base.height * .25, valueMm: toMm(params.width, params.unit), orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: x, y1: base.minY, x2: x, y2: base.maxY, valueMm: toMm(params.length, params.unit), orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: wall.minX, y1: wall.minY + wall.height * .75, x2: wall.maxX, y2: wall.minY + wall.height * .75, valueMm: toMm(params.depth, params.unit), orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
            ];
        }
    }
    if (params?.style === 'flip-cover-151070' || params?.style === 'flip-top-handle' || params?.style === 'buckle-lock-mailer') {
        const base = byId.get('base'), back = byId.get('back');
        if (base && back) {
            const fontSizeMm = Math.min(base.width, base.height) * 0.1;
            const downX = side === 'inside' ? base.maxX - base.width * 0.1 : base.minX + base.width * 0.1;
            const heightX = side === 'inside' ? back.maxX - back.width * 0.35 : back.minX + back.width * 0.35;
            // 156200's back wall is D + 2t tall; measure the box height itself.
            const heightTop = params.style === 'flip-top-handle' ? back.maxY - toMm(params.depth, params.unit)
                : params.style === 'buckle-lock-mailer' ? back.maxY - toMm(params.depth, params.unit) : back.minY;
            return [
                { x1: base.minX, y1: base.minY + base.height * 0.25, x2: base.maxX, y2: base.minY + base.height * 0.25, valueMm: toMm(params.length, params.unit), orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: downX, y1: base.minY, x2: downX, y2: base.maxY, valueMm: toMm(params.width, params.unit), orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: heightX, y1: heightTop, x2: heightX, y2: back.maxY, valueMm: toMm(params.depth, params.unit), orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
            ];
        }
    }
    if (params?.style === 'hexagon-tuck-variation') {
        const firstPanel = byId.get('wall-3');
        const centrePanel = byId.get('wall-0');
        if (firstPanel && centrePanel) {
            const fontSizeMm = Math.min(firstPanel.height, centrePanel.height) * 0.12;
            const length = toMm(params.length, params.unit);
            const width = toMm(params.width, params.unit);
            const lengthY = firstPanel.minY + firstPanel.height * 0.76;
            const widthX = centrePanel.minX + centrePanel.width / 2;
            return [
                { x1: firstPanel.minX, y1: lengthY, x2: firstPanel.maxX, y2: lengthY, valueMm: length, orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: widthX, y1: centrePanel.minY, x2: widthX, y2: centrePanel.maxY, valueMm: width, orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
            ];
        }
    }
    if ((params?.style === 'straight-tuck' && params.options?.giftTuckEnd) || params?.style === 'barbie-gift' || params?.style === 'house-gift') {
        const back = byId.get('back');
        const shortSide = byId.get('side-1');
        const front = byId.get('front');
        if (back && shortSide && front) {
            const yLength = back.minY + back.height * 0.75;
            const yWidth = back.minY + back.height * 0.25;
            const heightX = front.minX + front.width * (side === 'inside' ? 0.25 : 0.75);
            const fontSizeMm = Math.min(back.height * 0.1, shortSide.width * 0.2);
            // Start at the front wall's top crease and measure only the requested body height;
            // its cut polygon can include extra tuck/fold allowance beyond that span.
            const bodyTop = front.minY;
            const bodyBottom = bodyTop + toMm(params.depth, params.unit);
            return [
                { x1: back.minX, y1: yLength, x2: back.maxX, y2: yLength, valueMm: back.width, orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: shortSide.minX, y1: yWidth, x2: shortSide.maxX, y2: yWidth, valueMm: shortSide.width, orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
                { x1: heightX, y1: bodyTop, x2: heightX, y2: bodyBottom, valueMm: toMm(params.depth, params.unit), orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside', fontSizeMm },
            ];
        }
    }
    // 112310 keeps the entered arrow values in Inner and Outer modes;
    // the gable spans below therefore also serve those modes.
    // Gable dimensions use the long back wall and its adjacent short side.
    if (params?.options?.arcOverlap || byId.has('top-gable-1')) {
        const back = byId.get('back');
        const shortSide = byId.get('side-1');
        if (back && shortSide) {
            // 112290: label positions as Pacdora (back L, side-1 W, back H)
            // but dimension style is our web UI, not Pacdora blue.
            const gable112290 = params?.style === 'gable' && !!params.options?.window
                && (params.options.bottom ?? 'snap-lock') === 'snap-lock';
            const blue = gable112290 ? BASIC_DIM_COLOR : '#008cff';
            const x = back.minX + back.width * (side === 'inside' ? 0.75 : 0.25);
            const yLength = back.minY + back.height * 0.75;
            const yWidth = shortSide.minY + shortSide.height * 0.25;
            const fontSizeMm = Math.min(back.height * 0.14, shortSide.width * 0.17);
            return [
                { x1: back.minX, y1: yLength, x2: back.maxX, y2: yLength, valueMm: back.width, orientation: 'horizontal', color: blue, placement: 'inside', fontSizeMm },
                { x1: shortSide.minX, y1: yWidth, x2: shortSide.maxX, y2: yWidth, valueMm: shortSide.width, orientation: 'horizontal', color: blue, placement: 'inside', fontSizeMm, labelBelowLine: true },
                { x1: x, y1: back.minY, x2: x, y2: back.maxY, valueMm: back.height, orientation: 'vertical', color: blue, placement: 'inside', fontSizeMm },
            ];
        }
    }
    // Seal end carton: the height on the front wall, as the others stop a board or two short of it. The
    // macaron box's is the front's too, marked beside it: its window takes up the front.
    const macaron = params?.style === 'macaron';
    // Full Overlap (0203) also measures the front. Its rear folds are inset by one step at each end.
    const fullOverlap = params?.style === 'full-overlap';
    if (macaron || fullOverlap || byId.has('top-gusset-side-1-a')) {
        const [back, shortSide, front, last] = [byId.get('back'), byId.get('side-1'), byId.get('front'), byId.get('side-2')];
        if (back && shortSide && front && last) {
            // Pacdora 200030 positions the arrows 27 mm into the front and 17 mm above centre
            // on the 434 × 214 × 282 mm carton. Scale those offsets with the wall on resize.
            const label = fullOverlap ? { fontSizeMm: Math.min(front.height * 0.085, shortSide.width * 0.12, back.width * 0.12) } : {};
            const across = (wall: PanelBox): DimensionSpec => {
                const y = wall.minY + wall.height / 2 - (fullOverlap ? front.height * 17 / 282 : 0);
                return { ...label, x1: wall.minX, y1: y, x2: wall.maxX, y2: y, valueMm: wall.width, orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside' };
            };
            const inset = fullOverlap ? front.width * 27 / 434 : front.width / 2;
            const x = macaron ? last.minX + last.width / 2 : side === 'inside' ? front.maxX - inset : front.minX + inset;
            return [
                across(back),
                fullOverlap ? { ...across(shortSide), labelBelowLine: true } : across(shortSide),
                { ...label, x1: x, y1: front.minY, x2: x, y2: front.maxY, valueMm: front.height, orientation: 'vertical', color: BASIC_DIM_COLOR, placement: 'inside' },
            ];
        }
    }
    // Carry handle tray: the length and width on the base, the height on the side wall.
    const carryBase = byId.get('base');
    const carryLeft = byId.get(side === 'inside' ? 'right' : 'left');
    if (carryBase && carryLeft && byId.has('handle-back') && byId.has('left-flap')) {
        const color = '#008cff';
        const fontSizeMm = carryBase.width * 0.075;
        const lengthY = carryBase.minY + carryBase.height * 0.75;
        const widthX = carryBase.minX + carryBase.width * 0.76;
        const depthY = carryLeft.minY + carryLeft.height * 0.25;
        return [
            { x1: carryBase.minX, y1: lengthY, x2: carryBase.maxX, y2: lengthY,
                valueMm: carryBase.width, orientation: 'horizontal', color, placement: 'inside', fontSizeMm, crossingX: widthX },
            { x1: widthX, y1: carryBase.minY, x2: widthX, y2: carryBase.maxY,
                valueMm: carryBase.height, orientation: 'vertical', color, placement: 'inside', fontSizeMm },
            { x1: carryLeft.minX, y1: depthY, x2: carryLeft.maxX, y2: depthY,
                valueMm: carryLeft.width, orientation: 'horizontal', color, placement: 'inside', fontSizeMm, labelBelow: true },
        ];
    }

    // Display tray: show Width (horizontal on base), Length (vertical on base), and Height (vertical on back).
    const [dispBase, dispBack] = betweenCreases(result.panels, byId.get('base'), byId.get('back'));
    if (dispBase && dispBack && byId.has('inner-back') && byId.has('corner-front-left')) {
        return [
            {
                x1: dispBase.minX,
                y1: dispBase.minY + dispBase.height * 0.28,
                x2: dispBase.maxX,
                y2: dispBase.minY + dispBase.height * 0.28,
                valueMm: dispBase.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: dispBase.minX + dispBase.width * 0.72,
                y1: dispBase.minY,
                x2: dispBase.minX + dispBase.width * 0.72,
                y2: dispBase.maxY,
                valueMm: dispBase.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: dispBack.minX + dispBack.width * 0.5,
                y1: dispBack.minY,
                x2: dispBack.minX + dispBack.width * 0.5,
                y2: dispBack.maxY,
                valueMm: dispBack.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // Burger box: the length and width on the lid, as Pacdora does, and the height over both halves
    // of the back. Its sloping walls run past the creases, so none of them reads as the size asked for.
    const burgerLid = byId.get('lid');
    const burgerBack = byId.get('back');
    const burgerUpper = byId.get('back-upper');
    if (burgerLid && burgerBack && burgerUpper && byId.has('lid-left')) {
        const down = (x: number, y1: number, y2: number): DimensionSpec => ({
            x1: x,
            y1,
            x2: x,
            y2,
            valueMm: y2 - y1,
            orientation: 'vertical',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        return [
            {
                x1: burgerLid.minX,
                y1: burgerLid.minY + burgerLid.height * 0.88,
                x2: burgerLid.maxX,
                y2: burgerLid.minY + burgerLid.height * 0.88,
                valueMm: burgerLid.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            down(burgerLid.minX + burgerLid.width * 0.8, burgerLid.minY, burgerLid.maxY),
            down(burgerLid.minX + burgerLid.width * 0.72, burgerUpper.minY, burgerBack.maxY),
        ];
    }

    // Pizza box: the sizes run from crease to crease, which its panels' own outlines do not (its base
    // reaches a little past the side creases, its lid is shorter than the base).
    const crease = (id: string) => result.panels.find((p) => p.id === id)?.hinge?.a;
    const [pizzaFront, pizzaRim, pizzaBack, pizzaLeft, pizzaRight] = ['lid-band', 'lid-rim', 'back', 'lid-left', 'lid-right'].map(crease);
    if (pizzaFront && pizzaRim && pizzaBack && pizzaLeft && pizzaRight) {
        const width = pizzaRight.x - pizzaLeft.x;
        const down = (x: number, y1: number, y2: number): DimensionSpec => ({
            x1: x,
            y1,
            x2: x,
            y2,
            valueMm: y2 - y1,
            orientation: 'vertical',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        const y = pizzaFront.y + (pizzaBack.y - pizzaFront.y) * 0.85;
        return [
            { x1: pizzaLeft.x, y1: y, x2: pizzaRight.x, y2: y, valueMm: width, orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside' },
            down(pizzaLeft.x + width * 0.8, pizzaFront.y, pizzaBack.y),
            down(pizzaLeft.x + width * 0.2, pizzaRim.y, pizzaFront.y),
        ];
    }

    // Bakery box (hinged lid tray): show Length (horizontal on base), Width (vertical on right wall, left-aligned), and Height (vertical on back wall, right-aligned).
    const bakeryBase = byId.get('base');
    const bakeryRight = byId.get('right');
    const bakeryBack = byId.get('back');
    const bakeryWallFits = bakeryBase && bakeryRight && Math.abs(bakeryRight.height - bakeryBase.height) < 0.1;
    if (bakeryWallFits && bakeryBack && byId.has('front') && byId.has('lid')) {
        return [
            {
                x1: bakeryBase.minX,
                y1: bakeryBase.minY + bakeryBase.height * 0.90,
                x2: bakeryBase.maxX,
                y2: bakeryBase.minY + bakeryBase.height * 0.90,
                valueMm: bakeryBase.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: bakeryRight.minX + bakeryRight.width * 0.1,
                y1: bakeryRight.minY,
                x2: bakeryRight.minX + bakeryRight.width * 0.1,
                y2: bakeryRight.maxY,
                valueMm: bakeryRight.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: bakeryBack.minX + bakeryBack.width * 0.9,
                y1: bakeryBack.minY,
                x2: bakeryBack.minX + bakeryBack.width * 0.9,
                y2: bakeryBack.maxY,
                valueMm: bakeryBack.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const envelopeFace = byId.get('face');
    if (envelopeFace && byId.has('seal') && byId.has('side-left') && byId.has('side-right')) {
        return [
            {
                x1: envelopeFace.minX,
                y1: envelopeFace.minY + envelopeFace.height * 0.85,
                x2: envelopeFace.maxX,
                y2: envelopeFace.minY + envelopeFace.height * 0.85,
                valueMm: envelopeFace.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: envelopeFace.minX + envelopeFace.width * 0.75,
                y1: envelopeFace.minY,
                x2: envelopeFace.minX + envelopeFace.width * 0.75,
                y2: envelopeFace.maxY,
                valueMm: envelopeFace.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    const sleeveBottom = byId.get('bottom');
    const sleeveSideRight = byId.get('side-right');
    const sleeveTop = byId.get('top');
    if (sleeveBottom && sleeveSideRight && sleeveTop && (byId.has('side-left') || byId.has('glue'))) {
        return [
            {
                x1: sleeveBottom.minX,
                y1: sleeveBottom.minY + sleeveBottom.height * 0.5,
                x2: sleeveBottom.maxX,
                y2: sleeveBottom.minY + sleeveBottom.height * 0.5,
                valueMm: sleeveBottom.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: sleeveSideRight.minX,
                y1: sleeveSideRight.minY + sleeveSideRight.height * 0.5,
                x2: sleeveSideRight.maxX,
                y2: sleeveSideRight.minY + sleeveSideRight.height * 0.5,
                valueMm: sleeveSideRight.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                x1: sleeveTop.minX + sleeveTop.width * 0.5,
                y1: sleeveTop.minY,
                x2: sleeveTop.minX + sleeveTop.width * 0.5,
                y2: sleeveTop.maxY,
                valueMm: sleeveTop.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // Hexagon / octagon box (lib/dieline/styles/polygon.ts): sized by its side and height alone, so
    // show the side across the back wall and the height down a side wall. The lids are the largest
    // panels; the generic pick below would label their across-the-flats size twice.
    const polyBack = byId.get('wall-0');
    const polySide = byId.get('wall-2');
    if (polyBack && polySide && byId.has('top-lid') && byId.has('top-tuck')) {
        return [
            {
                x1: polyBack.minX,
                y1: polyBack.minY + polyBack.height * 0.5,
                x2: polyBack.maxX,
                y2: polyBack.minY + polyBack.height * 0.5,
                valueMm: polyBack.width,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
            {
                // The back wall is the one of full height (the others stop 0.5 mm short at each end).
                x1: polySide.minX + polySide.width * 0.5,
                y1: polyBack.minY,
                x2: polySide.minX + polySide.width * 0.5,
                y2: polyBack.maxY,
                valueMm: polyBack.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // Hexagon box with lid (lib/dieline/styles/hex-lid-base.ts): the side and the height on the base, as Pacdora marks them.
    const [hexBase, hexWall] = [byId.get('base'), byId.get('wall-0')];
    if (params?.style === 'hex-lid-base' && hexBase && hexWall) {
        const font = { fontSizeMm: Math.min(hexBase.width, hexBase.height) * 0.1 };
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, ...font };
        const y = hexWall.maxY + hexBase.height * 0.3;
        const x = hexWall.minX + hexWall.width * 0.5;
        return [
            { x1: hexWall.minX, y1: y, x2: hexWall.maxX, y2: y, valueMm: hexWall.width, orientation: 'horizontal', ...common },
            { x1: x, y1: hexWall.minY, x2: x, y2: hexWall.maxY, valueMm: hexWall.height, orientation: 'vertical', roomRight: hexWall.width * 0.7, ...common },
        ];
    }

    // Cake paper bag (lib/dieline/styles/cake-bag.ts): its floor, and the height across the left side.
    const [cakeFloor, cakeSide] = [byId.get('base'), byId.get('side-left')];
    if (params?.style === 'cake-bag' && cakeFloor && cakeSide) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(cakeFloor.width, cakeFloor.height) * 0.09 };
        const [y, x, low] = [cakeFloor.minY + cakeFloor.height * 0.75, cakeFloor.minX + cakeFloor.width * 0.75, cakeFloor.minY + cakeFloor.height * 0.36];
        return [
            { x1: cakeFloor.minX, y1: y, x2: cakeFloor.maxX, y2: y, valueMm: cakeFloor.width, orientation: 'horizontal', ...common },
            { x1: x, y1: cakeFloor.minY, x2: x, y2: cakeFloor.maxY, valueMm: cakeFloor.height, orientation: 'vertical', ...common },
            { x1: cakeSide.minX, y1: low, x2: cakeSide.maxX, y2: low, valueMm: cakeSide.width, orientation: 'horizontal', ...common },
        ];
    }

    // Tuck top display box (lib/dieline/styles/tuck-top-display.ts): its base, and the height across the left side.
    const [ttdBase, ttdSide] = [byId.get('base'), byId.get('side-left')];
    if (params?.style === 'tuck-top-display' && ttdBase && ttdSide) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(ttdBase.width, ttdBase.height) * 0.09 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const [left, middle, height] = [ttdBase.minX, (ttdBase.minY + ttdBase.maxY) / 2, ttdBase.height * 0.3];
        const x = left + length * 0.72;
        return [
            { x1: left, y1: middle + height, x2: left + length, y2: middle + height, valueMm: length, orientation: 'horizontal', ...common },
            { x1: x, y1: middle - width / 2, x2: x, y2: middle + width / 2, valueMm: width, orientation: 'vertical', ...common },
            { x1: left - depth, y1: middle - height, x2: left, y2: middle - height, valueMm: depth, orientation: 'horizontal', ...common },
        ];
    }

    // Cube folding box (lib/dieline/styles/cube.ts): width and length across the left side and the back, height down the front, as on Pacdora.
    const [cubeSide, cubeBack, cubeFront] = [byId.get('side-left'), byId.get('back'), byId.get('front')];
    if (params?.style === 'cube' && cubeSide && cubeBack && cubeFront) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(cubeSide.width, cubeBack.width, cubeBack.height) * 0.09 };
        const height = toMm(params.depth, params.unit);
        const y = cubeSide.minY + cubeSide.height * 0.72;
        const x = cubeFront.minX + cubeFront.width * 0.72;
        // The front's foot is at the height's end; a little of its top is the strip under the slot.
        return [
            { x1: cubeSide.minX, y1: y, x2: cubeSide.maxX, y2: y, valueMm: cubeSide.width, orientation: 'horizontal', ...common },
            { x1: cubeBack.minX, y1: y, x2: cubeBack.maxX, y2: y, valueMm: cubeBack.width, orientation: 'horizontal', ...common },
            { x1: x, y1: cubeFront.maxY - height, x2: x, y2: cubeFront.maxY, valueMm: height, orientation: 'vertical', ...common },
        ];
    }

    // Hanging display box (lib/dieline/styles/hanging-display.ts), as on Pacdora: its length down the front a quarter
    // in, its height across the front low down, and its width down the bottom wall three quarters in.
    const [hdFront, hdBottom] = [byId.get('front'), byId.get('bottom')];
    if (params?.style === 'hanging-display' && hdFront && hdBottom) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(hdFront.width, hdFront.height) * 0.09 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const at = (r: number) => hdFront.minX + hdFront.width * (side === 'inside' ? 1 - r : r);
        const [top, y] = [hdFront.minY, hdFront.minY + hdFront.height * 0.74];
        return [
            { x1: at(0.25), y1: top, x2: at(0.25), y2: top + length, valueMm: length, orientation: 'vertical', ...common },
            { x1: hdFront.minX, y1: y, x2: hdFront.minX + depth, y2: y, valueMm: depth, orientation: 'horizontal', ...common },
            { x1: at(0.75), y1: top + length, x2: at(0.75), y2: top + length + width, valueMm: width, orientation: 'vertical', ...common },
        ];
    }

    // Square hanging toy box with window (lib/dieline/styles/hook-window.ts), as on Pacdora: its length across the back
    // low down, its width across the left side high up, and its height down the front by its left edge.
    const [hwBack, hwSide, hwFront] = [byId.get('back'), byId.get('side-left'), byId.get('front')];
    if (params?.style === 'hook-window' && hwBack && hwSide && hwFront) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: Math.min(hwSide.width, hwSide.height) * 0.09 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const wall = hwSide.height;
        const x = hwFront.minX + hwFront.width * (side === 'inside' ? 0.9 : 0.1);
        return [
            { x1: hwBack.minX, y1: hwBack.maxY - wall * 0.4, x2: hwBack.minX + length, y2: hwBack.maxY - wall * 0.4, valueMm: length, orientation: 'horizontal', ...common },
            { x1: hwSide.minX, y1: hwSide.maxY - wall * 0.65, x2: hwSide.minX + width, y2: hwSide.maxY - wall * 0.65, valueMm: width, orientation: 'horizontal', ...common },
            { x1: x, y1: hwFront.minY, x2: x, y2: hwFront.minY + depth, valueMm: depth, orientation: 'vertical', ...common },
        ];
    }

    // Hanging fish-shaped box (lib/dieline/styles/fish-hang.ts), as on Pacdora: its width down the fish face's top flap,
    // its length across the plain face and its height down it, both a little left of the middle.
    const [fhBack, fhFlap] = [byId.get('back'), byId.get('top-flap')];
    if (params?.style === 'fish-hang' && fhBack && fhFlap) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: fhBack.width * 0.07 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const at = (box: { minX: number; width: number }, r: number) => box.minX + box.width * (side === 'inside' ? 1 - r : r);
        const [flapX, backX, y] = [at(fhFlap, 0.75), at(fhBack, 0.4), fhBack.minY + fhBack.height * 0.4];
        return [
            { x1: flapX, y1: fhFlap.minY, x2: flapX, y2: fhFlap.minY + width, valueMm: width, orientation: 'vertical', ...common },
            { x1: fhBack.minX, y1: y, x2: fhBack.minX + length, y2: y, valueMm: length, orientation: 'horizontal', ...common },
            { x1: backX, y1: fhBack.minY, x2: backX, y2: fhBack.minY + depth, valueMm: depth, orientation: 'vertical', ...common },
        ];
    }

    // One-piece insert / divider (lib/dieline/styles/insert-divider.ts), as on Pacdora: its height down the top
    // left wall, its length across the floor under it and its width across the bottom end, below the hole.
    const [idWall, idFloor, idEnd] = [byId.get('upper-wall'), byId.get('floor'), byId.get('lower-end')];
    if (params?.style === 'insert-divider' && idWall && idFloor && idEnd) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: idFloor.width * 0.09 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const x = idWall.minX + idWall.width * (side === 'inside' ? 0.65 : 0.35);
        const [floorY, endY] = [idFloor.minY + idFloor.height * 0.35, idEnd.minY + idEnd.height * 0.3];
        return [
            { x1: x, y1: idWall.minY, x2: x, y2: idWall.minY + depth, valueMm: depth, orientation: 'vertical', ...common },
            { x1: idFloor.minX, y1: floorY, x2: idFloor.minX + length, y2: floorY, valueMm: length, orientation: 'horizontal', ...common },
            { x1: idEnd.minX, y1: endY, x2: idEnd.minX + width, y2: endY, valueMm: width, orientation: 'horizontal', ...common },
        ];
    }

    // Inserts/Dividers Folds (lib/dieline/styles/divider-folds.ts): length across the left
    // base, width down it, and depth across the central divider wall.
    const [dfBase, dfWall] = [byId.get('base-left'), byId.get('wall-left')];
    if (params?.style === 'divider-folds' && dfBase && dfWall) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: dfBase.width * 0.07 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const x = dfBase.minX + dfBase.width * (side === 'inside' ? 0.72 : 0.28);
        return [
            { x1: dfBase.minX, y1: dfBase.minY + dfBase.height * 0.35, x2: dfBase.minX + length, y2: dfBase.minY + dfBase.height * 0.35, valueMm: length, orientation: 'horizontal', ...common },
            { x1: x, y1: dfBase.minY, x2: x, y2: dfBase.minY + width, valueMm: width, orientation: 'vertical', ...common },
            { x1: dfWall.minX, y1: dfWall.minY + dfWall.height * 0.65, x2: dfWall.minX + depth, y2: dfWall.minY + dfWall.height * 0.65, valueMm: depth, orientation: 'horizontal', ...common },
        ];
    }

    // Inserts/Dividers Monolithic (310330): length and width on the base, height on the front wall, as on Pacdora.
    const [dmBase, dmWall] = [byId.get('base'), byId.get('front-wall')];
    if (params?.style === 'divider-monolithic' && dmBase && dmWall) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: dmBase.width * 0.07 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const x = dmBase.minX + dmBase.width * (side === 'inside' ? 1 / 3 : 2 / 3);
        const [lengthY, depthY] = [dmBase.minY + dmBase.height * (2 / 3), dmBase.minY + dmBase.height * 0.75];
        return [
            { x1: dmBase.minX, y1: lengthY, x2: dmBase.minX + length, y2: lengthY, valueMm: length, orientation: 'horizontal', ...common },
            { x1: x, y1: dmBase.minY, x2: x, y2: dmBase.minY + width, valueMm: width, orientation: 'vertical', ...common },
            { x1: dmWall.minX, y1: depthY, x2: dmWall.minX + depth, y2: depthY, valueMm: depth, orientation: 'horizontal', ...common },
        ];
    }

    // Full-covered insert / divider (lib/dieline/styles/insert-covered.ts), as on Pacdora: its width down the base a
    // third of the way along, its length across the base below the middle and its height down the lower wall.
    const [icBase, icWall] = [byId.get('base'), byId.get('wall-2')];
    if (params?.style === 'insert-covered' && icBase && icWall) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: icBase.width * 0.05 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const at = (box: { minX: number; width: number }, r: number) => box.minX + box.width * (side === 'inside' ? 1 - r : r);
        const [widthX, heightX, lengthY] = [at(icBase, 0.32), at(icWall, 0.66), icBase.minY + icBase.height * 0.65];
        return [
            { x1: widthX, y1: icBase.minY, x2: widthX, y2: icBase.minY + width, valueMm: width, orientation: 'vertical', ...common },
            { x1: icBase.minX, y1: lengthY, x2: icBase.minX + length, y2: lengthY, valueMm: length, orientation: 'horizontal', ...common },
            { x1: heightX, y1: icWall.minY, x2: heightX, y2: icWall.minY + depth, valueMm: depth, orientation: 'vertical', ...common, roomRight: icWall.maxX - heightX },
        ];
    }

    // Tuck end folding insert (lib/dieline/styles/insert-tuck.ts), as on Pacdora: its length across the lid near its
    // top, its width down the lid on the right and its height down the back wall on the left.
    const [itLid, itBack] = [byId.get('lid'), byId.get('back')];
    if (params?.style === 'insert-tuck' && itLid && itBack) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: itLid.width * 0.05 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const at = (box: { minX: number; width: number }, r: number) => box.minX + box.width * (side === 'inside' ? 1 - r : r);
        const [widthX, heightX, lengthY] = [at(itLid, 0.73), at(itBack, 0.25), itLid.minY + itLid.height * 0.2];
        return [
            { x1: itLid.minX, y1: lengthY, x2: itLid.minX + length, y2: lengthY, valueMm: length, orientation: 'horizontal', ...common },
            { x1: widthX, y1: itLid.minY, x2: widthX, y2: itLid.minY + width, valueMm: width, orientation: 'vertical', ...common },
            { x1: heightX, y1: itBack.minY, x2: heightX, y2: itBack.minY + depth, valueMm: depth, orientation: 'vertical', ...common, roomRight: itBack.maxX - heightX },
        ];
    }

    // Inserts / dividers supports (lib/dieline/styles/insert-support.ts), as on Pacdora: its length across the top
    // a third of the way down, its width down the top on the right and its height down the back wall on the left.
    const [isTop, isBack] = [byId.get('top'), byId.get('back')];
    if (params?.style === 'insert-support' && isTop && isBack) {
        const common = { color: BASIC_DIM_COLOR, placement: 'inside' as const, fontSizeMm: isTop.width * 0.05 };
        const [length, width, depth] = [params.length, params.width, params.depth].map((v) => toMm(v, params.unit));
        const at = (r: number) => isTop.minX + isTop.width * (side === 'inside' ? 1 - r : r);
        const [widthX, heightX, lengthY] = [at(0.77), at(0.25), isTop.minY + isTop.height * 0.34];
        return [
            { x1: isTop.minX, y1: lengthY, x2: isTop.minX + length, y2: lengthY, valueMm: length, orientation: 'horizontal', ...common },
            { x1: widthX, y1: isTop.minY, x2: widthX, y2: isTop.minY + width, valueMm: width, orientation: 'vertical', ...common },
            { x1: heightX, y1: isBack.maxY - depth, x2: heightX, y2: isBack.maxY, valueMm: depth, orientation: 'vertical', ...common },
        ];
    }

    // Popcorn box (lib/dieline/styles/popcorn.ts): sized by its foot, and the walls widen to the top,
    // so show the foot's length and width along the bottom creases and the height down the front.
    const popFront = byId.get('front');
    const popSide = byId.get('side-right');
    if (popFront && popSide?.panel.parentId === 'front' && byId.has('bottom-back') && result.panels.some((p) => p.id === 'bottom-back-tab')) {
        const { a, b } = result.panels.find((p) => p.id === 'bottom-front')!.hinge!;
        const right = result.panels.find((p) => p.id === 'bottom-right')!.hinge!;
        const mirrored = (x: number) => (side === 'inside' ? result.overallSize.width - x : x);
        const above = Math.max(popFront.height * 0.08, result.overallSize.width * 0.022);
        const across = (h: { a: Pt; b: Pt }, value: number): DimensionSpec => {
            const y = Math.min(h.a.y, h.b.y) - above;
            return {
                x1: Math.min(mirrored(h.a.x), mirrored(h.b.x)),
                y1: y,
                x2: Math.max(mirrored(h.a.x), mirrored(h.b.x)),
                y2: y,
                valueMm: value,
                orientation: 'horizontal',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            };
        };
        const length = (h: { a: Pt; b: Pt }) => Math.hypot(h.b.x - h.a.x, h.b.y - h.a.y);
        const x = popFront.minX + popFront.width * 0.5;
        return [
            across({ a, b }, length({ a, b })),
            across(right, length(right)),
            {
                x1: x,
                y1: popFront.minY,
                x2: x,
                y2: popFront.maxY - 2.2 * above,
                valueMm: popFront.height,
                orientation: 'vertical',
                color: BASIC_DIM_COLOR,
                placement: 'inside',
            },
        ];
    }

    // Paper tube (lib/dieline/styles/tube.ts): the wrap around the tube, the two heights it is cut
    // into, and the caps' diameter.
    const tubeLid = byId.get('tube-lid');
    const tubeBody = byId.get('tube-base');
    const tubeCap = byId.get('lid-cap');
    if (tubeLid && tubeBody && tubeCap) {
        const across = (box: PanelBox, at: number): DimensionSpec => ({
            x1: box.minX,
            y1: box.minY + box.height * at,
            x2: box.maxX,
            y2: box.minY + box.height * at,
            valueMm: box.width,
            orientation: 'horizontal',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        const down = (box: PanelBox, at: number): DimensionSpec => ({
            x1: box.minX + box.width * at,
            y1: box.minY,
            x2: box.minX + box.width * at,
            y2: box.maxY,
            valueMm: box.height,
            orientation: 'vertical',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        return [across(tubeBody, 0.72), down(tubeLid, 0.82), down(tubeBody, 0.82), across(tubeCap, 0.5)];
    }

    const asked = askedSize(params);
    const tray = asked && traySizes(measured, asked, params?.style === 'gift-sleeve' || params?.style === 'gift-sleeve-128024' || params?.style === 'flip-top-easy', side);
    if (tray && params?.style === 'flip-top-gift') {
        // 15001103 measures the depth across the spine between the base and lid,
        // at every size and material (Pacdora 500x500x101 art: 101 across the spine).
        const base = byId.get('base');
        const spine = byId.get('back');
        if (base && spine && Math.abs(spine.width - asked.D) <= asked.slack) {
            const y = base.minY + base.height * 0.25;
            tray[2] = {
                x1: spine.minX, x2: spine.maxX, y1: y, y2: y, valueMm: asked.D,
                orientation: 'horizontal', color: BASIC_DIM_COLOR, placement: 'inside',
                labelBelowLine: true, fontSizeMm: base.height * 0.09,
            };
        }
    }
    if (tray && mode !== 'manufacture') tray.forEach((spec, i) => (tray[i] = { ...spec, valueMm: inMode(SIZE_KEYS[i], spec.valueMm) }));
    const floor = byId.get('base'), high = tray?.[2];
    if (tray && high && floor && params?.style === 'gift-sleeve-128024') {
        // 128024's height is written along its arrow on a short wall. On a low, wide box no number that can be read fits
        // there: it stands beside that arrow, on the floor.
        const readable = readableDimensionFont(result.overallSize);
        if ((Math.abs(high.x2 - high.x1) * 0.7) / 4.2 < readable * 0.45) {
            // The two sheets side by side grow to 8 m: there the numbers grow with them, as far as the floor has room.
            const wide = Math.max(result.overallSize.width, result.overallSize.height) * 0.02;
            const fontSizeMm = Math.min(Math.max(readable, wide, tray[0].fontSizeMm ?? 0), floor.height * 0.25, floor.width * 0.09);
            const half = fontSizeMm * (formatDimension(high.valueMm, params.unit).length * 0.33 + 0.4);
            const left = Math.max(high.x1, high.x2) < floor.minX + floor.width / 2;
            for (const i of [0, 1]) tray[i] = { ...tray[i], fontSizeMm: Math.max(tray[i].fontSizeMm ?? 0, fontSizeMm) };
            tray[2] = { ...high, fontSizeMm, labelAt: { x: left ? floor.minX + half : floor.maxX - half, y: high.y1 } };
        }
    }
    if (tray) return tray;

    const specs: DimensionSpec[] = [];
    const seenHorizontal = new Set<number>();

    const first = (asked && nearest(pool, 'width', asked.L, asked.slack)) ?? pool[0];
    const hasVerticalOnSame = pool.length === 1;
    specs.push({
        x1: first.minX,
        y1: first.minY + first.height * (hasVerticalOnSame ? 0.72 : 0.5),
        x2: first.maxX,
        y2: first.minY + first.height * (hasVerticalOnSame ? 0.72 : 0.5),
        valueMm: first.width,
        orientation: 'horizontal',
        color: BASIC_DIM_COLOR,
        placement: 'inside',
    });
    seenHorizontal.add(Math.round(first.width * 10));

    const others = pool.filter((p) => p.panel.id !== first.panel.id);
    const secondHoriz =
        (asked && nearest(others, 'width', asked.W, asked.slack)) ??
        pool.find((p) => p.panel.id !== first.panel.id && !seenHorizontal.has(Math.round(p.width * 10)));
    // The rhombus box has no width to mark.
    if (secondHoriz && !(params && isRhombus(params))) {
        specs.push({
            x1: secondHoriz.minX,
            y1: secondHoriz.minY + secondHoriz.height * 0.5,
            x2: secondHoriz.maxX,
            y2: secondHoriz.minY + secondHoriz.height * 0.5,
            valueMm: secondHoriz.width,
            orientation: 'horizontal',
            color: BASIC_DIM_COLOR,
            placement: 'inside',
        });
        seenHorizontal.add(Math.round(secondHoriz.width * 10));
    }

    const usedHIds = new Set([first.panel.id, ...(secondHoriz ? [secondHoriz.panel.id] : [])]);
    const free = pool.filter((p) => !usedHIds.has(p.panel.id));
    const vertPanel =
        (asked && (nearest(free, 'height', asked.D, asked.slack) ?? nearest(pool, 'height', asked.D, asked.slack))) ?? free[0] ?? first;
    const xRatio = vertPanel.panel.id === first.panel.id ? 0.72 : 0.5;
    specs.push({
        x1: vertPanel.minX + vertPanel.width * xRatio,
        y1: vertPanel.minY,
        x2: vertPanel.minX + vertPanel.width * xRatio,
        y2: vertPanel.maxY,
        valueMm: vertPanel.height,
        orientation: 'vertical',
        color: BASIC_DIM_COLOR,
        placement: 'inside',
    });

    return specs;
}

/** The boxes of the second ten (rows 163 to 172) whose numbers move where they could not be read (`withReadableNumbers`). Not 181230 and 184130: each keeps its numbers readable by its own rule above. */
const READABLE_ON_LOW: readonly BoxParams['style'][] = ['flip-top-fixed', 'gift-sleeve-128024', 'rigid-lotion-flip-top', 'ampoule-lock-top', 'rigid-square-drawer', 'rigid-book-handle', 'six-grid', 'lock-end'];
/** Of the sheet's width, or one and a half times its height, as it fills the canvas: under the first (10 pixels of 850) a number cannot be read, a moved one is written in the second (17) where it has room. */
const LEAST_SEEN = 0.0118, WELL_SEEN = 0.02;

const boxOf = (pts: Pt[]): DimensionPiece => ({ minX: Math.min(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxX: Math.max(...pts.map((q) => q.x)), maxY: Math.max(...pts.map((q) => q.y)) });

/**
 * Where `createDimensionFabricObjects` writes the numbers in these sizes: in the arrow, off it where that is too short to be broken, a step
 * aside where another number stands, and back inside the piece. `held` is the place it keeps free for the number, before the last two moves.
 */
function numberPlaces(specs: DimensionSpec[], letters: number[], fonts: { fontSize: number; beside: boolean }[], pieces: (DimensionPiece | undefined)[], sheetSize: { width: number; height: number }): { at: Pt; held: Pt; aside: boolean }[] {
    const kept: { x: number; y: number; w: number; h: number }[] = [];
    return specs.map((s, i) => {
        const { fontSize: font, beside } = fonts[i], piece = s.labelExact && s.labelAt ? undefined : pieces[i], flat = s.orientation === 'horizontal', span = flat ? Math.abs(s.x2 - s.x1) : Math.abs(s.y2 - s.y1);
        const w = letters[i] * 0.3 * font, h = font * 0.565, step = Math.max(font * 0.8, 3), from = { x: s.labelAt?.x ?? (s.x1 + s.x2) / 2, y: s.labelAt?.y ?? (s.y1 + s.y2) / 2 };
        if (span < 6) return { at: from, held: from, aside: false };
        const onOther = ({ x, y }: Pt) => kept.some((k) => Math.abs(x - k.x) < w + k.w + 4 && Math.abs(y - k.y) < h + k.h + 4);
        const ways = flat ? [[0, -1], [0, 1], [-1, 0], [1, 0]] : [[1, 0], [-1, 0], [0, -1], [0, 1]];
        const other = onOther(from) ? [1, 2, 3, 4, 5].flatMap((n) => ways.map(([x, y]) => ({ x: from.x + x * n * step, y: from.y + y * n * step }))).find((q) => !onOther(q)) : undefined;
        const held = other ?? from, at = { ...held }, head = Math.min(span * 0.32, Math.max(1.5, Math.min(span * 0.14, (s.fontSizeMm ?? baseNumberFont(sheetSize)) * 0.52)));
        kept.push({ ...held, w, h });
        if (flat) {
            if (s.labelBelowLine) at.y = s.y1 + (s.labelOffsetMm ?? font * 1.1 + head * 0.42);
            else if (!s.labelAt && span <= Math.max(10, 2 * w + font * 0.5) + head * 2 + 2) at.y = s.y1 + (s.labelBelow ? 1 : -1) * (font * 1.1 + head * 0.42);
        } else if (!(s.labelExact && s.labelAt) && (beside || span <= Math.max(8, font * 1.68) + head * 2 + 2)) at.x = s.x1 + (beside ? 1 : -1) * (w + font * 0.7);
        const within = (v: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, v)));
        if (piece) Object.assign(at, { x: within(at.x, piece.minX + w + font * 0.15, piece.maxX - w - font * 0.15), y: within(at.y, piece.minY + h + font * 0.15, piece.maxY - h - font * 0.15) });
        return { at, held: flat ? { x: held.x, y: at.y } : held, aside: !!other };
    });
}

/**
 * On a low or a large flat box a wall is too low for a number that can be read. Our own rule, on the pattern of 150440 and 128024: the
 * arrow stays where Pacdora has it, and its number goes to the nearest free place in the same panel, or in a panel beside it, off every line,
 * arrow and other number. One that can be read but stands on a
 * line steps off it in its size. Where all of them can be read, and none is on a line, nothing moves.
 */
function withReadableNumbers(specs: DimensionSpec[], result: DielineResult, side: BoxSide, params: BoxParams): DimensionSpec[] {
    const { width, height } = result.overallSize, seen = Math.max(width, height * 1.5), wish = seen * WELL_SEEN;
    const letters = specs.map((s) => formatDimension(s.valueMm, params.unit).length), common = commonNumberFont(specs, params.unit, result.overallSize);
    const flip = (q: Pt): Pt => (side === 'inside' ? { x: width - q.x, y: q.y } : q);
    const linesOf = (paths: string[]) => paths.flatMap((d) => svgPathToPolylines(d)).map(({ closed, pts }) => ({ closed, pts: pts.map(flip) }));
    const cuts = linesOf([result.cutPath]), pieces = cuts.filter(({ closed, pts }) => closed && pts.length > 2).map(({ pts }) => boxOf(pts));
    const pieceAt = specs.map((s) => pieceOf(s, pieces)), written = specs.map((s, i) => numberFont(s, letters[i], common, result.overallSize, s.labelExact && s.labelAt ? undefined : pieceAt[i]));
    const fonts = written.map(({ fontSize }) => fontSize), small = fonts.map((font) => font < seen * LEAST_SEEN);

    type Box = DimensionPiece;
    const around = (x: number, y: number, halfW: number, halfH: number): Box => ({ minX: x - halfW, minY: y - halfH, maxX: x + halfW, maxY: y + halfH });
    const meet = (a: Box, b: Box, slack = 0) => a.minX < b.maxX + slack && b.minX < a.maxX + slack && a.minY < b.maxY + slack && b.minY < a.maxY + slack;
    const homes = result.panels.map((panel) => panel.polygon.map(flip)).map((polygon) => ({ polygon, box: boxOf(polygon) }));
    type Home = (typeof homes)[number];
    const drawn = [...cuts, ...linesOf(result.creasePaths)].flatMap(({ closed, pts }) => (closed ? [...pts, pts[0]] : pts).slice(1).map((q, i) => [pts[i], q] as const));
    const arrows = specs.map((s) => [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }] as const);
    /** Whether a stretch of line goes through the box. */
    const crosses = ([a, b]: readonly [Pt, Pt], r: Box) => {
        let [from, to] = [0, 1];
        for (const [at, by, low, high] of [[a.x, b.x - a.x, r.minX, r.maxX], [a.y, b.y - a.y, r.minY, r.maxY]]) {
            if (Math.abs(by) < 1e-9) { if (at <= low || at >= high) return false; continue; }
            const ends = [(low - at) / by, (high - at) / by].sort((p, q) => p - q);
            [from, to] = [Math.max(from, ends[0]), Math.min(to, ends[1])];
        }
        return from < to;
    };
    const holds = (polygon: Pt[], { x, y }: Pt) => polygon.reduce((inside, a, i) => {
        const b = polygon[(i + 1) % polygon.length];
        return a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x ? !inside : inside;
    }, false);
    // Those that can be read and stand on a line now: they step off it.
    const places = numberPlaces(specs, letters, written, pieceAt, result.overallSize);
    const crossed = places.map(({ at: { x, y } }, i) => {
        const figures = around(x, y, letters[i] * 0.3 * fonts[i], fonts[i] * 0.36);
        return !specs[i].labelTurned && Math.abs(specs[i].x2 - specs[i].x1) + Math.abs(specs[i].y2 - specs[i].y1) >= 6 && drawn.some((stretch) => crosses(stretch, figures));
    });
    const onLine = crossed.map((on, i) => on && !small[i]), moves = specs.map((_, i) => small[i] || onLine[i]);
    if (!moves.includes(true)) return specs;
    // The lines inside a panel, found once each: a sheet has thousands.
    const inside = new Map<Home, (typeof drawn)[number][]>();
    const linesIn = (home: Home) => {
        const lines = inside.get(home) ?? drawn.filter((stretch) => crosses(stretch, home.box));
        inside.set(home, lines);
        return lines;
    };
    // A character is up to 0.66 em wide. The canvas keeps 2 mm round each number and moves one that comes nearer to another.
    const clear = (x: number, y: number, n: number, font: number) => around(x, y, n * 0.33 * font + 2.3, font * 0.57 + 2.3);

    const place = (most: number): { specs: DimensionSpec[]; font: number } => {
        const taken: Box[] = specs.flatMap((_, i) => (moves[i] ? [] : [places[i].at, places[i].held].map(({ x, y }) => clear(x, y, letters[i], fonts[i]))));
        let least = most;
        const placed = specs.map((s, i): DimensionSpec => {
            // One that can be read keeps its size and place, whatever becomes of the others.
            if (!moves[i]) return { ...s, withinRoom: fonts[i], ...(places[i].aside ? { labelAt: places[i].held } : {}) };
            const flat = s.orientation === 'horizontal', start = { x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2 }, span = Math.abs(s.x2 - s.x1) + Math.abs(s.y2 - s.y1), n = letters[i];
            const ends = boxOf([{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]), area = ({ box: b }: Home) => (b.maxX - b.minX) * (b.maxY - b.minY);
            // A panel can stop a board short of the crease its arrow runs to (the front of 150440).
            const [own] = [1, 3].flatMap((slack) => homes.filter(({ box: b }) => b.minX < ends.minX + slack && b.maxX > ends.maxX - slack && b.minY < ends.minY + slack && b.maxY > ends.maxY - slack).sort((a, b) => area(a) - area(b)));
            // Nowhere to go: as it was, and no larger for the others' moving away.
            const stays = () => { taken.push(...[places[i].at, places[i].held].map(({ x, y }) => clear(x, y, n, fonts[i]))); return { ...s, withinRoom: fonts[i] }; };
            if (!own) return stays();
            const beside = homes.filter((home) => home !== own && meet(home.box, own.box, 3));
            // The way is counted from the arrow's middle, or for one that only steps off a line from where it stood.
            const middle = small[i] ? start : places[i].at;
            const spotIn = (home: Home, font: number): (Pt & { inLine: boolean }) | undefined => {
                const { polygon, box } = home;
                const [halfW, halfH] = [(n * 0.32 + 0.15) * font, font * 0.5], [w, h] = [(box.maxX - box.minX) / 2 - halfW, (box.maxY - box.minY) / 2 - halfH];
                if (w < 0 || h < 0) return undefined;
                const free = ({ x, y, inLine }: Pt & { inLine: boolean }) => {
                    const r = around(x, y, halfW, halfH), all = clear(x, y, n, font);
                    return !taken.some((t) => meet(t, all)) && !arrows.some((arrow, k) => !(inLine && k === i) && crosses(arrow, r))
                        && [[r.minX, r.minY], [r.maxX, r.minY], [r.maxX, r.maxY], [r.minX, r.maxY]].every(([cx, cy]) => holds(polygon, { x: cx, y: cy })) && !linesIn(home).some((stretch) => crosses(stretch, r));
                };
                // In its arrow, where both ends of that still show.
                if (span > ((flat ? n * 0.66 + 0.5 : 1.7) + 1.1) * font + 2 && free({ ...start, inLine: true })) return { ...start, inLine: true };
                const off = 0.01, grid = Array.from({ length: 25 }, (_, a) => Array.from({ length: 13 }, (_v, b) => ({ x: (box.minX + box.maxX) / 2 + w * (a / 12 - 1), y: (box.minY + box.maxY) / 2 + h * (b / 6 - 1) }))).flat();
                const next = flat ? [-1, 1].map((way) => ({ x: start.x, y: start.y + way * (halfH + off) })) : [-1, 1].map((way) => ({ x: start.x + way * (halfW + off), y: start.y }));
                // Small steps all round it: the shortest one that clears the line.
                if (!small[i]) for (let a = -30; a <= 30; a++) for (let b = -30; b <= 30; b++) grid.push({ x: middle.x + a * font * 0.12, y: middle.y + b * font * 0.12 });
                const far = (q: Pt) => Math.hypot(q.x - middle.x, q.y - middle.y);
                return [...next, ...grid].map((q) => ({ ...q, inLine: false })).sort((a, b) => far(a) - far(b)).find(free);
            };
            const nearest = (list: typeof homes, font: number) => list.map((home) => spotIn(home, font)).filter((q) => q !== undefined).sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y))[0];
            // As large as moved ones are written: in its own panel, then beside it, then smaller.
            // One that stands on a line steps off it in the size it has, a small one where it finds no place in a larger.
            const larger = onLine[i] ? [] : [1, 0.9, 0.8, 0.7, 0.6].map((part) => Math.min(most, wish * part));
            for (const [list, font] of [...larger, ...(crossed[i] ? [fonts[i]] : [])].flatMap((size): [Home[], number][] => [[[own], size], [beside, size]])) {
                const at = nearest(list, font);
                if (!at) continue;
                if (small[i] && font !== fonts[i]) least = Math.min(least, font);
                taken.push(clear(at.x, at.y, n, font));
                const bare: DimensionSpec = { ...s, fontSizeMm: font, withinRoom: font, roomRight: undefined, labelAt: undefined, labelExact: undefined, labelBelow: undefined, labelBelowLine: undefined, labelOffsetMm: undefined };
                if (at.inLine) return bare;
                // Beside its arrow, which is then drawn whole.
                return { ...bare, labelAt: { x: at.x, y: flat ? at.y : at.y + 0.01 }, labelExact: true, ...(flat ? { labelBelowLine: true, labelOffsetMm: at.y - s.y1 } : {}) };
            }
            return stays();
        });
        return { specs: placed, font: least };
    };
    // One size for all that moved, where they still find their places in it.
    const first = place(wish), second = first.font < wish ? place(first.font) : first;
    return second.font < first.font ? first.specs : second.specs;
}

/** Whether the first of two parts has its height on the left of the sheet, which then needs room there too. */
export const hasLeftOverallDimension = (result: DielineResult): boolean => result.editorHeight?.anchor === 'top-left' || !!result.heightOnLeft || (result.editorPieces ?? sheetBoxes(result)).length > 1;

/**
 * The overall size arrows: under and beside the sheet, or of each part when it shows two side by
 * side (sheetBoxes). Of those the left one's height is on its left, as there is no room in between.
 */
export function buildOverallDimensionSpecs(result: DielineResult, side: 'outside' | 'inside' = 'outside'): DimensionSpec[] {
    const { width: W, height: H } = result.overallSize;
    if (W <= 0 || H <= 0) return [];
    const offset = Math.max(12, Math.max(W, H) * 0.032);
    const boxes = markedBoxes(result);
    return boxes.flatMap((box, index): DimensionSpec[] => {
        // The inside is drawn as a mirror image.
        const width = boxes.length === 1 ? result.editorWidth ?? box.width : box.width;
        const start = box.x + (boxes.length === 1 ? result.editorLeft ?? 0 : 0);
        const left = side === 'inside' ? W - start - width : start;
        const right = left + width;
        const bottom = box.y + box.height;
        const nominal = boxes.length === 1 ? result.editorHeight : undefined;
        const fromTop = nominal?.anchor === 'top-left';
        const top = nominal && !fromTop ? bottom - nominal.mm : box.y;
        const heightEnd = fromTop ? top + nominal.mm : bottom;
        const above = !!result.editorStack && index === 0;
        const widthEdge = above ? top : bottom;
        const direction = above ? -1 : 1;
        const widthY = widthEdge + direction * offset;
        const onLeft = fromTop || result.heightOnLeft ? side === 'outside' : !result.editorStack && boxes.length > 1 && left < W - right;
        // The height stands clear of a flap that reaches past the width named.
        const boxLeft = side === 'inside' ? W - box.x - box.width : box.x;
        const edge = result.editorStack ? W : onLeft ? Math.min(left, boxLeft) : Math.max(right, boxLeft + box.width);
        const out = onLeft ? -1 : 1;
        const common = { color: OVERALL_LINE_COLOR, labelColor: OVERALL_TEXT_COLOR, placement: 'outside' as const };
        return [
            {
                ...common,
                x1: left,
                y1: widthY,
                x2: right,
                y2: widthY,
                valueMm: width,
                orientation: 'horizontal',
                witness: [
                    [left, widthEdge + direction * 2, left, widthY + direction * 5],
                    [right, widthEdge + direction * 2, right, widthY + direction * 5],
                ],
            },
            {
                ...common,
                x1: edge + out * offset,
                y1: top,
                x2: edge + out * offset,
                y2: heightEnd,
                valueMm: nominal?.mm ?? box.height,
                ...(nominal ? { labelMm: nominal.labelMm } : {}),
                orientation: 'vertical',
                ...(onLeft ? { labelLeft: true } : {}),
                witness: [
                    [edge + out * 2, top, edge + out * (offset + 5), top],
                    [edge + out * 2, heightEnd, edge + out * (offset + 5), heightEnd],
                ],
            },
        ];
    });
}

const LOCKED_ANNOTATION = {
    selectable: false,
    hasControls: false,
    lockMovementX: true,
    lockMovementY: true,
    objectCaching: false,
    strokeUniform: true,
    excludeFromExport: true,
    evented: false,
} as const;

/** The smallest size (sheet units) a size number is written in on the drawing: readable with the whole sheet on screen. */
export function readableDimensionFont(sheetSize: { width: number; height: number }): number {
    return Math.min(32, Math.max(sheetSize.width, sheetSize.height) * 0.026);
}

/** The outline box of one cut piece of the sheet (a whole single sheet, or one board or paper of a combined one). */
export type DimensionPiece = { minX: number; minY: number; maxX: number; maxY: number };

/** The largest size a number of `letters` characters can be written in and still lie wholly inside `piece`. */
export function dimensionFontInside(piece: DimensionPiece, letters: number): number {
    return Math.min((piece.maxX - piece.minX) / (letters * 0.6 + 0.3), (piece.maxY - piece.minY) / 2.6);
}

/** The smallest piece that holds both ends of the arrow. */
export function pieceOf(s: DimensionSpec, pieces: DimensionPiece[]): DimensionPiece | undefined {
    const holds = (p: DimensionPiece, x: number, y: number) => x >= p.minX - 0.5 && x <= p.maxX + 0.5 && y >= p.minY - 0.5 && y <= p.maxY + 0.5;
    const area = (p: DimensionPiece) => (p.maxX - p.minX) * (p.maxY - p.minY);
    return pieces.filter((p) => holds(p, s.x1, s.y1) && holds(p, s.x2, s.y2)).sort((a, b) => area(a) - area(b))[0];
}

/** The boxes of the second ten that have a size mode. Pacdora's arrows were measured on each of them (31 December 2026; its document says where). */
const ENDS_BY_MODE: readonly BoxParams['style'][] = ['flip-top-fixed', 'rigid-lotion-flip-top', 'gift-sleeve-128024', 'ampoule-lock-top', 'rotating-gift', 'rigid-book-handle', 'six-grid', 'lock-end'];
/**
 * The arrows of L, W and H in the box's size mode: Pacdora draws them about 5 pixels past the creases at both ends as Outer and 5 short of
 * them as Inner, whatever the scale of the drawing (0.26 to 3.9 pixels a millimetre, 31 December 2026), and from crease to crease in
 * Manufacture dimensions. The numbers stay where they are.
 */
export function arrowsInMode(specs: DimensionSpec[], params?: BoxParams | null): DimensionSpec[] {
    const mode = params && ENDS_BY_MODE.includes(params.style) ? sizeModeOf(params) : 'manufacture';
    return mode === 'manufacture' ? specs : specs.map((s) => ({ ...s, endsOutPx: mode === 'outer' ? 5 : -5 }));
}

/** An arrow's line or head with its ends moved by `endsOutPx`: a path that is worked out anew at every zoom (`pathAtZoom`). */
function withMovedEnds(obj: FabricObject, s: DimensionSpec, arrowLen: number, zoom: number): FabricObject {
    const flat = s.orientation === 'horizontal', [low, high] = (flat ? [s.x1, s.x2] : [s.y1, s.y2]).sort((a, b) => a - b), span = high - low;
    const head = obj instanceof Path, points = head
        ? obj.path.filter((c) => c.length === 3).map((c) => [Number(c[1]), Number(c[2])])
        : obj instanceof Line ? [[obj.x1, obj.y1], [obj.x2, obj.y2]] : [];
    if (!points.length) return obj;
    const middle = (low + high) / 2, along = flat ? 0 : 1;
    // A head goes whole, to the side of its tip (a filled one starts there, an open one has it second).
    const tip = head ? points[obj.fill ? 0 : 1][along] : 0;
    const pathAtZoom = (at: number): Path['path'] => {
        // The page takes the whole 5 pixels off a short arrow too (361030, 11.5 pixels: 1.5 are left). Under 10 its ends pass each other; ours stop at the middle.
        const out = Math.max(-span / 2, s.endsOutPx! / at);
        const moved = points.map((point) => {
            const v = point[along], end = head || Math.abs(v - low - arrowLen) < 1e-6 || Math.abs(v - high + arrowLen) < 1e-6;
            return point.map((c, i) => (i !== along ? c : end ? c + ((head ? tip : v) < middle ? -out : out) : Math.max(low - out, Math.min(high + out, c))));
        });
        return [...moved.map(([x, y], i) => [i ? 'L' : 'M', x, y]), ...(head && obj.fill ? [['Z']] : [])] as Path['path'];
    };
    const { stroke, strokeWidth, fill } = obj;
    return Object.assign(new Path(pathAtZoom(zoom), { ...LOCKED_ANNOTATION, fill: head ? fill : '', stroke, strokeWidth }), { pathAtZoom });
}

/** The size of a number that is given none, by the sheet it is on. */
const baseNumberFont = (sheetSize: { width: number; height: number }) => Math.max(6.5, Math.max(sheetSize.width, sheetSize.height) * 0.03);

/**
 * The sizes written on the drawing are never smaller than reads with the whole sheet on screen, as on Pacdora, but no larger than the
 * shortest of their arrows can carry: a number that still leaves the arrow it lies along showing at both its ends, or under half as tall as
 * the arrow it stands on.
 */
function commonNumberFont(specs: DimensionSpec[], unit: 'mm' | 'in', sheetSize: { width: number; height: number }): number {
    return Math.min(
        readableDimensionFont(sheetSize),
        ...specs
            .filter((s) => s.placement !== 'outside' && !s.labelAt)
            .map((s) => {
                const span = s.orientation === 'horizontal' ? Math.abs(s.x2 - s.x1) : Math.abs(s.y2 - s.y1);
                if (span < 6) return Infinity;
                const letters = formatDimension(unit === 'mm' ? s.labelMm ?? s.valueMm : s.valueMm, unit).length;
                return s.orientation === 'horizontal' ? (span * 0.7) / (0.6 * letters) : span * 0.45;
            }),
    );
}

/** The size one number is drawn in, and whether it stands beside its arrow for that. */
function numberFont(s: DimensionSpec, letters: number, common: number, sheetSize: { width: number; height: number }, piece?: DimensionPiece): { fontSize: number; beside: boolean } {
    const span = s.orientation === 'horizontal' ? Math.abs(s.x2 - s.x1) : Math.abs(s.y2 - s.y1), baseFont = baseNumberFont(sheetSize);
    const inLine = Math.max(4, Math.min(baseFont, span * 0.15));
    // About 0.6 em a character, plus the gap to the arrow.
    const besideLine = Math.min(baseFont, span * 0.4, (s.roomRight ?? 0) / (letters * 0.6 + 0.7));
    const beside = !s.fontSizeMm && besideLine > inLine * 1.1;
    const room = typeof s.withinRoom === 'number' ? s.withinRoom : s.withinRoom && s.roomRight ? s.roomRight / (letters * 0.6 + 0.7) : Infinity;
    const fits = Math.min(room, piece ? dimensionFontInside(piece, letters) : Infinity);
    return { fontSize: Math.min(Math.max(s.fontSizeMm ?? (beside ? besideLine : inLine), s.placement === 'outside' ? 0 : common), fits), beside };
}

export function createDimensionFabricObjects(
    specs: DimensionSpec[],
    unit: 'mm' | 'in',
    sheetSize: { width: number; height: number },
    zoom = 1,
    normalizeStrokeToZoom = false,
    pieces: DimensionPiece[] = [],
    /** The zoom the drawing is seen at, for `endsOutPx`. */
    viewZoom = 1,
): FabricObject[] {
    const out: FabricObject[] = [];
    const placedLabels: { left: number; top: number; right: number; bottom: number }[] = [];
    const zoomScale = normalizeStrokeToZoom ? Math.max(zoom, 0.01) : 1;
    // The lines are in sheet units: on a small sheet, shown large, they would be thick bars.
    const small = normalizeStrokeToZoom ? 1 : Math.min(1, Math.max(sheetSize.width, sheetSize.height) / 420);
    const screenStrokeWidth = (DIMENSION_STROKE_WIDTH * small) / zoomScale;
    const witnessStrokeWidth = (1.1 * small) / zoomScale;
    const baseFont = baseNumberFont(sheetSize), readable = commonNumberFont(specs, unit, sheetSize);

    for (const s of specs) {
        const span = s.orientation === 'horizontal' ? Math.abs(s.x2 - s.x1) : Math.abs(s.y2 - s.y1);
        if (span < 6) continue;

        const text = formatDimension(unit === 'mm' ? s.labelMm ?? s.valueMm : s.valueMm, unit);
        const isOutside = s.placement === 'outside';
        // A size is written wholly inside the piece it measures: no larger than fits across it, and (below) moved
        // back inside where it would run past the piece's edge.
        const piece = isOutside || (s.labelExact && s.labelAt) ? undefined : pieceOf(s, pieces);
        const { fontSize, beside } = numberFont(s, text.length, readable, sheetSize, piece);
        const outsideGap = fontSize * 1.15;
        const upwards = (isOutside && s.orientation === 'vertical') || !!s.labelTurned;
        const label = new FabricText(text, {
            ...LOCKED_ANNOTATION,
            fontSize,
            fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
            fontWeight: '500',
            fill: s.labelColor ?? s.color,
            // Keep a small white halo around text so the measurement line stays
            // legible when it passes behind the label, without hiding arrowheads.
            stroke: '#ffffff',
            strokeWidth: Math.max(0.8, fontSize * 0.16),
            paintFirst: 'stroke',
            strokeLineJoin: 'round',
            originX: 'center',
            originY: 'center',
            left: (s.x1 + s.x2) / 2 + (isOutside && s.orientation === 'vertical' ? (s.labelLeft ? -outsideGap : outsideGap) : 0),
            top: (s.y1 + s.y2) / 2 + (isOutside && s.orientation === 'horizontal' ? (s.y1 < 0 ? -outsideGap : outsideGap) : 0),
            angle: upwards ? -90 : 0,
        });

        // Nearby dimensions (common around narrow flaps and lock slots) otherwise
        // paint their labels on top of each other. Keep each label in the nearest
        // clear spot, favouring the direction perpendicular to its dimension line.
        const labelWidth = label.width || fontSize * text.length * 0.6;
        const labelHeight = label.height || fontSize;
        const halfW = (upwards ? labelHeight : labelWidth) / 2;
        const halfH = (upwards ? labelWidth : labelHeight) / 2;
        if (s.labelAt) label.set({ left: s.labelAt.x, top: s.labelAt.y });
        const baseLeft = Number(label.left ?? 0);
        const baseTop = Number(label.top ?? 0);
        const gap = Math.max(fontSize * 0.8, 3);
        const offsets = Array.from({ length: 5 }, (_, i) => (i + 1) * gap).flatMap((d) =>
            s.orientation === 'horizontal'
                ? [[0, -d], [0, d], [-d, 0], [d, 0]]
                : [[d, 0], [-d, 0], [0, -d], [0, d]],
        );
        const overlaps = (left: number, top: number) => placedLabels.some((r) =>
            left + halfW + 2 > r.left && left - halfW - 2 < r.right && top + halfH + 2 > r.top && top - halfH - 2 < r.bottom,
        );
        if (overlaps(baseLeft, baseTop)) {
            const spot = offsets.find(([dx, dy]) => !overlaps(baseLeft + dx, baseTop + dy));
            if (spot) label.set({ left: baseLeft + spot[0], top: baseTop + spot[1] });
        }
        const labelLeft = Number(label.left ?? baseLeft);
        const labelTop = Number(label.top ?? baseTop);
        placedLabels.push({ left: labelLeft - halfW - 2, right: labelLeft + halfW + 2, top: labelTop - halfH - 2, bottom: labelTop + halfH + 2 });

        // Arrowheads must fit within their measured span, especially on 3–5 mm tabs.
        // A spec with its own font size gets arrowheads in proportion to
        // that font, not the sheet-based baseFont: on a wide multi-piece
        // sheet (snap 200x250x50) baseFont made 35mm arrowheads on a
        // 50mm-tall strip while the label text was 5mm.
        const arrowLen = Math.min(span * 0.32, Math.max(1.5, Math.min(span * 0.14, (s.fontSizeMm ?? baseFont) * 0.52)));
        const arrowHalfW = arrowLen * 0.42;

        if (s.witness) {
            for (const w of s.witness) {
                out.push(new Line(w, { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: witnessStrokeWidth }));
            }
        }
        const drawnBefore = out.length;

        if (s.orientation === 'horizontal') {
            const left = Math.min(s.x1, s.x2);
            const right = Math.max(s.x1, s.x2);
            const y = s.y1;
            const mid = (left + right) / 2;
            const labelExtent = Math.max(10, (label.width || fontSize * 4) + fontSize * 0.5);
            const gapHalf = labelExtent / 2;

            if (s.labelBelowLine && !isOutside) {
                out.push(new Line([left + arrowLen, y, right - arrowLen, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                label.set({ top: y + (s.labelOffsetMm ?? fontSize * 1.1 + arrowHalfW) });
            } else if (!isOutside && !s.labelTurned && span > labelExtent + arrowLen * 2 + 2) {
                out.push(new Line([left + arrowLen, y, mid - gapHalf, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                const start = mid + gapHalf;
                const end = right - arrowLen;
                const gap = fontSize * 0.3;
                if (s.crossingX !== undefined && s.crossingX + gap < end) {
                    out.push(new Line([Math.max(start, s.crossingX + gap), y, end, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                } else {
                    out.push(new Line([start, y, end, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                }
            } else {
                if (span > arrowLen * 2) {
                    out.push(new Line([left + arrowLen, y, right - arrowLen, y], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                }
                // Span too small for the label to sit in a gap: lift it above the line so it isn't cut through.
                if (!isOutside && !s.labelAt) label.set({ top: y + (s.labelBelow ? 1 : -1) * (fontSize * 1.1 + arrowHalfW) });
            }

            if (s.arrowStyle === 'open') {
                out.push(new Path(`M ${left + arrowLen} ${y - arrowHalfW} L ${left} ${y} L ${left + arrowLen} ${y + arrowHalfW}`, { ...LOCKED_ANNOTATION, fill: '', stroke: s.color, strokeWidth: screenStrokeWidth }));
                out.push(new Path(`M ${right - arrowLen} ${y - arrowHalfW} L ${right} ${y} L ${right - arrowLen} ${y + arrowHalfW}`, { ...LOCKED_ANNOTATION, fill: '', stroke: s.color, strokeWidth: screenStrokeWidth }));
            } else {
                out.push(new Path(`M ${left} ${y} L ${left + arrowLen} ${y - arrowHalfW} L ${left + arrowLen} ${y + arrowHalfW} Z`, { ...LOCKED_ANNOTATION, fill: s.color }));
                out.push(new Path(`M ${right} ${y} L ${right - arrowLen} ${y - arrowHalfW} L ${right - arrowLen} ${y + arrowHalfW} Z`, { ...LOCKED_ANNOTATION, fill: s.color }));
            }
        } else {
            const top = Math.min(s.y1, s.y2);
            const bottom = Math.max(s.y1, s.y2);
            const x = s.x1;
            const mid = (top + bottom) / 2;
            const labelExtent = Math.max(8, (label.height || fontSize) + fontSize * 0.55);
            const gapHalf = labelExtent / 2;

            if (!isOutside && !beside && span > labelExtent + arrowLen * 2 + 2) {
                // Broken round every label it passes, its own (which may have been moved off the middle) and
                // those of the arrows drawn before it, as on Pacdora: a short bit of line between two labels is left out.
                const blocks = placedLabels
                    .filter((r) => x > r.left && x < r.right)
                    .map((r) => [r.top, r.bottom])
                    .concat(labelTop === mid ? [[mid - gapHalf, mid + gapHalf]] : [])
                    .sort((p, q) => p[0] - q[0])
                    .reduce<number[][]>((all, r) => {
                        const last = all[all.length - 1];
                        if (last && r[0] - last[1] < fontSize * 1.5) last[1] = Math.max(last[1], r[1]);
                        else all.push([...r]);
                        return all;
                    }, []);
                let from = top + arrowLen;
                for (const [a, b] of blocks) {
                    if (Math.min(a, bottom - arrowLen) > from) out.push(new Line([x, from, x, Math.min(a, bottom - arrowLen)], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                    from = Math.max(from, b);
                }
                if (bottom - arrowLen > from) out.push(new Line([x, from, x, bottom - arrowLen], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
            } else {
                if (span > arrowLen * 2) {
                    out.push(new Line([x, top + arrowLen, x, bottom - arrowLen], { ...LOCKED_ANNOTATION, stroke: s.color, strokeWidth: screenStrokeWidth }));
                }
                // Span too small: move the (horizontal) label to the side so the line doesn't cut through it.
                if (!isOutside && !(s.labelExact && s.labelAt)) label.set({ left: x + (beside ? 1 : -1) * ((label.width || fontSize * 4) / 2 + fontSize * 0.7) });
            }

            if (s.arrowStyle === 'open') {
                out.push(new Path(`M ${x - arrowHalfW} ${top + arrowLen} L ${x} ${top} L ${x + arrowHalfW} ${top + arrowLen}`, { ...LOCKED_ANNOTATION, fill: '', stroke: s.color, strokeWidth: screenStrokeWidth }));
                out.push(new Path(`M ${x - arrowHalfW} ${bottom - arrowLen} L ${x} ${bottom} L ${x + arrowHalfW} ${bottom - arrowLen}`, { ...LOCKED_ANNOTATION, fill: '', stroke: s.color, strokeWidth: screenStrokeWidth }));
            } else {
                out.push(new Path(`M ${x} ${top} L ${x - arrowHalfW} ${top + arrowLen} L ${x + arrowHalfW} ${top + arrowLen} Z`, { ...LOCKED_ANNOTATION, fill: s.color }));
                out.push(new Path(`M ${x} ${bottom} L ${x - arrowHalfW} ${bottom - arrowLen} L ${x + arrowHalfW} ${bottom - arrowLen} Z`, { ...LOCKED_ANNOTATION, fill: s.color }));
            }
        }

        if (s.endsOutPx) for (let i = drawnBefore; i < out.length; i++) out[i] = withMovedEnds(out[i], s, arrowLen, viewZoom);

        if (piece) {
            const [hw, hh, pad] = [(label.width || fontSize * text.length * 0.6) / 2, (label.height || fontSize) / 2, fontSize * 0.15];
            const within = (v: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, v)));
            label.set({
                left: within(Number(label.left ?? 0), piece.minX + hw + pad, piece.maxX - hw - pad),
                top: within(Number(label.top ?? 0), piece.minY + hh + pad, piece.maxY - hh - pad),
            });
        }
        out.push(label);
    }

    return out;
}
