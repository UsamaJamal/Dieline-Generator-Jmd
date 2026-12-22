#!/usr/bin/env node
// Regression oracle for a privately held, published model-100010 supplier PDF.
// The PDF is not distributed with or embedded in the generated model.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = process.env.PARITY_REPO || fileURLToPath(new URL('../', import.meta.url));
const { build } = createRequire(join(root, 'package.json'))('esbuild');
const { compareDielineDxf } = await import(join(root, 'scripts/compare-dieline-dxf.mjs'));

const pdf = process.argv[2];
if (!pdf) {
    console.error('Usage: node scripts/compare-reverse-tuck-white-050.mjs /path/to/archived.pdf (requires Python 3 and PyMuPDF)');
    process.exit(2);
}
const hash = createHash('sha256').update(readFileSync(pdf)).digest('hex');
const sources = {
    b63d82cf0da91391d414324b9992c92d01ff7dfd7ec91a2a6432a86adaccd8dc: { name: 'Kartox KPW101', manufacture: [40.6, 40.6, 81.1], layers: [7, 8, 9] },
    fcf98f66894d425d997949c2aa72d193a2418cca1dc7944d58baa493226542ba: { name: 'Kartox KPW102', manufacture: [60.6, 60.6, 101.1], layers: [7, 8, 9] },
    c7dd013d7aa2d925ecafe9e2d7cdc866b858290008dfb74be29d07c29622ffd1: { name: 'Kartox KPW103', manufacture: [80.6, 80.6, 121.1], layers: [7, 8, 9] },
    cd3e7b29f94e6741eebc94d23d90046772034f330ee65eb4a27d6de5f874b100: { name: 'Kartox KPW104', manufacture: [50.6, 50.6, 51.1], layers: [7, 8, 9] },
    '23c14af462f2e9646e30eb52f62209d0cedd62f8ea50ed1ecbcc78e2c6435c2e': { name: 'Kartox KPW105', manufacture: [70.6, 70.6, 71.1], layers: [7, 8, 9] },
    c8a892f8b02e9745a22e21c3b31f14f4f4c9cf47d0cd8e00b27443579849eb22: { name: 'Kartox KPW106', manufacture: [90.6, 90.6, 91.1], layers: [7, 8, 9] },
    '8bc71e1b8ef1711b17e28e8213c03f0d68c5d67f075f725ed3740bf1b733e4c1': {
        name: 'Bol 100010',
        manufacture: [350, 103, 125],
        layers: [35, 48, ...Array.from({ length: 12 }, (_, i) => 36 + i)],
    },
};
const source = sources[hash];
if (!source) {
    console.error('The PDF does not match a measured 100010 white-paperboard source.');
    process.exit(2);
}
const reference = execFileSync(
    'python3',
    [
        '-c',
        `
import fitz, sys
page = fitz.open(sys.argv[1])[0]
p = [0,'SECTION',2,'HEADER',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
mm = 25.4/72
def add(k,a,b):
    if a != b:
        p.extend([0,'LINE',8,k,10,a.x*mm,20,-a.y*mm,30,0,11,b.x*mm,21,-b.y*mm,31,0])
drawings = page.get_drawings()
indices = list(map(int,sys.argv[2].split(',')))
structural = [drawings[indices[0]]['items'],drawings[indices[1]]['items'],
              [item for i in indices[2:] for item in drawings[i]['items']]]
assert list(map(len,structural)) == [50,87,12]
for k,layer in zip(('BLEED','CUT','FOLD'),structural):
    for atom in layer:
        if atom[0] == 'l':
            add(k,atom[1],atom[2])
        elif atom[0] == 'c':
            a,b,c,d = atom[1:]
            def cubic(t):
                return a*((1-t)**3) + b*(3*t*(1-t)**2) + c*(3*t*t*(1-t)) + d*(t**3)
            for j in range(44):
                add(k,cubic(j/44),cubic((j+1)/44))
        else:
            raise ValueError(atom[0])
p.extend([0,'ENDSEC',0,'EOF'])
print('\\n'.join(map(str,p)))
`,
        pdf,
        source.layers.join(','),
    ],
    { encoding: 'utf8' },
);

const {
    outputFiles: [bundle],
} = await build({
    stdin: {
        contents: `
            import { generateMeasuredReverseTuck2D, REVERSE_TUCK_WHITE_050_PROFILE } from './resources/js/lib/dieline/styles/reverseTuck100010';
            import { dielineToDxf } from './resources/js/lib/export/dxf';
            const [length,width,depth] = JSON.parse(process.argv[2]);
            const result = generateMeasuredReverseTuck2D({
                style: 'reverse-tuck', length,width,depth, thickness: .5, unit: 'mm', construction: 'folding',
            }, { profile: REVERSE_TUCK_WHITE_050_PROFILE, material: 'white-paperboard', sizeMode: 'manufacture' });
            if (!result) throw new Error('Profile rejected the measured record');
            console.log(dielineToDxf(result));
        `,
        loader: 'ts',
        resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
});
const comparisons = {};
for (const mode of ['manufacture']) {
    const exported = execFileSync(process.execPath, ['-', JSON.stringify(source[mode])], { input: bundle.text, encoding: 'utf8' });
    comparisons[mode] = compareDielineDxf(reference, exported, 0.02);
}
console.log(JSON.stringify({ source: source.name, comparisons }, null, 2));
if (Object.values(comparisons).some((result) => !Object.values(result.layers).every(({ status }) => status === 'sampled match')))
    process.exitCode = 1;
