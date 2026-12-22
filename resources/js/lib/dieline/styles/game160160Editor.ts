import type { Panel } from '@/types/design';
import { cleanPolygon, pt, signedArea } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import type { game160160Stock } from './game160160Profile';

type Reading = NonNullable<ReturnType<typeof game160160Stock>>;

// The editor draws one complete tray followed by the second. The four strips
// between outer and inner walls are only present on a double-score tray.
// The columns give the face, single-score hinge and double-score hinge.
const layout: Record<string, [number, number, number?]> = {
    base: [0, -1],
    'wall-back': [1, 0], 'inner-back': [2, 2, 20], 'tab-back': [3, 5],
    'end-back-left': [4, 3], 'end-back-right': [5, 4],
    'wall-front': [6, 1], 'inner-front': [7, 6, 23], 'tab-front': [8, 9],
    'end-front-left': [9, 8], 'end-front-right': [10, 7],
    'side-left': [11, 10], 'side-right': [12, 13],
    'inner-left': [13, 11, 21], 'inner-right': [14, 12, 22],
    'tab-left': [15, 14], 'tab-right': [16, 15],
    'corner-left-back': [17, 16], 'corner-right-back': [18, 17],
    'corner-left-front': [19, 18], 'corner-right-front': [20, 19],
    'shoulder-back': [21, 2], 'shoulder-left': [22, 11],
    'shoulder-right': [23, 12], 'shoulder-front': [24, 6],
};

export function gameTray(row: Reading, panels: Panel[], lid: boolean) {
    const count = row.faces.length / 2;
    const rim = count === 25;
    const prefix = lid ? 'lid-' : '';
    const result: Panel[] = [];
    for (const panel of panels) {
        const id = panel.id.slice(prefix.length);
        const [face, single, double] = layout[id];
        if (face >= count) continue;
        const data = row.faces[face + (lid ? count : 0)];
        const points = cleanPolygon(svgPathToPolylines(data, { precise: true })[0].pts);
        const polygon = signedArea(points) < 0 ? points.reverse() : points;
        if (single < 0) {
            result.push({ ...panel, polygon });
            continue;
        }
        const index = rim ? double ?? single : single;
        const [x, y, u, v] = row.scores[index + (lid ? count - 1 : 0)];
        const a = pt(x, y), b = pt(u, v);
        const hinge = x + y < u + v ? { a, b } : { a: b, b: a };
        const parentId = !rim && id.startsWith('inner-')
            ? prefix + (id.endsWith('back') || id.endsWith('front') ? 'wall-' : 'side-') + id.slice(6)
            : panel.parentId;
        result.push({ ...panel, polygon, hinge, parentId });
    }
    return result;
}
