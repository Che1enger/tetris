/**
 * Меняет название игры во всех местах сразу: в интерфейсе, в проектах iOS и Android, на страницах и в текстах магазинов.
 * Запуск из папки frontend: npm run rename -- "Новое название"
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '../..');
const config = join(root, 'frontend/src/lib/config.js');
const current = readFileSync(config, 'utf8').match(/APP_NAME = '(.+)'/)[1];
const next = process.argv[2]?.trim();

if (!next || next === current || /['"<>&\\]/.test(next)) {
    console.error(`Сейчас игра называется «${current}». Укажите новое название без кавычек и знаков < > & \\`);
    process.exit(1);
}

const texts = folder =>
    readdirSync(join(root, folder), { recursive: true })
        .filter(name => /\.(txt|md|html|mjs)$/.test(name))
        .map(name => join(folder, name));

const files = [
    'README.md',
    'frontend/src/lib/config.js',
    'frontend/index.html',
    'frontend/public/manifest.webmanifest',
    'frontend/capacitor.config.json',
    'frontend/android/app/src/main/res/values/strings.xml',
    'frontend/ios/App/App/Info.plist',
    ...texts('frontend/public'),
    ...texts('store'),
];

for (const file of files.map(name => join(root, name))) {
    const before = readFileSync(file, 'utf8');
    const after = before.replaceAll(current, next);
    if (after === before) continue;
    writeFileSync(file, after);
    console.log('изменён', relative(root, file));
}
console.log(`Готово: «${current}» → «${next}». Перерисуйте картинки магазинов: node store/images.mjs`);
