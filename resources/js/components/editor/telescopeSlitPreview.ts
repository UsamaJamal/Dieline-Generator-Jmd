import { bounds } from '@/lib/dieline';
import type { Panel } from '@/types/design';
import type { Path } from 'fabric';

type Slit = { edge: number; wall: number; top: number; bottom: number; closedY: number; maxGap: number };
type Commands = Path['path'];
const COORD_EPSILON = 0.02; // Match the hundredth-millimetre precision used by generated paths.
export type TelescopeSlit = Slit;

export function telescopeSlitVisibleGap(slit: Slit, zoom: number, minVisiblePx = 3): number {
    const gap = Math.abs(slit.edge - slit.wall);
    return Math.min(slit.maxGap, Math.max(gap, minVisiblePx / Math.max(zoom, 0.001)));
}

/** Identify the free corner edges, including their mirrored positions on the inside. */
export function telescopeSlits(panels: Panel[], sheetWidth: number, inside: boolean): Slit[] {
    const result: Slit[] = [];
    for (const part of ['base', 'lid']) {
        for (const end of ['back', 'front']) {
            const wall = panels.find((panel) => panel.id === `${part}-${end}`);
            if (!wall) continue;
            const wallBox = bounds([wall.polygon]);
            for (const side of ['left', 'right']) {
                const corner = panels.find((panel) => panel.id === `${part}-corner-${end}-${side}`);
                if (!corner) continue;
                const box = bounds([corner.polygon]);
                const edge = side === 'left' ? box.maxX : box.minX;
                const wallEdge = side === 'left' ? wallBox.minX : wallBox.maxX;
                const gap = Math.abs(edge - wallEdge);
                if (gap < 0.0001) continue;
                result.push({
                    edge: inside ? sheetWidth - edge : edge,
                    wall: inside ? sheetWidth - wallEdge : wallEdge,
                    top: Math.max(box.minY, wallBox.minY),
                    bottom: Math.min(box.maxY, wallBox.maxY),
                    closedY: end === 'back' ? box.maxY : box.minY,
                    maxGap: gap + box.width / 4,
                });
            }
        }
    }
    return result;
}

/** Make subpixel slits readable on screen; never change the generated cut path. */
export function visibleTelescopeSlits(commands: Commands, slits: Slit[], zoom: number, minVisiblePx = 3): Commands {
    const adjusted = commands.map((command) => {
        if (command[0] !== 'M' && command[0] !== 'L') return [...command];
        const [kind, x, y] = command;
        const slit = slits.find((s) => (Math.abs(s.edge - x) <= COORD_EPSILON || Math.abs(s.wall - x) <= COORD_EPSILON) && y >= s.top - COORD_EPSILON && y <= s.bottom + COORD_EPSILON);
        if (!slit) return [...command];
        const visibleGap = telescopeSlitVisibleGap(slit, zoom, minVisiblePx);
        const side = Math.sign(slit.edge - slit.wall);
        return [kind, slit.wall + (Math.abs(slit.edge - x) < 0.0001 ? side : -side) * visibleGap / 2, y];
    }) as Commands;
    for (const slit of slits) {
        const visibleGap = telescopeSlitVisibleGap(slit, zoom, minVisiblePx);
        const edge = slit.wall + Math.sign(slit.edge - slit.wall) * visibleGap / 2;
        const opposite = slit.wall - Math.sign(slit.edge - slit.wall) * visibleGap / 2;
        const near = (a: number, b: number) => Math.abs(a - b) <= COORD_EPSILON;
        for (let i = 0; i < adjusted.length - 1; i++) {
            const a = adjusted[i], b = adjusted[i + 1];
            if ((a[0] !== 'L' && a[0] !== 'M') || b[0] !== 'L' || !near(a[2], slit.closedY) || !near(b[2], slit.closedY)) continue;
            if (!((near(a[1], edge) && near(b[1], opposite)) || (near(b[1], edge) && near(a[1], opposite)))) continue;
            const direction = near(slit.closedY, slit.bottom) ? 1 : -1;
            const radius = visibleGap / 2;
            const y = slit.closedY - direction * radius;
            adjusted.splice(i, 2, [a[0], a[1], y], ['C', a[1], y + direction * radius * 1.1046, b[1], y + direction * radius * 1.1046, b[1], y]);
            break;
        }
    }
    return adjusted;
}
