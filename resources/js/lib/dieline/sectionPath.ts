// Normalized commands: move, line, elliptical arc, quadratic Bézier.
// Subdivide in mm for the editor's line-only mirror and export paths.
export function traceSection(commands: number[][], emit: (x: number, y: number, move?: boolean) => void, precision = 0.0002) {
    let x = 0,
        y = 0;
    for (const command of commands) {
        const [kind, a, b, rx, ry, start, sweep] = command;
        const endX = command[command.length - 2],
            endY = command[command.length - 1];
        if (kind === 2) {
            const rotation = command.length === 10 ? (command[7] * Math.PI) / 180 : 0;
            const cos = Math.cos(rotation),
                sin = Math.sin(rotation);
            const count = Math.ceil(((Math.abs(sweep) * Math.PI) / 180) * Math.sqrt(Math.max(rx, ry) / (8 * precision)));
            for (let i = 1; i < count; i++) {
                const angle = ((start + (sweep * i) / count) * Math.PI) / 180;
                const u = rx * Math.cos(angle),
                    v = ry * Math.sin(angle);
                emit(a + u * cos - v * sin, b + u * sin + v * cos);
            }
        } else if (kind === 3) {
            const count = Math.ceil(Math.sqrt(Math.hypot(x - 2 * a + endX, y - 2 * b + endY) / (4 * precision)));
            for (let i = 1; i < count; i++) {
                const u = i / count,
                    v = 1 - u;
                emit(v * v * x + 2 * u * v * a + u * u * endX, v * v * y + 2 * u * v * b + u * u * endY);
            }
        }
        emit(endX, endY, kind === 0);
        x = endX;
        y = endY;
    }
}

export function sectionPath(
    commands: number[][],
    moveX: (x: number) => number,
    moveY: (y: number) => number,
    joint?: (x: number, y: number, b: number) => number[],
    bleed = 0,
) {
    const path: string[] = [];
    traceSection(commands, (x, y, start) => {
        const [u, v] = joint ? joint(x, y, bleed) : [moveX(x), moveY(y)];
        const point = Number(u.toFixed(6)) + ' ' + Number(v.toFixed(6));
        // A corner collapses when the dust flap meets the lid.
        if (start || path[path.length - 1]?.slice(1) !== point) path.push((start ? 'M' : 'L') + point);
    });
    return path.join(' ');
}
