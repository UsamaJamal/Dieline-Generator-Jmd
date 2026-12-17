import { describe, expect, it } from 'vitest';
import { flapMarks } from '../../components/editor/flapAnnotations';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';

describe('open tray flap annotations', () => {
    it('shows all flap sizes and bleed together, and focuses the selected detail', () => {
        const params: BoxParams = { style: 'tray', length: 306, width: 201, depth: 51.5, thickness: 0.5, unit: 'mm', construction: 'corrugated' };
        const result = generateDieline(params);
        const all = flapMarks(result, params, 'outside', null);
        expect(all.map((mark) => [mark.key, mark.text])).toEqual(expect.arrayContaining([
            ['trayFlap', '80 mm'], ['trayRim', '3 mm'], ['trayInnerInset', '1 mm'], ['trayFoldOffset', '0.5 mm'], ['bleed', '5 mm'],
        ]));
        expect(flapMarks(result, params, 'outside', 'bleed').map((mark) => mark.key)).toEqual(['bleed']);
    });
});
