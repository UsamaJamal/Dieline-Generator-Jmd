import { polygonsToPath, pt } from '../geometry';

// Normalized 5 mm DXF contour. The first pair is the start, subsequent
// rows give line endpoints or a quadratic control point and endpoint.
// Sample before exporting since the DXF writer consumes straight segments.
export function flipTopBleed([start, ...edges]: number[][]) {
    const outline = [pt(start[0], start[1])];
    for (const [x, y, endX, endY] of edges) {
        if (endX === undefined) outline.push(pt(x, y));
        else {
            const a = outline[outline.length - 1];
            for (let i = 1; i <= 32; i++) {
                const t = i / 32,
                    u = 1 - t;
                outline.push(pt(u * u * a.x + 2 * u * t * x + t * t * endX, u * u * a.y + 2 * u * t * y + t * t * endY));
            }
        }
    }
    // Both measured contours end at the start. Let the closing edge join them.
    return polygonsToPath([outline.slice(0, -1)]);
}
