import { measuredMailerProof } from '@/lib/dieline/mailer150010Proof';
import { downloadText } from '@/lib/export/download';
import { dielineToDxf } from '@/lib/export/dxf';
import { useEditorStore } from '@/store/useEditorStore';
import { useMemo } from 'react';

/** A flat reference proof only. The artwork canvas, print PDF and 3D still use the normal dieline. */
export default function MeasuredMailerProof() {
    const source = useEditorStore((state) => state.design.source);
    const material = useEditorStore((state) => state.design.material);
    const sheet = useMemo(() => measuredMailerProof(source, material), [source, material]);
    if (!sheet) return null;
    const { width, height } = sheet.overallSize;

    return (
        <details className="rounded-xl border border-slate-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold">Measured 2D reference</summary>
            <p className="mt-2 text-xs text-slate-700">
                Standard Mailer 150010 · Inside 315 × 202 × 62 mm · B flute 3 mm.
                Flat cut size: {width} × {height} mm. Reference only, without artwork or 3D.
            </p>
            <svg className="mt-3 block w-full" role="img" aria-label="Measured cut, crease and bleed"
                viewBox={`-8 -8 ${width + 16} ${height + 16}`} fill="none">
                <path data-layer="cut" d={sheet.cutPath} stroke="#111827" strokeWidth="1.6" />
                {sheet.creasePaths.map((path, index) => (
                    <path key={index} data-layer="crease" d={path} stroke="#2563eb" strokeWidth="1.6" strokeDasharray="6 4" />
                ))}
                <path data-layer="bleed" d={sheet.bleedPath} stroke="#be185d" strokeWidth="1.6" strokeDasharray="3 4" />
            </svg>
            <p className="mt-2 text-xs text-slate-700">Cut: solid black. Crease: dashed blue. Bleed: short-dashed pink.</p>
            <button type="button"
                className="mt-2 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold"
                onClick={() => downloadText('mailer-150010-inside-b3-measured-reference.dxf', dielineToDxf(sheet))}>
                Download measured reference DXF
            </button>
        </details>
    );
}
