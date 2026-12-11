import { it, expect } from 'vitest';
import { generateDieline, panelLetters } from './index';
it('aligns the locking slots and E cut with the base and back creases', () => {
 const r = generateDieline({ style: 'self-lock-tray', length: 300, width: 200, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding' });
 const base = r.panels.find((p) => p.id === 'base')!;
 const flap = r.panels.find((p) => p.id === 'corner-back-left')!;
 const back = r.panels.find((p) => p.id === 'back')!;
 expect(panelLetters(r.panels).get(flap.id)).toBe('e');
 expect(flap.hinge!.a.x).toBe(back.hinge!.a.x);
 expect(flap.polygon.some((p) => p.x === back.hinge!.a.x && p.y < back.hinge!.a.y)).toBe(true);
 expect(flap.polygon.length).toBe(5);
 const minX = Math.min(...base.polygon.map((p) => p.x)), maxX = Math.max(...base.polygon.map((p) => p.x));
 const minY = Math.min(...base.polygon.map((p) => p.y)), maxY = Math.max(...base.polygon.map((p) => p.y));
 expect(base.holes).toHaveLength(10);
 for (const hole of base.holes!) {
   const touches = hole.some((p) => Math.abs(p.x - minX) < 0.001 || Math.abs(p.x - maxX) < 0.001 || Math.abs(p.y - minY) < 0.001 || Math.abs(p.y - maxY) < 0.001);
   expect(touches).toBe(true);
 }
});
