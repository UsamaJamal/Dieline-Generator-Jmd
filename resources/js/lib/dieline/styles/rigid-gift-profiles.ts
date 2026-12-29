import type { BoxParams, DesignPartKey, DielineResult, Panel, Pt } from '@/types/design';
import luxury from '../reference/rigid-360150.json';
import surprise from '../reference/rigid-360012.json';
import luxuryLetters from '../reference/rigid-360150-letters.json';
import surpriseLetters from '../reference/rigid-360012-letters.json';
import { bounds, offset, polygonsToPath, polygonToPath, rect, toMm } from '../geometry';
import { join, mapAxis, outerContour, resizeWrapAxis } from './rigid-362030';
import { sheetGrid } from './sheetGrid';

/** Safe line: printed wrap/liner panels shrunk by SAFE_MM (3), as buildDielineResult does.
 *  Hard board pieces are cut, not printed: no safe zone. Pacdora DXF has no safe layer. */
function safePathFor(panels: Panel[]): string {
    const printed = panels.filter((p) => !/-board$/.test(p.part ?? p.id));
    return polygonsToPath(offset(printed.map((p) => p.polygon), -3));
}


type Sheet = { cuts: number[][][]; folds: number[][][]; bleeds: number[][][] };
type Spec = [DesignPartKey, string, string];
const luxurySheets: Spec[] = [
    ['base-board', 'Hard board paper of interior box', 'FoldabledInnnerSupportGb360150'],
    ['base', 'Outside - Wrapping paper of interior box', 'FoldabledInnnerSupportOwp360150'],
    ['liner', 'Inside - Wrapping paper of interior box', 'FoldabledInnnerSupportIwp360150'],
    ['support-board', 'Interior support board', 'SUPBOARD360150'],
    ['support-wrap', 'Outside - Wrapping paper of interior support board', 'SUPBOARDOwp360150'],
    ['support-liner', 'Inside - Wrapping paper of interior support board', 'SUPBOARDIwp360150'],
    ['lid-board', 'Hard board paper of cover box', 'CobGbOne360150'],
    ['lid', 'Outside - Wrapping paper of cover box', 'CobGbOneOwp360150'],
    ['lid-liner', 'Inside - Wrapping paper of cover box', 'CobGbOneIwp360150'],
];
const surpriseSheets: Spec[] = [
    ['base-board', 'Hard board paper of bottom box', 'BoutiqueboxBottomGreyboard'],
    ['base', 'Wrapping paper of bottom box', 'BoutiqueboxBottomFacepaper'],
    ['lid-board', 'Hard board paper of top box', 'BoutiqueboxTopGreyboard'],
    ['lid', 'Wrapping paper of top box', 'BoutiqueboxTopFacepaper'],
];

type GiftMode = NonNullable<BoxParams['rigidGiftSizeMode']>;
type Span = readonly [number, number];

// Blue board outlines measured in the reference at 120 × 110 × 110 mm.
const luxuryBoards: Record<GiftMode, readonly [Span, Span, Span]> = {
    manufacture: [[432, 105], [111, 151], [120, 439]],
    inside: [[472, 112], [120, 162], [129, 475]],
    outer: [[430.8, 104.7], [110.7, 150.7], [119.7, 437.8]],
};
const luxuryBoardStep: Record<GiftMode, readonly [Span, Span, Span]> = {
    manufacture: [[-12, -2], [-4, -4], [0, 0]],
    inside: [[6, 1], [0, 1], [4, 16]],
    outer: [[-12, -2], [-4, -4], [0, 0]],
};

function boardDimensions(params: BoxParams) {
    const [length, width, height] = [params.length, params.width, params.depth].map(v => toMm(v, params.unit));
    const board = toMm(params.rigid?.boardThickness ?? params.thickness, params.unit);
    const mode = params.rigidGiftSizeMode ?? 'manufacture';
    return { length, width, height, board, mode };
}

function surpriseSpans(params: BoxParams) {
    const { length, width, height, board, mode } = boardDimensions(params);
    const floor = mode === 'inside' ? 2 * board : mode === 'outer' ? -2 * board - 3.1 : 0;
    const wall = mode === 'inside' ? board : mode === 'outer' ? -board - 0.5 : 0;
    return { length: length + floor, width: width + floor, wall: height + wall };
}

function cutTransform(params: BoxParams, index: number, width: number, height: number) {
    const { length: L, width: W, height: H, board, mode } = boardDimensions(params);
    const extra = board - 2;
    if (params.rigidCoreProfile === 360012) {
        const base = surpriseSpans(params);
        const full = (wall: number, floor: number) => [0, wall, wall + floor, 2 * wall + floor];
        if (index === 0) return (x: number, y: number) => ({
            x: mapAxis(x, full(110, 100), full(base.wall, base.length)),
            y: mapAxis(y, full(110, 100), full(base.wall, base.width)),
        });
        if (index === 1) {
            const margin = 132.4;
            const center = 100.7;
            const a = [0, margin, margin + center, width];
            const b = [0, margin, margin + center, height];
            const wallDelta = base.wall - 110;
            return (x: number, y: number) => ({
                x: mapAxis(x, a, [0, margin + wallDelta, margin + wallDelta + base.length + .7, width + 2 * wallDelta + base.length - 100]),
                y: mapAxis(y, b, [0, margin + wallDelta, margin + wallDelta + base.width + .7, height + 2 * wallDelta + base.width - 100]),
            });
        }
        const lidDelta = mode === 'inside' ? 6 + 4 * extra
            : mode === 'outer' ? -7.1 : 2 * extra;
        const lidWallChange = (H - 110) * (index === 2 ? .1 : .15);
        const dw = L - 100 + 2 * lidWallChange + lidDelta;
        const dh = W - 100 + 2 * lidWallChange + lidDelta;
        // Change the center and sidewall depths separately, preserving the paper margins.
        const inset = index === 2 ? 22 : 35.6;
        return (x: number, y: number) => ({
            x: mapAxis(x, [0, inset, width - inset, width], [0, inset + lidWallChange, width + dw - inset - lidWallChange, width + dw]),
            y: mapAxis(y, [0, inset, height - inset, height], [0, inset + lidWallChange, height + dh - inset - lidWallChange, height + dh]),
        });
    }

    const row = Math.floor(index / 3);
    const [mw, mh] = luxuryBoards[mode][row];
    const [tw, th] = luxuryBoardStep[mode][row];
    const [ow, oh] = luxuryBoards.manufacture[row];
    const dw = mw - ow + tw * extra + (row === 0 ? 2 * (L - 120) + 2 * (W - 110) : L - 120);
    const dh = mh - oh + th * extra + (row === 0 ? H - 110 : row === 1 ? W - 110 : 2 * (W - 110) + 2 * (H - 110));
    const wrapExtra = index % 3 === 1 ? 2 * extra : 0;
    if (row === 0) {
        const lengthChange = L - 120;
        const widthChange = W - 110;
        const xLandmarks = [
            [0, 105, 216, 321, width],
            [0, 130.5, 248.5, 356.75, width],
            [0, 110.25, 219.75, 335.25, width],
        ][index];
        const modeWidthChange = dw - 2 * (lengthChange + widthChange) + wrapExtra;
        const xTargets = [0, widthChange, widthChange + lengthChange, 2 * widthChange + lengthChange,
            2 * (widthChange + lengthChange)].map((delta, i) => xLandmarks[i] + delta + modeWidthChange * i / 4);
        // The inside liner is cut from the opposite side of the interior strip.
        if (index === 2) {
            xTargets[1] += lengthChange - widthChange;
            xTargets[3] += lengthChange - widthChange;
        }
        const margin = index === 1 ? 17 : 0;
        const targetHeight = Math.max(1, height + dh + wrapExtra);
        const yLandmarks = [0, height];
        const yTargets = [0, targetHeight];
        if (margin && targetHeight > 2 * margin) {
            const recess = Math.max(margin, Math.min(targetHeight - margin, 52.5 + (targetHeight - height) / 2));
            yLandmarks.splice(1, 0, margin, 52.5, height - margin);
            yTargets.splice(1, 0, margin, recess, targetHeight - margin);
        }
        const boardHoleCenter = 66.25;
        const resizedBoardHoleCenter = Math.max(targetHeight / 2 + 7, boardHoleCenter + dh * .7);
        return (x: number, y: number) => {
            if (index === 0 && x >= 369.5 && x <= 383.5 && Math.abs(y - boardHoleCenter) <= 7) {
                return { x: mapAxis(376.5, xLandmarks, xTargets) + x - 376.5, y: resizedBoardHoleCenter + y - boardHoleCenter };
            }
            return {
                x: resizeWrapAxis(x, xLandmarks, xTargets, index === 1 ? 30 : 15),
                y: mapAxis(y, yLandmarks, yTargets),
            };
        };
    }
    if (row === 2) {
        const outsideWrap = index % 3 === 1;
        const firstFold = outsideWrap ? 98.5 : index % 3 === 0 ? 81.5 : 78.5;
        const heightChange = H - 110;
        const widthChange = W - 110;
        const modeChange = mh - oh + th * extra;
        // At 75 mm height the screenshot shows a roughly 34 mm shoulder
        // and a 70 mm run from the top cut to the first transverse fold.
        const shoulder = outsideWrap ? Math.max(17, 43.5 + heightChange * 2 / 7) : 0;
        const firstEndChange = widthChange * firstFold / (height - 330);
        const firstFoldTarget = outsideWrap
            ? Math.max(shoulder + 1, firstFold + firstEndChange + heightChange * .8)
            : firstFold + firstEndChange;
        const firstFoldDelta = firstFoldTarget - firstFold;
        const foldLandmarks = [0, firstFold, firstFold + 110, firstFold + 220, firstFold + 330, height];
        const foldTargets = [0, firstFoldTarget, firstFold + 110 + firstFoldDelta + heightChange,
            firstFold + 220 + firstFoldDelta + widthChange + heightChange,
            firstFold + 330 + firstFoldDelta + widthChange + 2 * heightChange, height + dh - modeChange];
        if (outsideWrap) {
            foldLandmarks.splice(1, 0, 43.5);
            foldTargets.splice(1, 0, shoulder);
        }
        const targetWidth = width + dw + wrapExtra;
        const shoulderWidth = Math.min(shoulder, targetWidth / 2 - .5);
        return (x: number, y: number) => {
            const bodyX = resizeWrapAxis(x, [0, width], [0, targetWidth], outsideWrap ? 44 : 20);
            const cornerWeight = outsideWrap ? Math.max(0, Math.min(1, (firstFold - y) / (firstFold - 43.5))) : 0;
            const cornerX = cornerWeight
                ? mapAxis(x, [0, 43.5, width - 43.5, width], [0, shoulderWidth, targetWidth - shoulderWidth, targetWidth])
                : bodyX;
            return {
                x: bodyX + (cornerX - bodyX) * cornerWeight,
                y: (outsideWrap && y <= 43.5
                    ? mapAxis(y, [0, 43.5], [0, shoulder])
                    : resizeWrapAxis(y, foldLandmarks, foldTargets, outsideWrap ? 44 : 20))
                    + (modeChange + wrapExtra) * y / height,
            };
        };
    }
    return (x: number, y: number) => ({
        x: mapAxis(x, [0, width], [0, Math.max(1, width + dw + wrapExtra)]),
        y: mapAxis(y, [0, height], [0, Math.max(1, height + dh + wrapExtra)]),
    });
}

export function generateRigidGiftProfile(params: BoxParams, preview: DielineResult): DielineResult {
    const isLuxury = params.rigidCoreProfile === 360150;
    const specs = isLuxury ? luxurySheets : surpriseSheets;
    const source: Record<string, Sheet> = isLuxury ? luxury : surprise;
    const anchors: Record<string, number[][]> = isLuxury ? luxuryLetters : surpriseLetters;
    const columns = isLuxury ? 3 : 2;
    const rows: [string, Panel[]][][] = [];
    const drawings = specs.map(([part, name, block], i) => {
        const data = source[block];
        const raw = data.cuts.map(line => line.map(([x, y]) => ({ x, y })));
        const origin = bounds(raw);
        const transform = cutTransform(params, i, origin.width, origin.height);
        const map = ({ x, y }: Pt) => transform(x - origin.minX, y - origin.minY);
        let contour: Pt[];
        try {
            contour = outerContour(raw);
            const size = bounds([contour]);
            if (origin.width - size.width > 0.01 || origin.height - size.height > 0.01) {
                contour = rect(origin.minX, origin.minY, origin.width, origin.height);
            }
        } catch {
            contour = rect(origin.minX, origin.minY, origin.width, origin.height);
        }
        const index = Math.floor(i / columns);
        (rows[index] ??= []).push([name, [{ id: part, part, name, polygon: contour.map(map), foldAngle: 0, side: 'outside' }]]);
        const paths = (lines: number[][][]) => lines.map(line => line.map(([x, y]) => map({ x, y })));
        return { cuts: paths(data.cuts), folds: paths(data.folds), bleeds: join(paths(data.bleeds)), labels: anchors[block].map(([x, y]) => map({ x, y })) };
    });
    const layout = sheetGrid(rows);
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = drawings.map(({ cuts, folds, bleeds }, i) => {
        const { minX, minY } = bounds([layout.panels[i].polygon]);
        const drawing = (x: number, y: number) => {
            const path = (line: Pt[], close = false) => {
                const d = polygonToPath(line.map(p => ({ x: p.x + x, y: p.y + y })));
                return close ? d : d.replace(/ Z$/, '');
            };
            return { cutPath: cuts.map(p => path(p)).join(' '), creasePaths: folds.map(p => path(p)), bleedPath: bleeds.map(p => path(p, true)).join(' ') };
        };
        partPaths[specs[i][0]] = drawing(0, 0);
        return drawing(minX, minY);
    });
    let letterIndex = 0;
    const faceLabels = drawings.flatMap(({ labels }, i) => {
        const { minX, minY } = bounds([layout.panels[i].polygon]);
        return labels.map(({ x, y }) => {
            const n = letterIndex++;
            const text = String.fromCharCode(97 + n % 26) + (n < 26 ? '' : Math.floor(n / 26));
            return { text, x: minX + x, y: minY + y };
        });
    });
    return {
        faceLabels, panels: layout.panels, sheetLabels: layout.labels, parts: specs.map(([id]) => id), partPaths, combinedSheet: true,
        overallSize: bounds(layout.panels.map(p => p.polygon)), assemblyDieline: preview, rigidGiftPreview: isLuxury ? 360150 : 360012,
        cutPath: combined.map(p => p.cutPath).join(' '), creasePaths: combined.flatMap(p => p.creasePaths),
        bleedPath: combined.map(p => p.bleedPath).join(' '), safePath: safePathFor(layout.panels), bleed: 3, dxfBleed: true,
    };
}
