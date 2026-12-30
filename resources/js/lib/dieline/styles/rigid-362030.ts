import type { DesignPartKey, DielineResult, Panel, Pt } from '@/types/design';
import source from '../reference/rigid-362030.json';
import anchors from '../reference/rigid-362030-letters.json';
import { bounds, offset, polygonsToPath, polygonToPath } from '../geometry';
import { sheetGrid } from './sheetGrid';
import type { DoubleDoorSizes } from './rigid-double-door';

/** Safe line: printed wrap/liner panels shrunk by SAFE_MM (3), as buildDielineResult does.
 *  Hard board pieces are cut, not printed: no safe zone. Pacdora DXF has no safe layer. */
function safePathFor(panels: Panel[]): string {
    const printed = panels.filter((p) => !/-board$/.test(p.part ?? p.id));
    return polygonsToPath(offset(printed.map((p) => p.polygon), -3));
}


const names = [
    'Left - Hard board paper on the back panel of the exterior box',
    'Left - Hard board paper of exterior box',
    'Left - Wrapping paper of exterior box',
    'Right - Hard board paper on the back panel of the exterior box',
    'Right - Hard board paper of exterior box',
    'Right - Wrapping paper of exterior box',
    'Hard board paper of interior box',
    'Wrapping paper of interior box',
];
const ids: DesignPartKey[] = ['left-back-board', 'left-door-board', 'left-wrap', 'right-back-board', 'right-door-board', 'right-wrap', 'interior-board', 'interior-wrap'];

export function join(lines: Pt[][]): Pt[][] {
    const pending = [...lines];
    const paths: Pt[][] = [];
    const same = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 0.001;
    while (pending.length) {
        const chain = [...pending.shift()!];
        while (!same(chain[0], chain.at(-1)!)) {
            const end = chain.at(-1)!;
            const i = pending.findIndex(line => same(end, line[0]) || same(end, line.at(-1)!));
            if (i < 0) break;
            const [line] = pending.splice(i, 1);
            chain.push(...(same(end, line[0]) ? line : [...line].reverse()).slice(1));
        }
        paths.push(chain);
    }
    return paths;
}

export function outerContour(lines: Pt[][]): Pt[] {
    const key = (p: Pt) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    const edges = new Map<string, { index: number; points: Pt[] }[]>();
    const add = (points: Pt[], index: number) => {
        const at = key(points[0]);
        const options = edges.get(at) ?? [];
        options.push({ index, points });
        edges.set(at, options);
    };
    lines.forEach((line, index) => {
        add(line, index);
        add([...line].reverse(), index);
    });
    let best: Pt[] = [];
    let bestArea = 0;
    for (const start of edges.keys()) {
        const used = new Set<number>();
        const visited = new Set([start]);
        const walk = (current: string, path: Pt[]) => {
            for (const { index, points } of edges.get(current) ?? []) {
                if (used.has(index)) continue;
                const next = key(points.at(-1)!);
                if (next < start) continue;
                const extended = [...path, ...points.slice(path.length ? 1 : 0)];
                if (next === start) {
                    const area = Math.abs(extended.reduce((sum, p, i) => {
                        const q = extended[(i + 1) % extended.length];
                        return sum + p.x * q.y - p.y * q.x;
                    }, 0));
                    if (area > bestArea) {
                        bestArea = area;
                        best = extended.slice(0, -1);
                    }
                } else if (!visited.has(next)) {
                    used.add(index);
                    visited.add(next);
                    walk(next, extended);
                    visited.delete(next);
                    used.delete(index);
                }
            }
        };
        walk(start, []);
    }
    if (!best.length) throw new Error('No closed contour in 362030 DXF sheet');
    return best;
}

export function mapAxis(v: number, from: number[], to: number[]): number {
    if (v < from[0]) return to[0] + v - from[0];
    for (let i = 1; i < from.length; i++) {
        if (v <= from[i]) return to[i - 1] + (v - from[i - 1]) * (to[i] - to[i - 1]) / (from[i] - from[i - 1]);
    }
    return to.at(-1)! + v - from.at(-1)!;
}

// Resize the spans between fold landmarks while translating the nearby cut
// reliefs, chamfers and their bleed together with the fold that owns them.
export function resizeWrapAxis(v: number, from: number[], to: number[], detail: number): number {
    const segment = from.findIndex((end, i) => i > 0 && v <= end);
    if (segment < 1 || v < from[0]) return mapAxis(v, from, to);
    const start = from[segment - 1];
    const end = from[segment];
    const nextStart = to[segment - 1];
    const nextEnd = to[segment];
    const margin = Math.min(detail, .45 * (end - start), .45 * (nextEnd - nextStart));
    if (margin <= 0) return mapAxis(v, from, to);
    return mapAxis(v, [start, start + margin, end - margin, end],
        [nextStart, nextStart + margin, nextEnd - margin, nextEnd]);
}

export function rigid362030(sizes: DoubleDoorSizes, preview: DielineResult): DielineResult {
    const { length, width, height } = sizes.tray;
    const rows: [string, Panel[]][][] = [[], [], []];
    const drawings = source.map((sheet, i) => {
        const raw = sheet.cuts.map(line => line.map(([x, y]) => ({ x, y })));
        const origin = bounds(raw);
        const dl = length - 204;
        const dw = width - 204;
        const dh = height - 52;
        // At 102 mm height the tray wrap's turn-ins grow by 4 mm per side.
        const trayTurnInGrowth = .08 * dh;
        // The door wrap has a separate end allowance along its strip.
        const doorEndGrowth = .1 * dh;
        const resizeTray = (v: number, span: number) => i === 6
            ? mapAxis(v, [0, 52, 256, 308], [0, 52 + dh, 256 + dh + span, 308 + 2 * dh + span])
            : resizeWrapAxis(v, [0, 28.1, 80.6, 285.3, 337.8, 365.9],
                [0, 28.1 + trayTurnInGrowth, 80.6 + dh + trayTurnInGrowth, 285.3 + dh + trayTurnInGrowth + span,
                    337.8 + 2 * dh + trayTurnInGrowth + span, 365.9 + 2 * (dh + trayTurnInGrowth) + span], 15);
        const map = ([worldX, worldY]: number[]): Pt => {
            const x = worldX - origin.minX;
            const y = worldY - origin.minY;
            if (i >= 6) return { x: resizeTray(x, dl), y: resizeTray(y, dw) };
            if (i % 3 === 0) return { x: x * (58 + dh) / 58, y: y * (210 + dw) / 210 };
            if (i % 3 === 1) return {
                x: x * (106 + dl / 2) / 106,
                y: mapAxis(y, [0, 210, 268, 478, 536], [0, 210 + dw, 268 + dw + dh, 478 + 2 * dw + dh, 536 + 2 * dw + 2 * dh]),
            };
            const [left, right] = i === 2 ? [57.4, 162.2] : [22.1, 126.8];
            const leftChange = i === 2 ? dh : 0;
            return {
                x: resizeWrapAxis(x, [0, left, right, origin.width],
                    [0, left + leftChange, right + leftChange + dl / 2, origin.width + dh + dl / 2], 20),
                y: resizeWrapAxis(y, [0, 20, 230.6, 289.2, 499.8, origin.height],
                    [0, 20 + doorEndGrowth, 230.6 + dw + doorEndGrowth, 289.2 + dw + dh + doorEndGrowth,
                        499.8 + 2 * dw + dh + doorEndGrowth, origin.height + 2 * dw + 2 * dh + doorEndGrowth], 20),
            };
        };
        const cuts = sheet.cuts.map(line => line.map(map));
        const folds = sheet.folds.map(line => line.map(map));
        const bleeds = join(sheet.bleeds.map(line => line.map(map)));
        const polygon = outerContour(raw).map(({ x, y }) => map([x, y]));
        const part = ids[i];
        rows[Math.floor(i / 3)].push([names[i], [{ id: i === 6 ? 'base-board-floor' : part, name: names[i], part, polygon, foldAngle: 0, side: 'outside' }]]);
        return { cuts, folds, bleeds, labels: anchors[i].map(map) };
    });
    const layout = sheetGrid(rows);
    const partPaths: NonNullable<DielineResult['partPaths']> = {};
    const combined = drawings.map(({ cuts, folds, bleeds }, i) => {
        const offset = bounds([layout.panels[i].polygon]);
        const drawing = (x: number, y: number) => {
            const path = (lines: Pt[][], closed = false) => lines.map(line => {
                const d = polygonToPath(line.map(p => ({ x: p.x + x, y: p.y + y })));
                return closed ? d : d.replace(/ Z$/, '');
            }).join(' ');
            return { cutPath: path(cuts), creasePaths: folds.map(line => path([line])), bleedPath: path(bleeds, true) };
        };
        partPaths[ids[i]] = drawing(0, 0);
        return drawing(offset.minX, offset.minY);
    });
    let letterIndex = 0;
    const faceLabels = drawings.flatMap(({ labels }, i) => {
        const { minX, minY } = bounds([layout.panels[i].polygon]);
        return labels.map(({ x, y }) => {
            const n = letterIndex++;
            return { text: String.fromCharCode(97 + n % 26) + (n < 26 ? '' : Math.floor(n / 26)), x: minX + x, y: minY + y };
        });
    });
    return {
        faceLabels, panels: layout.panels, sheetLabels: layout.labels, parts: ids, partPaths, combinedSheet: true,
        overallSize: bounds(layout.panels.map(panel => panel.polygon)),
        cutPath: combined.map(p => p.cutPath).join(' '), creasePaths: combined.flatMap(p => p.creasePaths),
        bleedPath: combined.map(p => p.bleedPath).join(' '), safePath: safePathFor(layout.panels), dxfBleed: true, bleed: 3,
        assemblyDieline: preview, sizes: preview.sizes,
    };
}
