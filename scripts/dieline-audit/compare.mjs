import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import writeExcelFile from 'write-excel-file/node';
const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = root + 'scripts/dieline-audit/results/188260/';
const data = JSON.parse(readFileSync(dir + 'capture.json'));
const readings = JSON.parse(readFileSync(new URL('chrome-live.json', import.meta.url)));
for (const [stock, thickness, w, h] of readings) {
    if (!data.rows.some((r) => r.stock === stock && r.size.join() === '300,120,161' && r.thickness === thickness))
        data.rows.push({ stock, thickness, size: [300, 120, 161], cut: [0, 0, w, h], manual: true });
}
const manual = JSON.parse(readFileSync(new URL('chrome-readings.json', import.meta.url)));
manual.readings.push(['white-210g', 0.27, 120, 120, 161, 374.96, 636.6], ['art-200g', 0.2, 120, 120, 161, 375.1, 636.7]);
for (const [stock, thickness, l, w, h, x, y] of manual.readings) {
    if (thickness && !data.rows.some((r) => r.stock === stock && r.size.join() === [l, w, h].join() && r.thickness === thickness))
        data.rows.push({ stock, thickness, size: [l, w, h], cut: [0, 0, x, y], manual: true });
}
const vite = await createServer({
    root,
    configFile: false,
    resolve: { alias: { '@': root + 'resources/js' } },
    server: { middlewareMode: true, hmr: false, watch: null },
});
try {
    const load = (file) => vite.ssrLoadModule('/resources/js/lib/dieline/' + file + '.ts');
    const { generateDieline, newBoxParams } = await load('index');
    const { catalogueMeasurement, drawingForMaterial } = await load('catalogueMeasurements');
    const { svgPathToPolylines } = await load('svgPath');
    const { bounds } = await load('geometry');
    const { resolveFlaps } = await load('flaps');
    const round = (n) => Math.round((n + 1e-8) * 100) / 100;
    const [length, width, depth] = data.sizes[0];
    const preset = newBoxParams(
        catalogueMeasurement({ style: data.style, construction: data.construction, length, width, depth, unit: 'mm', thickness: 0.5 }, data.slug)
            .params,
    );
    const assumptions = new Map(readings.map(([s, t]) => [s, t]));
    for (const { stock, disabled } of data.catalog) {
        if (disabled || !assumptions.has(stock)) continue;
        for (const size of [...data.sizes, ...(data.extra[stock] ?? [])]) {
            if (!data.rows.some((r) => r.stock === stock && r.size.join() === size.join()))
                data.rows.push({ stock, size, thickness: assumptions.get(stock), pending: true });
        }
    }
    let rows = [];
    for (const row of data.rows) {
        const [length, width, depth] = row.size;
        const params = drawingForMaterial({ ...preset, length, width, depth, thickness: row.thickness }, row.stock);
        const r = generateDieline(params);
        const b = bounds(svgPathToPolylines(r.bleedPath, { precise: true }).map((p) => p.pts));
        const [pw, ph] = row.cut?.slice(2).map(round) ?? [];
        const w = round(r.overallSize.width),
            h = round(r.overallSize.height);
        const { glue, tuck, dust } = resolveFlaps(params);
        rows.push({
            source: row.pending ? 'Local only' : row.manual ? 'Chrome labels' : 'Browser SVG',
            stock: row.stock,
            mm: row.thickness,
            length,
            width,
            depth,
            pw,
            ph,
            w,
            h,
            dW: row.pending ? undefined : round(w - pw),
            dH: row.pending ? undefined : round(h - ph),
            overall: row.pending ? 'Pending' : w === pw && h === ph ? 'Equal' : 'Different',
            glue,
            tuck: round(tuck),
            dust,
            refBleedW: row.bleed?.[2],
            refBleedH: row.bleed?.[3],
            localBleedW: row.pending ? undefined : round(b.width),
            localBleedH: row.pending ? undefined : round(b.height),
            refCreases: row.creases?.length,
            localCreases: r.creasePaths.length,
        });
    }
    if (!rows.length) throw Error('No measurements');
    const cols = Object.keys(rows[0]);
    writeFileSync(dir + 'comparison.csv', [cols.join(','), ...rows.map((x) => cols.map((k) => x[k]).join(','))].join('\n') + '\n');
    writeFileSync(dir + 'comparison.json', JSON.stringify(rows, null, 2));
    await writeExcelFile(
        [cols.map((value) => ({ value, fontWeight: 'bold' })), ...rows.map((r) => cols.map((k) => (r[k] === undefined ? null : { value: r[k] })))],
        { columns: cols.map(() => ({ width: 19 })), stickyRowsCount: 1 },
    ).toFile(dir + 'comparison.xlsx');
    const escape = (s) =>
        String(s ?? '—')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;');
    const table = rows.map((r) => '<tr class="' + r.overall + '">' + cols.map((k) => '<td>' + escape(r[k]) + '</td>').join('') + '</tr>').join('');
    const enabled = data.catalog.filter((x) => !x.disabled);
    const missing = enabled.map((x) => [
        x.stock,
        [...data.sizes, ...(data.extra[x.stock] ?? [])].filter(
            (size) => !data.rows.some((r) => !r.pending && !r.manual && r.stock === x.stock && r.size.join() === size.join()),
        ).length,
    ]);
    const html = `<!doctype html><meta charset="utf-8"><title>188260 · Dieline audit</title>
<style>body{font:15px system-ui;margin:3vw;color:#142739}h1{letter-spacing:-1px}table{border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:9px;white-space:nowrap;border-bottom:1px solid #ddd;text-align:right}th{background:#164e50;color:white;position:sticky;top:0}.Different{background:#fff1e6}.Equal{background:#e0f7ed}p{max-width:90ch;line-height:1.5}</style>
<h1>Square box with lid · 188260</h1><p>Manufacture dimensions in mm · ${enabled.length} enabled materials · ${rows.length} cases · ${rows.filter((x) => x.overall === 'Pending').length} local only · ${rows.filter((x) => x.overall === 'Different').length} overall differences.</p>
<p>pw / ph are Pacdora dimensions. w / h are local dimensions. Differences are local minus Pacdora. Equality applies to the overall dimensions rounded to 0.01 mm only. Bleed bounds and crease segment counts are diagnostic. Segments may be split differently. Full outlines and folding are unverified.</p>
<details open><summary>Pending automated cases by stock</summary><p>${escape(missing.map(([s, n]) => s + ' (' + n + ')').join(', '))}</p></details>
<details><summary>Disabled options</summary><p>${escape(
        data.catalog
            .filter((x) => x.disabled)
            .map((x) => x.label)
            .join(', '),
    )}</p></details>
<p><a href="comparison.xlsx">Excel</a> · <a href="comparison.csv">CSV</a> · <a href="capture.json">Live measurements</a></p>
<table><thead><tr>${cols.map((k) => '<th>' + k + '</th>').join('')}</tr></thead><tbody>${table}</tbody></table>`;
    writeFileSync(dir + 'index.html', html);
    console.log(rows.length, rows.filter((x) => x.overall === 'Equal').length, 'equal');
} finally {
    await vite.close();
}
