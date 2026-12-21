import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { freshDrawerBoxFactoryParams } from './drawerEditorFactory';
import { generateDieline, newBoxParams } from './index';

const catalog: BoxParams = { style:'drawer', construction:'folding', unit:'mm', length:150, width:100, depth:50, thickness:.5 };
describe('Pacdora 128030 fresh Drawer Box defaults', () => {
    it('preserves the exact decimals through the editor creation and dieline paths', () => {
        const next = freshDrawerBoxFactoryParams(catalog,'drawer-box','drawer-box',true)!;
        const p = newBoxParams(next);
        expect(p).toEqual({ ...catalog, length:201.6, width:101.6, depth:50.6 });
        const panel = generateDieline(p).panels.find(panel => panel.id === 'drawer-base')!;
        const span = (axis: 'x' | 'y') => Math.max(...panel.polygon.map(pt => pt[axis])) - Math.min(...panel.polygon.map(pt => pt[axis]));
        expect(span('x')).toBeCloseTo(201.6, 6);
        expect(span('y')).toBeCloseTo(101.6, 6);
        expect(catalog.length).toBe(150);
    });
    it('does not apply without the eligible route and catalog identity', () => {
        expect(freshDrawerBoxFactoryParams(catalog,'drawer-box','drawer-box',false)).toBeUndefined();
        expect(freshDrawerBoxFactoryParams(catalog,'drawer-gift-box','drawer-gift-box',true)).toBeUndefined();
        expect(freshDrawerBoxFactoryParams(catalog,'drawer-box','other',true)).toBeUndefined();
        expect(freshDrawerBoxFactoryParams({...catalog,style:'rigid-drawer'},'drawer-box','drawer-box',true)).toBeUndefined();
    });
});
