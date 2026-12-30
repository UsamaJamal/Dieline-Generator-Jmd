import fs from 'node:fs';
import DxfParser from 'dxf-parser';

const doc = new DxfParser().parseSync(fs.readFileSync('resources/js/fixtures/dielines/double-door-362030.dxf', 'utf8'));
const prefix = 'BoutiqueboxSplitDrawer';
const parts = ['GreyboardA', 'LeftGreyboard', 'LeftFacepaper', 'GreyboardB', 'RightGreyboard', 'RightFacepaper', 'MainGreyboard', 'MainFacepaper'];
const partsData = parts.map(name => {
    const layers = { cuts: [], folds: [], bleeds: [] };
    for (const entity of doc.blocks[prefix + name].entities) {
        const points = entity.type === 'LINE' ? entity.vertices : Array.from({ length: 65 }, (_, i) => {
            if (entity.type !== 'ARC') throw new Error(entity.type);
            const sweep = (entity.endAngle - entity.startAngle + 2 * Math.PI) % (2 * Math.PI);
            const angle = entity.startAngle + sweep * i / 64;
            return { x: entity.center.x + entity.radius * Math.cos(angle), y: entity.center.y + entity.radius * Math.sin(angle) };
        });
        layers[entity.layer].push(points.map(({ x, y }) => [x, -y]));
    }
    return layers;
});
fs.writeFileSync('resources/js/lib/dieline/reference/rigid-362030.json', JSON.stringify(partsData) + '\n');
