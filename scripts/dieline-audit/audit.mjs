import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const config = JSON.parse(readFileSync('188260.json'));
const folder = 'results/' + config.id;
mkdirSync(folder, { recursive: true });
const path = folder + '/capture.json';
const data =
    process.argv.includes('--resume') && existsSync(path)
        ? JSON.parse(readFileSync(path))
        : { ...config, unit: 'mm', mode: 'Manufacture dimensions', rows: [], errors: [] };
if (data.id !== config.id || data.url !== config.url || data.unit !== 'mm' || data.mode !== 'Manufacture dimensions')
    throw Error('Unexpected capture');
Object.assign(data, config);
data.errors = [];
function save() {
    writeFileSync(path + '.tmp', JSON.stringify(data, null, 2));
    renameSync(path + '.tmp', path);
}
const login = process.argv.includes('--login');
const browser = await chromium.launchPersistentContext(homedir() + '/.dieline-audit-chrome', {
    channel: 'chrome',
    headless: !(login || process.argv.includes('--visible')),
    viewport: { width: 1600, height: 1000 },
    locale: 'en-GB',
});
const p = browser.pages()[0] ?? (await browser.newPage());
const value = p.locator('.tree-select-value .material-tree-item:visible').first();
const fields = p.locator('input.number-input-box:visible');
const options = p.locator('.tree-item .material-tree-item:visible');
const wait = (ms) => p.waitForTimeout(ms);
const text = (s) => p.getByText(s, { exact: true }).first();
const selected = async () => (await value.innerText()).trim();
const numbers = () => fields.evaluateAll((xs) => xs.map((x) => Number(x.value)));
async function openGroup(group) {
    if (!(await options.count())) await value.click();
    await text(group).hover();
    await wait(450);
    return options.evaluateAll((xs) => xs.map((x) => ({ label: x.textContent.trim(), disabled: x.parentElement.classList.contains('disabled') })));
}
async function set(i, n) {
    if ((await numbers())[i] === n) return;
    const f = fields.nth(i);
    await f.fill(String(n));
    await f.press('Tab');
    await wait(800);
    await p.waitForFunction(() => !document.querySelector('input.number-input-box').disabled);
}
async function measure(size, stock, label) {
    for (let i = 0; i < 3; i++) await set(i, size[i]);
    if (await text('Log in to save').isVisible()) throw Error('Sign in required');

    const expected = [...size].sort((a, b) => a - b).join(',');
    await p.waitForFunction(
        (expected) =>
            [...document.querySelectorAll('svg text')]
                .map((x) => x.textContent)
                .filter((x) => x.endsWith(' mm'))
                .slice(0, 3)
                .map(parseFloat)
                .sort((a, b) => a - b)
                .join(',') === expected,
        expected,
        { timeout: 8000 },
    );
    const sample = () =>
        p
            .locator('svg:has(path[stroke="#2028b0"])')
            .first()
            .evaluate((svg) => {
                const box = (x) => {
                    const { x: a, y: b, width, height } = x.getBBox();
                    return [a, b, width, height].map((v) => +v.toFixed(5));
                };
                return {
                    cutPath: svg.querySelector('path[stroke="#2028b0"]').getAttribute('d'),
                    bleedPath: svg.querySelector('path[stroke="#46ba00"]').getAttribute('d'),
                    cut: box(svg.querySelector('path[stroke="#2028b0"]')),
                    bleed: box(svg.querySelector('path[stroke="#46ba00"]')),
                    creases: [...svg.querySelectorAll('line[stroke="#fa0000"]')].map((x) => ['x1', 'y1', 'x2', 'y2'].map((k) => +x.getAttribute(k))),
                    panels: Object.fromEntries([...svg.querySelectorAll('path[id^="knifeFace_"]')].map((x) => [x.id, box(x)])),
                };
            });
    await p.waitForFunction(() => !document.querySelector('input.number-input-box')?.disabled);
    const geometry = await sample();
    await wait(350);
    const inputs = await numbers();
    if (
        (await selected()) !== label ||
        inputs.slice(0, 3).join() != size.join() ||
        !inputs[3] ||
        (await fields.first().isDisabled()) ||
        !(await text(data.mode).isVisible()) ||
        !geometry.creases.length ||
        JSON.stringify(geometry) !== JSON.stringify(await sample())
    )
        throw Error('Selection or drawing not stable ' + JSON.stringify(inputs));
    const fixed = data.catalog.find((x) => x.stock === stock).label.match(/\(([\d.]+)mm\)/);
    if (fixed && Number(fixed[1]) !== inputs[3]) throw Error('Unexpected caliper');
    const row = { time: new Date().toISOString(), stock, label, size, thickness: inputs[3], ...geometry };
    data.rows.push(row);
    save();
    console.log(stock, size.join('x'), inputs[3], geometry.cut.slice(2));
}
try {
    await p.goto(config.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForSelector('svg text', { timeout: 60000 });
    if (!(await p.locator('svg text').first().textContent()).includes('mm')) await text('mm').click();
    await text(data.mode).waitFor();
    if (login) {
        await wait(1500);
        await fields.first().fill('300');
        await fields.first().press('Tab');
        await wait(2500);
        if (await text('Log in to save').isVisible()) {
            console.log('Waiting for manual sign in');
            await text('Log in to save').waitFor({ state: 'hidden', timeout: 900000 });
            await p.waitForFunction(() => [...document.querySelectorAll('svg text')].filter((x) => x.textContent.endsWith(' mm')).length >= 5, null, {
                timeout: 900000,
            });
            await p.goto(config.url, { waitUntil: 'domcontentloaded' });
            await p.waitForSelector('svg text', { timeout: 60000 });
            if (!(await p.locator('svg text').first().textContent()).includes('mm')) await text('mm').click();
            await text(data.mode).waitFor();
        }
    }
    await wait(1000);
    data.catalog = [];
    for (const group of config.groups) {
        const entries = await openGroup(group);
        if (!entries.length) throw Error('Empty group ' + group);
        for (const entry of entries) {
            const label = entry.label.split('(')[0].trim();
            const family = group.split(' ')[0].toLowerCase();
            const grade = label.match(/^\d+g/)?.[0] ?? label.split('-')[0].toLowerCase();
            data.catalog.push({ ...entry, group, name: label, stock: family + '-' + (label.startsWith('Custom') ? 'custom' : grade) });
        }
    }
    save();
    await value.click();
    const current = await selected();
    for (const { group, stock, name, label, disabled } of [...data.catalog].sort((a, b) => Number(b.name === current) - Number(a.name === current))) {
        if (disabled) continue;
        const pending = [...config.sizes, ...(config.extra[stock] ?? [])].filter(
            (size) => !data.rows.some((r) => r.stock === stock && r.size.join() === size.join()),
        );
        if (!pending.length) continue;
        if ((await selected()) !== name) {
            await openGroup(group);
            const item = options.filter({ hasText: label });
            await item.click();
            await wait(2500);
            await p.waitForFunction(() => !document.querySelector('input.number-input-box').disabled);
            if (await text('Log in to save').isVisible()) throw Error('Sign in with npm start -- --login, then run --resume');
            await value.filter({ hasText: name }).waitFor({ timeout: 12000 });
            if ((await selected()) !== name)
                throw Error('Expected ' + name + ' got ' + (await selected()) + ' ' + (await p.locator('body').innerText()).slice(0, 320));
        }
        for (const size of pending) {
            try {
                await measure(size, stock, name);
            } catch (e) {
                console.error(stock, size, e.message.slice(0, 200));
                data.errors.push({ stock, size, error: e.message.slice(0, 200) });
                save();
                if (e.message.includes('Sign in') || data.errors.length >= 3) throw e;
            }
        }
    }
} finally {
    await browser.close();
    if (existsSync(path)) await import('./compare.mjs');
}
