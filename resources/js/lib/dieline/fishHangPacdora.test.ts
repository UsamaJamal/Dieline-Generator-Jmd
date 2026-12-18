import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline, sizeText, validateParams } from './index';

/** Pacdora's hanging fish-shaped box 189020 in the size of its file: 3.1732 × 0.811 × 7.1102 in, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'fish-hang', length: 80.6, width: 20.6, depth: 180.6, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
const result = generateDieline(box());
const { width, height } = result.overallSize;

/** Every point of its cut lines (the ends of lines and curves), in mm on the sheet. */
const CUT = [[100.25,65.8],[120.85,65.8],[137.33,24.6],[137.33,4.5],[202.52,4.5],[202.16,3.5],[203.16,0],[211.16,0],[212.16,3.5],[211.79,4.5],[229.34,4.5],[229.34,24.6],[211.79,24.6],[212.16,25.6],[211.16,29.1],[203.16,29.1],[202.16,25.6],[202.52,24.6],[196.06,24.6],[211.01,61.97],[201.45,65.8],[222.05,65.8],[238.05,70.09],[238.05,159.71],[222.05,164],[201.45,164],[211.01,167.83],[196.06,205.2],[202.52,205.2],[202.16,204.2],[203.16,200.7],[211.16,200.7],[212.16,204.2],[211.79,205.2],[229.34,205.2],[229.34,225.3],[211.79,225.3],[212.16,226.3],[211.16,229.8],[203.16,229.8],[202.16,226.3],[202.52,225.3],[119.78,225.3],[120.14,226.3],[119.14,229.8],[111.14,229.8],[110.14,226.3],[110.51,225.3],[92.96,225.3],[92.96,205.2],[110.51,205.2],[110.14,204.2],[111.14,200.7],[119.14,200.7],[120.14,204.2],[119.78,205.2],[126.24,205.2],[111.29,167.83],[120.85,164],[100.25,164],[109.81,167.83],[93.33,209.03],[83.77,205.2],[83.77,213.44],[96.63,239.16],[96.41,244.03],[92.16,246.4],[27.74,246.4],[23.49,244.03],[23.27,239.16],[36.13,213.44],[36.13,205.2],[20.15,165.25],[20.15,144.36],[10.08,139.32],[0,144.36],[20.15,65.8],[20.15,64.55],[36.13,24.6],[36.13,4],[83.77,4],[83.77,24.6],[100.25,65.8],[184.97,24.6],[196.06,24.6],[184.97,205.2],[196.06,205.2],[137.33,205.2],[126.24,205.2],[202.71,5.5],[202.71,5],[202.52,4.5],[211.61,5.5],[211.61,5],[211.79,4.5],[202.71,23.6],[202.71,24.1],[202.52,24.6],[211.61,23.6],[211.61,24.1],[211.79,24.6],[202.71,206.2],[202.71,205.7],[202.52,205.2],[211.61,206.2],[211.61,205.7],[211.79,205.2],[202.71,224.3],[202.71,224.8],[202.52,225.3],[211.61,224.3],[211.61,224.8],[211.79,225.3],[110.69,206.2],[110.69,205.7],[110.51,205.2],[119.59,206.2],[119.59,205.7],[119.78,205.2],[110.69,224.3],[110.69,224.8],[110.51,225.3],[119.59,224.3],[119.59,224.8],[119.78,225.3],[190.8,40.51],[192.24,40.74],[195.58,49.1],[194.7,50.26],[190.8,189.29],[192.24,189.06],[195.58,180.7],[194.7,179.54],[131.5,189.29],[130.06,189.06],[126.72,180.7],[127.6,179.54],[89.6,189.29],[91.04,189.06],[94.38,180.7],[93.5,179.54],[59.95,216.68],[64.95,221.68],[59.95,226.68],[54.95,221.68],[59.95,216.68],[274.15,164],[274.15,159],[283.95,149.2],[293.75,159],[293.75,164],[314.85,167.17],[319.85,167.17],[319.85,208.37],[293.75,208.37],[293.75,228.97],[274.15,228.97],[274.15,208.37],[248.05,208.37],[248.05,167.17],[253.05,167.17],[274.15,164]];

const CREASES = [[137.33,24.6,184.97,24.6],[184.97,24.6,191.37,40.6],[195.05,49.8,201.45,65.8],[201.45,65.8,201.45,164],[201.45,164,195.05,180],[191.37,189.2,184.97,205.2],[184.97,205.2,137.33,205.2],[137.33,205.2,130.93,189.2],[127.25,180,120.85,164],[120.85,164,120.85,65.8],[222.05,65.8,222.05,164],[100.25,164,100.25,65.8],[36.13,24.6,83.77,24.6],[100.25,164,93.85,180],[90.17,189.2,83.77,205.2],[184.97,4.5,184.97,24.6],[137.33,225.3,137.33,205.2],[184.97,205.2,184.97,225.3],[202.71,5,211.61,5],[211.61,24.1,202.71,24.1],[202.71,205.7,211.61,205.7],[211.61,224.8,202.71,224.8],[110.69,205.7,119.59,205.7],[119.59,224.8,110.69,224.8],[274.15,164,293.75,164],[293.75,208.37,274.15,208.37],[274.15,208.37,274.15,164],[293.75,208.37,293.75,164]];

const lines = (d: string): Pt[][] =>
    d
        .split('M')
        .filter((s) => s.trim())
        .map((s) => {
            const n = s.match(/-?[\d.]+/g)!.map(Number);
            const pts = Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
            return s.includes('Z') ? [...pts, pts[0]] : pts;
        });
const length = (all: Pt[][]) => all.reduce((sum, l) => sum + l.slice(1).reduce((v, q, i) => v + Math.hypot(q.x - l[i].x, q.y - l[i].y), 0), 0);
const off = (p: Pt, all: Pt[][]) =>
    Math.min(
        ...all.flatMap((l) =>
            l.slice(1).map((b, i) => {
                const a = l[i];
                const [dx, dy] = [b.x - a.x, b.y - a.y];
                const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
                return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
            }),
        ),
    );

describe('hanging fish-shaped box vs Pacdora 189020', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(width).toBeCloseTo(319.85, 2);
        expect(height).toBeCloseTo(246.4, 2);
        // Pacdora: 3.1496 × 0.7874 × 7.0866 in inside, 3.189 × 0.8268 × 7.126 in outside.
        expect(result.sizes?.inner).toMatchObject({ length: 80, width: 20, depth: 180 });
        expect(result.sizes?.outer).toMatchObject({ length: 81, width: 21, depth: 181 });
        expect(sizeText(box())).toBe('80.6 × 20.6 × 180.6 mm');
    });

    it('cuts along its lines', () => {
        const ours = [...lines(result.cutPath)];
        for (const [x, y] of CUT) expect(off({ x, y }, ours), `${x}, ${y}`).toBeLessThan(0.12);
        // And nowhere else: as long as its cuts (1845.30 mm).
        expect(Math.abs(length(ours) - 1845.3)).toBeLessThan(1.5);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.map(([x1, y1, x2, y2]) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]);
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        expect(length(ours)).toBeCloseTo(length(theirs), 1);
    });

    it.each([
        [80.6, 20.6, 180.6, 0.5],
        [80.6, 20.6, 180.6, 0.3],
        [80.6, 20.6, 180.6, 1],
        [120, 30, 200, 0.5],
        [60, 20, 150, 0.4],
    ])('folds with nothing through anything but its tabs going through their slots: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(validateParams(box({ length, width, depth, thickness }))).toEqual([]);
        const panels = generateDieline(box({ length, width, depth, thickness })).panels.filter((p) => !p.id.startsWith('head-'));
        const clashes = summariseClashes(foldClashes(panels, 0.01));
        // A tab goes in through the slot in the crease of the flap it passes. And on the sheet the fish face's flap and the
        // bottom strip's end overlap a little, as on Pacdora's file (half a millimetre there, more on wider boxes): they part
        // as both stand up.
        expect(clashes.filter((c) => !/-tab-(in|out) × flap-|^diagonal-bottom-left × flap-fish \(pierce\) @ 0\.0\d–0\.0\d /.test(c))).toEqual([]);
    });
});
