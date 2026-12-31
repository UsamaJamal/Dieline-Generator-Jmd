import { party112030Profile } from '@/lib/dieline/styles/party112030Editor';
import { bounds, fromMm, round, toMm, type FlapGroupKey } from '@/lib/dieline';
import type { BoxParams, DielineResult, Pt } from '@/types/design';
import type { BoxSide } from '@/store/useEditorStore';
import type { FlapMark } from './flapAnnotations';

type Key = 'glue' | 'gableGT' | 'rscMain' | 'gableK3' | 'gableMR' | 'gableBR' | 'gableRY' | 'rscSide' | 'bleed';
type Detail = { key: Key; label: string; value: number; unit: 'mm' | 'in' | '°'; reference?: boolean; children?: Detail[] };

export function partyDetails(params: BoxParams): Detail[] {
    const width = toMm(params.width, params.unit);
    const length = toMm(params.length, params.unit);
    const t = toMm(params.thickness, params.unit);
    const profile = party112030Profile(params);
    // Parametric values must be the ones the generator draws at changed
    // sizes/caliper, not the 160 mm seed: glue tiers by L (sweep 2026-12-30),
    // closure notch max(2, 2t + 0.5) capped by the wall, bottom relief inset
    // 0.5 up to 1 mm then max(1, t - 1), bleed by stock (paper 3 / flute 5).
    const glue = length <= 60 ? 13 : length <= 120 ? 16 : length <= 160 ? 25 : length <= 200 ? 35 : 45;
    const slot = profile ? profile.scores[13][0] - profile.scores[12][2]
        : 2 * Math.min(Math.max(Math.min(1, width * .01), t + .25), width * .05);
    const bleed = params.flapSizes?.bleed === undefined
        ? profile?.bleedMm ?? (params.measuredEditorStock ? (params.measuredEditorStock.startsWith('corrugated-') ? 5 : 3) : t > 0.8 ? 5 : 3)
        : toMm(params.flapSizes.bleed, params.unit);
    const field = (key: Key, label: string, value: number, children?: Detail[]): Detail => ({ key, label, value: round(fromMm(value, params.unit), params.unit === 'in' ? 4 : 2), unit: params.unit, reference: true, children });
    return [
        field('glue', 'Glue flap', glue, [{ key: 'gableGT', label: 'GT', value: 15, unit: '°', reference: true }]),
        field('rscMain', 'Snap-lock bottom', Math.min(width * .265, width * 32 / 160), [field('gableK3', 'K3', width * 21 / 160), field('gableMR', 'MR', width * 8 / 160), field('gableBR', 'BR', profile?.rootRadius ?? (t <= 1 ? .5 : Math.max(1, t - 1))), field('gableRY', 'RY', profile?.rootSink ?? .3)]),
        field('rscSide', 'Closure notch width', slot),
        field('bleed', 'Bleed', bleed),
    ];
}

export function partyMarks(result: DielineResult, params: BoxParams, side: BoxSide, focus: FlapGroupKey | null, groups: FlapGroupKey[]): FlapMark[] {
    const find = (id: string) => result.panels.find(p => p.id === id);
    const glue = find('glue'), back = find('bottom-back'), sideFlap = find('bottom-side-1'), wall = find('side-1'), heart = find('party-heart-0');
    if (!glue || !back || !sideFlap || !wall || !heart) return [];
    const g = bounds([glue.polygon]), b = bounds([back.polygon]), s = bounds([sideFlap.polygon]), w = bounds([wall.polygon]);
    const f = Math.max(6, Math.max(result.overallSize.width, result.overallSize.height) * .029);
    const flip = (p: Pt): Pt => ({ x: side === 'inside' ? result.overallSize.width - p.x : p.x, y: p.y });
    const mid = (a: number, b: number) => (a + b) / 2;
    const line = (key: Key, at: Pt, a: Pt, b: Pt): FlapMark => ({ key, text: '', at: flip(at), line: { a: flip(a), b: flip(b) } });
    const lead = (key: Key, at: Pt, to: Pt): FlapMark => ({ key, text: '', at: flip(at), to: flip(to) });
    const step = toMm(params.width, params.unit) * 21 / 160;
    const glueTip = glue.polygon.filter(p => Math.abs(p.x - g.minX) < .01).sort((a, b) => a.y - b.y)[0] ?? glue.polygon[0];
    const slit = heart.slits?.[0];
    const profile = party112030Profile(params);
    const slotPoint = profile
        ? { x: mid(profile.scores[12][2], profile.scores[13][0]), y: profile.scores[12][1] - profile.apexY }
        : slit ? { x: mid(slit.a.x, slit.b.x), y: mid(slit.a.y, slit.b.y) } : { x: mid(b.minX, b.maxX), y: w.minY };
    const marks: Record<Key, FlapMark> = {
        glue: line('glue', { x: mid(g.minX, g.maxX), y: mid(g.minY, g.maxY) }, { x: g.minX, y: mid(g.minY, g.maxY) }, { x: g.maxX, y: mid(g.minY, g.maxY) }),
        gableGT: lead('gableGT', { x: g.minX - f * 1.4, y: glueTip.y - f }, glueTip),
        rscMain: line('rscMain', { x: mid(b.minX, b.maxX), y: b.maxY + f * 1.3 }, { x: mid(b.minX, b.maxX), y: b.maxY - Math.min(toMm(params.width, params.unit) * .265, toMm(params.width, params.unit) * 32 / 160) }, { x: mid(b.minX, b.maxX), y: b.maxY }),
        gableK3: line('gableK3', { x: s.maxX - f * 1.4, y: s.maxY + f * 1.3 }, { x: s.maxX - f, y: s.maxY - step }, { x: s.maxX - f, y: s.maxY }),
        gableMR: lead('gableMR', { x: mid(b.minX, b.maxX) + f * 2, y: b.maxY + f * 2.8 }, { x: mid(b.minX, b.maxX), y: b.maxY }),
        gableBR: lead('gableBR', { x: w.maxX - f * 1.7, y: w.maxY - f * 1.5 }, { x: w.maxX, y: w.maxY }),
        gableRY: lead('gableRY', { x: w.maxX + f * 1.7, y: w.maxY + f * 1.5 }, { x: w.maxX, y: w.maxY }),
        rscSide: lead('rscSide', { x: slotPoint.x + f * 2, y: slotPoint.y }, slotPoint),
        bleed: lead('bleed', { x: g.minX - f * 2, y: mid(g.minY, g.maxY) }, { x: g.minX - (result.bleed ?? 3), y: mid(g.minY, g.maxY) }),
    };
    const details = partyDetails(params);
    const open = details.filter(d => groups.includes(d.key));
    const shown = open.length ? open.flatMap(d => [d, ...(d.children ?? [])]) : focus ? details.flatMap(d => [d, ...(d.children ?? [])]).filter(d => d.key === focus) : details;
    return shown.map(d => ({ ...marks[d.key], text: `${d.value} ${d.unit}` }));
}
