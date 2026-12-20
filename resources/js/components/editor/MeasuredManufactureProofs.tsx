import { manufactureCasesForSource } from '@/lib/dieline/measuredManufactureCases';
import type { MeasuredManufactureCase } from '@/lib/dieline/measuredManufactureTypes';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import { downloadText } from '@/lib/export/download';
import { dielineToDxf } from '@/lib/export/dxf';
import { useEditorStore } from '@/store/useEditorStore';
import type { DielineResult } from '@/types/design';
import { useId, useState } from 'react';

function proofViewBox(sheet: DielineResult): string {
    const paths = [sheet.cutPath, ...sheet.creasePaths, sheet.bleedPath];
    let x0 = 0, y0 = 0, x1 = sheet.overallSize.width, y1 = sheet.overallSize.height;
    for (const path of paths) {
        for (const { pts } of svgPathToPolylines(path)) {
            for (const { x, y } of pts) {
                x0 = Math.min(x0, x); y0 = Math.min(y0, y);
                x1 = Math.max(x1, x); y1 = Math.max(y1, y);
            }
        }
    }
    return [x0 - 5, y0 - 5, x1 - x0 + 10, y1 - y0 + 10].join(' ');
}

function ManufactureCase({ reference }: { reference: MeasuredManufactureCase }) {
    const [open, setOpen] = useState(false);
    const [sheet, setSheet] = useState<DielineResult>();
    const [unavailable, setUnavailable] = useState(false);
    const id = useId();
    const caseName = `${reference.name} ${reference.templateId}`;
    const stock = reference.materialLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const exportName = `${reference.slug}-${reference.templateId}-manufacture-${reference.dimensionsMm.join('x')}-${stock}-${reference.thicknessMm}mm-reference.dxf`;
    function toggle() {
        if (!open && !sheet && !unavailable) {
            try {
                const proof = reference.getEvidence();
                if (!proof?.dxfBleed || !proof.cutPath || !proof.creasePaths.length || !proof.bleedPath
                    || ![proof.overallSize.width, proof.overallSize.height].every((size) => Number.isFinite(size) && size > 0)) {
                    setUnavailable(true);
                } else {
                    setSheet(proof);
                }
            } catch {
                setUnavailable(true);
            }
        }
        setOpen(!open);
    }

    return (
        <section className="rounded-lg border border-slate-200 p-3 text-sm">
            <p className="font-semibold text-slate-900">{caseName}</p>
            <p className="mt-1 text-xs text-slate-700">
                Manufacture {reference.dimensionsMm.join(' × ')} mm · {reference.materialLabel} · {reference.thicknessMm.toFixed(2)} mm
            </p>
            <button type="button" className="mt-2 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold"
                aria-expanded={open} aria-controls={id} onClick={toggle}>
                {open ? 'Close Manufacture proof' : 'Open Manufacture proof'}
            </button>
            <div id={id} hidden={!open}>
                    {open && (unavailable ? <p role="status" className="mt-2 text-xs text-slate-700">This reference proof is unavailable.</p> : sheet && (
                        <>
                            <p className="mt-2 text-xs text-slate-700">
                                Flat cut size: {sheet.overallSize.width} × {sheet.overallSize.height} mm.
                                This fixed reference does not use your Inside inputs or change your design.
                            </p>
                            <svg className="mt-3 block w-full" role="img" aria-label={`Measured Manufacture cut, crease and bleed for ${caseName}`}
                                viewBox={proofViewBox(sheet)} fill="none">
                                <path data-layer="cut" d={sheet.cutPath} stroke="#111827" strokeWidth="1.6" />
                                {sheet.creasePaths.map((path, index) => (
                                    <path key={index} data-layer="crease" d={path} stroke="#2563eb" strokeWidth="1.6" strokeDasharray="6 4" />
                                ))}
                                <path data-layer="bleed" d={sheet.bleedPath} stroke="#be185d" strokeWidth="1.6" strokeDasharray="3 4" />
                            </svg>
                            <p className="mt-2 text-xs text-slate-700">Cut: solid black. Crease: dashed blue. Bleed: short-dashed pink.</p>
                            <button type="button" className="mt-2 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold"
                                onClick={() => downloadText(exportName, dielineToDxf(sheet))}>
                                Download Manufacture reference DXF
                            </button>
                        </>
                    ))}
            </div>
        </section>
    );
}

/** Reference-only proofs, rendered outside ordinary artwork, exports, and 3D. */
export default function MeasuredManufactureProofs() {
    const source = useEditorStore((state) => state.design.source);
    const designId = useEditorStore((state) => state.designMeta.id);
    const cases = manufactureCasesForSource(source, typeof window === 'undefined' ? undefined : window.location.pathname, designId);
    if (!cases.length) return null;
    return (
        <aside aria-label="Measured Manufacture references" className="grid gap-3 border-t border-slate-200 py-4">
            <h3 className="text-sm font-semibold">Measured Manufacture references</h3>
            {cases.map((reference) => (
                <ManufactureCase key={`${reference.templateId}:${reference.dimensionsMm.join(':')}:${reference.materialLabel}:${reference.thicknessMm}`}
                    reference={reference} />
            ))}
        </aside>
    );
}
