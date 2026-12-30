import fs from 'node:fs';
import DxfParser from 'dxf-parser';

const files = {
    360150: 'luxury-gifts-360150',
    360012: 'surprise-gift-360012',
};
for (const [id, filename] of Object.entries(files)) {
    const doc = new DxfParser().parseSync(fs.readFileSync(`resources/js/fixtures/dielines/${filename}.dxf`, 'utf8'));
    if (doc.header.$INSUNITS !== 4) throw new Error(`${filename} is not in millimetres`);
    const sheets = {};
    for (const [name, block] of Object.entries(doc.blocks)) {
        if (!block.entities?.length || name.startsWith('*')) continue;
        const sheet = sheets[name] = { cuts: [], folds: [], bleeds: [] };
        for (const entity of block.entities) {
            let vertices;
            if (entity.type === 'LINE') vertices = entity.vertices;
            else if (entity.type === 'ARC') {
                const sweep = (entity.endAngle - entity.startAngle + 2 * Math.PI) % (2 * Math.PI);
                const count = Math.max(8, Math.ceil(entity.radius * sweep / 0.1));
                vertices = Array.from({ length: count + 1 }, (_, i) => {
                    const a = entity.startAngle + sweep * i / count;
                    return { x: entity.center.x + entity.radius * Math.cos(a), y: entity.center.y + entity.radius * Math.sin(a) };
                });
            } else throw new Error(`Unsupported entity ${entity.type} in ${filename}`);
            if (!sheet[entity.layer]) throw new Error(`Unsupported layer ${entity.layer}`);
            sheet[entity.layer].push(vertices.map(({ x, y }) => [x, -y]));
        }
    }
    fs.writeFileSync(`resources/js/lib/dieline/reference/rigid-${id}.json`, JSON.stringify(sheets) + '\n');
    console.log(id, Object.keys(sheets).length);
}
