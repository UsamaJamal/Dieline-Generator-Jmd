// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, BoxStyle } from '@/types/design';
import { BoxBasics } from './BoxSettings';

function Basics() {
    const source = useEditorStore((s) => s.design.source);
    return <BoxBasics params={source.kind === 'parametric' ? source.params : null} errors={[]} />;
}

const EXTRA = ['Choose board', 'Choose wrap paper', 'Chipboard', 'Turn-in', 'Clearance', 'Rigid construction'];

function show(style: string, run: (host: HTMLElement) => void) {
    const store = useEditorStore.getState();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    try {
        const params = { style: style as BoxStyle, construction: 'rigid', unit: 'mm', length: 184, width: 104, depth: 42, thickness: 2, rigid: { boardThickness: 2, turnIn: 15 } } as BoxParams;
        store.loadDesign({ ...store.design, source: { kind: 'parametric', params } });
        act(() => root.render(<Basics />));
        run(host);
    } finally {
        act(() => root.unmount());
        host.remove();
        vi.unstubAllGlobals();
    }
}

const stored = () => {
    const source = useEditorStore.getState().design.source;
    return source.kind === 'parametric' ? source.params : null;
};

it.each(['rigid-jewelry', 'rigid-jewelry-drawer', 'rigid-jewelry-gift', 'rigid-flip-magnetic', 'rigid-lined-lid'])('%s shows only the custom thickness, as Pacdora does', (style) =>
    show(style, (host) => {
        for (const extra of EXTRA) expect(host.textContent).not.toContain(extra);
        expect(host.textContent).toContain('Custom thickness');
        expect(host.textContent).toContain('(0.5~4mm)');
        act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Thicker"]')!.click());
        // The size typed stays; the board is what changes.
        expect(stored()).toMatchObject({ length: 184, width: 104, depth: 42, thickness: 2.1, rigid: { boardThickness: 2.1 } });
    }));

it('keeps the other rigid boxes as they were', () =>
    show('rigid-book', (host) => {
        for (const title of ['Choose board', 'Choose wrap paper', 'Rigid construction']) expect(host.textContent).toContain(title);
    }));
