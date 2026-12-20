import type { MeasuredManufactureCase } from '@/lib/dieline/measuredManufactureTypes';
import { generateMeasured120036E15 } from './styles/self-lock-tray';

/**
 * Independent, native 120036 reference for one tuple only.
 * Presentation/opt-in and editor-route authorization belong to the measured pane.
 */
export const selfLockTrayManufactureProof = {
    slug: 'self-lock-tray',
    style: 'self-lock-tray',
    templateId: '120036',
    name: 'Self-Locking Tray',
    dimensionsMm: [300, 200, 60],
    materialLabel: 'E-flute',
    thicknessMm: 1.5,
    getEvidence: () => {
        const measured = generateMeasured120036E15(
            {
                style: 'self-lock-tray',
                construction: 'folding',
                unit: 'mm',
                length: 300,
                width: 200,
                depth: 60,
                thickness: 1.5,
            },
            { templateId: '120036', sizeMode: 'manufacture', material: 'corrugated-e' },
        );
        // Proof pane intentionally offers native CUT/FOLD/BLEED only.
        return measured ? { ...measured, safePath: '' } : undefined;
    },
} satisfies MeasuredManufactureCase;
