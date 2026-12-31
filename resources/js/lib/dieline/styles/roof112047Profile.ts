import type { BoxParams } from '@/types/design';
import { resized, type Zone, type Zones } from '../betweenSizes';
import { glueStep, snapNotch } from '../pacdoraSteps';
import { betweenGrades, type GradeRule } from '../betweenGrades';
import profiles from '../reference/roofing-cord-112047-editor.json';
import { dims } from './parts';

const steps: GradeRule = { glue: 0, breaks: [0.225, 1.35, 2.5], by: ['board', 'round', 'trim', 'half', 'relief', 'run', 'fine', 'thick', 'stand', 'drop'] };

export function roof112047Stock(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !p.flapSizes?.standard || !stock || stock.startsWith('corrugated-custom-')
        || p.style !== 'cord-gable' || p.construction !== 'folding'
        || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([key, value]) => !['standard', 'bleed'].includes(key) && value !== undefined)) return;
    const { L, W, D, t } = dims(p);
    const key = stock === 'corrugated-custom' && Math.abs(t - 1.5) > 1e-6 ? stock + '-' + Number(t.toFixed(6)) : stock;
    const row = Object.hasOwn(profiles, key) ? profiles[key as keyof typeof profiles] : undefined;
    const drawing = row && Math.abs(row.t - t) < 1e-6 ? row : betweenGrades(profiles, stock, t, steps);
    return drawing && inSize(drawing, L, W, D);
}

const roofBand = (W: number) => Math.min(15, Math.floor(W * 0.54 + 1e-6) / 2);

/** The sheet at another size than its own 70 × 50 × 60 mm. `bottom` places what the 3D closing adds to the drawing. */
function inSize(row: (typeof profiles)['white-350g'], L: number, W: number, D: number): typeof row & { place?: Zones } {
    const [dL, dW, dD] = [L - 70, W - 50, D - 60];
    if (Math.abs(dL) + Math.abs(dW) + Math.abs(dD) < 1e-6) return row;
    const half = dW / 2;
    const x: Zone[] = [
        [1, 12, glueStep(L + W) - 13], [14, 34, dL / 2], [62, 82, dL / 2], [84, 107, half], [109, 132, half],
        [134, 154, dL / 2], [182, 202, dL / 2], [204, 227, half], [229, 251, half],
    ];
    // The roof slopes are 0.8 of the width long, in whole millimetres (read at 57 and 64), and the gables between them 0.6 high.
    const slope = Math.round(0.8 * W) - 40;
    const band = roofBand(W) - roofBand(50);
    const foot: Zone[] = [[55, 112, dD], [115, 136, half], [139.5, 148, snapNotch(W) - snapNotch(50)]];
    const walls = { x, y: [[1, 13, band], [14, 53, slope], ...foot] as Zone[] };
    const gable = { x, y: [[-2, -1, band + slope - 0.6 * dW], [24, 53, 0.6 * dW], ...foot] as Zone[] };
    const gables = new Set([10, 12, 13, 14, 15, 16]);
    const slopes = new Set([13, 14, 16, 17]);
    return { ...resized(row, { faces: (i) => (gables.has(i) ? gable : walls), scores: (i) => (slopes.has(i) ? gable : walls) }, 0), place: walls };
}
