import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '@/types/design';
import edges from '@/fixtures/dielines/print-edge-points-203010-204030.json';
import whole from '@/fixtures/dielines/whole-defaults-rows-163-172.json';
import { extractPart, generateDieline } from './index';
import { furthestFrom, pathLines, type Line } from './pacdoraReading';

/**
 * Ten boxes at their default size, the whole drawing: every piece of ours laid on Pacdora's, both ways.
 *
 * Sheet, line lengths and the print edge's area cannot tell a part that is mirrored, moved or turned: 184130's slots were
 * mirrored and 204030's rounds at the handles' feet turned the wrong way while all of those were equal. So a piece is only
 * moved to the corner of its cut, never turned or fitted, and every point of each drawing must lie on the other's.
 *
 * To add a box: read its default whole and add it to the fixture. The numbers are Pacdora's; none is ours.
 */
type Piece = { part: string | null; cut: string; crease: number[][]; bleed?: string; bleedAt?: number[] };
type Box = { id: string; style: string; stock?: string; input: number[]; pieces: Piece[] };
const boxes = whole.boxes as Box[];
const WITHIN = 0.02;
/** The page draws a print edge's rounds as curves of its own. */
const EDGE_WITHIN = 0.03;

const drawn = ({ style, stock, input: [length, width, depth, thickness] }: Box) => {
    const rigid = style.startsWith('rigid-');
    return generateDieline({
        style, unit: 'mm', construction: rigid ? 'rigid' : 'folding', length, width, depth, thickness,
        ...(rigid && { rigid: { boardThickness: thickness, turnIn: 20 } }), ...(stock && { measuredEditorStock: stock }),
    } as BoxParams);
};
const corner = (of: Line[]): Pt => ({ x: Math.min(...of.flat().map((p) => p.x)), y: Math.min(...of.flat().map((p) => p.y)) });
const moved = (of: Line[], x: number, y: number) => of.map(([a, b]): Line => [{ x: a.x + x, y: a.y + y }, { x: b.x + x, y: b.y + y }]);
const apart = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);
/** The page draws a few specks of 0.01 mm among its creases. */
const creased = (of: Line[]) => of.filter(([a, b]) => apart(a, b) > WITHIN);

function pair(box: Box, piece: Piece, sheet = drawn(box)) {
    const ours = extractPart(sheet, piece.part), cut = pathLines([ours.cutPath]), at = corner(cut);
    const theirCut = pathLines([piece.cut]), from = corner(theirCut);
    return {
        cut: [moved(theirCut, -from.x, -from.y), moved(cut, -at.x, -at.y)],
        crease: [
            creased(moved(piece.crease.map(([a, b, c, d]): Line => [{ x: a, y: b }, { x: c, y: d }]), -from.x, -from.y)),
            creased(moved(pathLines(ours.creasePaths), -at.x, -at.y)),
        ],
        bleed: piece.bleed ? [moved(pathLines([piece.bleed]), piece.bleedAt![0], piece.bleedAt![1]), moved(pathLines([ours.bleedPath!]), -at.x, -at.y)] : null,
    };
}
function same(name: string, [theirs, ours]: Line[][], within = WITHIN) {
    for (const [who, a, b] of [['theirs', theirs, ours], ['ours', ours, theirs]] as const) {
        const { gap, at } = furthestFrom(a, b, 0.5);
        expect(gap, `${name}: ${who} at ${at?.x.toFixed(2)}, ${at?.y.toFixed(2)} lies off the other`).toBeLessThanOrEqual(within);
    }
}

describe.each(boxes.map((box) => [`${box.id} at ${box.input.join(' x ')}`, box] as const))('%s', (_name, box) => {
    it('has a print edge read for every printed piece', () => {
        for (const piece of box.pieces) expect(!!piece.bleed, piece.part ?? 'the sheet').toBe(!!extractPart(drawn(box), piece.part).bleedPath);
    });
    it('has as many pieces as the page', () => {
        const parts = drawn(box).parts;
        // One sheet of loose pieces is compared as the page draws it: whole, with the pieces where they lie.
        if (box.pieces.length > 1) expect(box.pieces.map((piece) => piece.part)).toEqual(parts);
        else expect(box.pieces[0].part).toBeNull();
    });
    it.each(box.pieces.map((piece) => [piece.part ?? 'the sheet', piece] as const))('%s: cut, creases and print edge', (_part, piece) => {
        const { cut, crease, bleed } = pair(box, piece);
        same('cut', cut);
        same('crease', crease);
        // Each crease begins and ends where one of the page's does, one for one.
        const [theirs, left] = [crease[0], [...crease[1]]];
        expect(left).toHaveLength(theirs.length);
        for (const [a, b] of theirs) {
            const off = left.map(([p, q]) => Math.min(Math.max(apart(a, p), apart(b, q)), Math.max(apart(a, q), apart(b, p)))), best = off.indexOf(Math.min(...off));
            expect(off[best], `crease ${a.x}, ${a.y} to ${b.x}, ${b.y}`).toBeLessThanOrEqual(WITHIN);
            left.splice(best, 1);
        }
        if (bleed) same('print edge', bleed, EDGE_WITHIN);
    });
});

describe('the whole print edge at other sizes', () => {
    it.each(edges.rows.map((row) => [`${row.id} at ${row.input.join(' x ')}`, row] as const))('%s', (_name, { style, stock, input, sheet, bleed, bleedAt }) => {
        const result = drawn({ id: '', style, stock, input, pieces: [] }), cut = pathLines([result.cutPath]), at = corner(cut);
        const end = { x: Math.max(...cut.flat().map((p) => p.x)), y: Math.max(...cut.flat().map((p) => p.y)) };
        expect(Math.abs(end.x - at.x - sheet[0])).toBeLessThanOrEqual(WITHIN);
        expect(Math.abs(end.y - at.y - sheet[1])).toBeLessThanOrEqual(WITHIN);
        same('print edge', [moved(pathLines([bleed]), bleedAt[0], bleedAt[1]), moved(pathLines([result.bleedPath]), -at.x, -at.y)], EDGE_WITHIN);
    });
});

describe('what lengths do not show, this comparison does', () => {
    it('a round turned the other way', () => {
        const box = boxes.find(({ id }) => id === '204030')!, turned = box.pieces[0].cut.replaceAll('A2.5,2.5 0 0,0', 'A2.5,2.5 0 0,1');
        expect(turned).not.toBe(box.pieces[0].cut);
        const [theirs, ours] = pair(box, { ...box.pieces[0], cut: turned }).cut;
        expect(furthestFrom(theirs, ours, 0.5).gap).toBeGreaterThan(1);
    });
    it('a slot open to the other side', () => {
        const box = boxes.find(({ id }) => id === '184130')!, [theirs, ours] = pair(box, box.pieces[0]).cut, width = Math.max(...ours.flat().map((p) => p.x));
        const tray = (of: Line[]) => of.filter(([a, b]) => Math.min(a.x, b.x) > 452), middle = (452.383 + width) / 2;
        const mirrored = tray(ours).map(([a, b]): Line => [{ x: 2 * middle - a.x, y: a.y }, { x: 2 * middle - b.x, y: b.y }]);
        expect(furthestFrom(tray(theirs), mirrored, 0.5).gap).toBeGreaterThan(1);
    });
});
