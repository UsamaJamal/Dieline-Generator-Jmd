import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { facePolygon, measuredLayers, netSegments, type MeasuredNet } from '../measuredNet';
import mailer from '../reference/net-151030.json';
import mailer2 from '../reference/net-151030-alternate.json';
import rotary from '../reference/net-150233.json';
import rotary2 from '../reference/net-150233-alternate.json';
import roof from '../reference/net-112370.json';
import roof2 from '../reference/net-112370-alternate.json';
import snap from '../reference/net-102012.json';
import snapPaper from '../reference/net-102012-alternate.json';
import { dims } from './parts';

type Move = (x: number, y: number) => Pt;

// Move the dies on opposite sides of an uninterrupted straight web.
// Preserve radii, flags and angles. Bleed uses its own coordinate origin.
function moveTools(net: MeasuredNet, move: Move, bleed: number): MeasuredNet {
    const path = (s: string, pad = 0) => s.replace(/([MLQA])([^MLQAZ]+)/g, (_, command: string, args: string) => {
        const values = args.trim().split(/\s+/).map(Number);
        for (let i = command === 'A' ? 5 : 0; i < values.length; i += 2) {
            const p = move(values[i] - pad, values[i + 1] - pad);
            values[i] = p.x + pad;
            values[i + 1] = p.y + pad;
        }
        return command + values.join(' ') + ' ';
    });
    return {
        cut: path(net.cut), holes: net.holes.map(s => path(s)), bleed: path(net.bleed, bleed),
        faces: Object.fromEntries(Object.entries(net.faces).map(([id, s]) => [id, path(s)])),
        folds: netSegments(net).map(({ key, a, b }) => {
            const p = move(a.x, a.y), q = move(b.x, b.y);
            return [key, p.x, p.y, q.x, q.y];
        }),
    };
}

function flatPanels(net: MeasuredNet): Panel[] {
    const panels = new Map<string, Panel>();
    const links = netSegments(net).map(({ key, a, b }) => ({ ids: key.split('_'), hinge: { a, b } }));
    function visit(id: string, parentId?: string, hinge?: Panel['hinge']) {
        if (!net.faces[id] || panels.has(id)) return;
        panels.set(id, { id, name: id, polygon: facePolygon(net.faces[id]), side: 'outside',
            parentId, hinge, foldAngle: 0 });
        for (const edge of links) {
            const [from, to] = edge.ids;
            if (from === id && to) visit(to, id, edge.hinge);
            else if (to === id) visit(from, id, edge.hinge);
        }
    }
    visit(net.faces.B ? 'B' : 'H');
    for (const key of Object.keys(net.faces)) visit(key);
    return [...panels.values()];
}

const size = (length: number, width: number, depth: number) => ({ length, width, depth });

/** Use measured profiles only on the stock and drawing axes they describe.
 * Unmeasured stock or flap combinations retain the existing style generator. */
export function generateCatalogueNet(params: BoxParams, material?: string): DielineResult | undefined {
    if (params.flapSizes) return;
    const { L, W, D, t } = dims(params);
    const paper = params.catalogueNet === 102012;
    if (material && (paper ? material.startsWith('corrugated-') : /^(white|kraft|art)-/.test(material))) return;
    if (paper ? t !== 0.5 && t !== 0.27 : t !== 1.5 && t !== 2) return;
    const bleed = paper ? 3 : 5;
    const draw = (net: MeasuredNet, move?: Move, inner?: ReturnType<typeof size>, outer?: ReturnType<typeof size>) => {
        const shape = move ? moveTools(net, move, bleed) : net;
        const layers = measuredLayers(shape, flatPanels(shape), bleed);
        if (!inner || !outer) return layers;
        return { ...layers, sizes: { inner, outer, knife: size(L, W, D), foldOffset: resolveFlaps(params).foldOffset } };
    };
    switch (params.catalogueNet) {
        case 151030: {
            if (params.style !== 'mailer' || W !== 204.5 || D !== 102) return;
            const net = t === 2 ? mailer2 : mailer;
            const dx = L - 309;
            if (dx) return draw(net, (x, y) => ({ x: x > 310 ? x + dx : x, y }));
            return t === 2 ? draw(net, undefined, size(297, 198.5, 100), size(311, 206.5, 104))
                : draw(net, undefined, size(300, 200, 100), size(310, 205.5, 103));
        }
        case 150233: {
            if (params.style !== 'flip-top-gift' || L !== 300 || W !== 200 || D !== 50) return;
            return draw(t === 2 ? rotary2 : rotary);
        }
        case 112370: {
            if (params.style !== 'tuck-roof-type' || L !== 302 || W !== 122) return;
            const net = t === 2 ? roof2 : roof;
            if (D !== 203.5) return draw(net, (x, y) => ({ x, y: y > 125 + 203.5 / 2 ? y + D - 203.5 : y }));
            return draw(net, undefined, size(300, 120, 201.5), t === 2 ? size(304, 124, 207.5) : size(303, 123, 206));
        }
        case 102012: {
            if (params.style !== 'double-snap-lock' || L !== 120.6 || W !== 60.6) return;
            const net = t === 0.5 ? snap : snapPaper;
            if (D !== 161.1) return draw(net, (x, y) => ({ x, y: y > 74.85 + 161.1 / 2 ? y + D - 161.1 : y }));
            return t === 0.5 ? draw(net, undefined, size(120, 60, 160), size(121, 61, 162)) : draw(net);
        }
    }
}
