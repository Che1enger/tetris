/**
 * Рисует картинки для Google Play и App Store: собирает игру, играет в неё и снимает экраны.
 * Запуск из корня: node store/images.mjs
 * Нужны зависимости в папках frontend и backend и Playwright с браузером Chromium.
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { attachRealtime } from '../backend/realtime.js';
import { BATTLE_WIDTH, Engine, HEIGHT, SIDES, gridFromString, gridToString } from '../frontend/src/game/engine.js';
import { PLACE_HEIGHT, PlaceEngine, RING, SHAPES, placeIndex } from '../frontend/src/game/place.js';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'store/images');
const fromFrontend = createRequire(join(ROOT, 'frontend/package.json'));
const fromBackend = createRequire(join(ROOT, 'backend/package.json'));
const { chromium } = createRequire(import.meta.url)('playwright');
const { build } = await import(fromFrontend.resolve('vite').replace('index.cjs', 'dist/node/index.js'));
const { io: connect } = fromFrontend('socket.io-client');
const { Server } = fromBackend('socket.io');

const NAME = readFileSync(join(ROOT, 'frontend/src/lib/config.js'), 'utf8').match(/APP_NAME = '(.+)'/)[1];
const INK = '#121212';

/** Что снимаем: экран, цвет фона, тема и подпись. Порядок — как в карточке магазина. */
const SHOTS = [
    { screen: 'classic', color: '#fcba00', en: 'Close the ring on all four sides', uk: 'Замкніть кільце на всіх чотирьох гранях' },
    { screen: 'place', color: '#8ec9ff', en: 'Place pieces at your own pace', uk: 'Ставте фігури без поспіху' },
    { screen: 'battle', color: '#f4511e', en: 'Push up your opponent’s tower', uk: 'Піднімайте вежу суперника' },
    { screen: 'home', color: '#0ac267', en: 'Three modes to choose from', uk: 'Три режими на вибір' },
    { screen: 'profile', color: INK, dark: true, en: 'Pick your colours and theme', uk: 'Оберіть кольори й тему' },
];

/** view — размер экрана в игре, width × height — размер картинки, top и bottom — место под часы и полоску жестов. */
const DEVICES = [
    { file: 'app-store/{lang}/iphone', width: 1320, height: 2868, view: [402, 850], top: 50, bottom: 26 },
    { file: 'app-store/{lang}/ipad', width: 2064, height: 2752, view: [900, 1150], top: 20, bottom: 18 },
    { file: 'google-play/{lang}/phone', width: 1080, height: 1920, view: [390, 740], top: 28, bottom: 14 },
];

// ---------- Партии, которые выглядят живыми ----------

/** Повторяемая случайность: картинки не меняются от запуска к запуску. */
function seeded(seed) {
    return () => {
        seed = (seed * 48271) % 2147483647;
        return seed / 2147483647;
    };
}

/**
 * Чем ровнее грань и чем меньше в ней дыр, тем больше число. Крайняя колонка первой грани остаётся пустой:
 * кольца не замыкаются, и башня на картинке растёт.
 */
function rateSide(grid, width, side) {
    let rating = 0;
    const empty = side === 0 ? width - 1 : -1;
    let previous = null;
    for (let x = 0; x < width; x++) {
        const filled = Array.from({ length: HEIGHT }, (_, y) => grid[(side * HEIGHT + y) * width + x] > 0);
        const top = filled.indexOf(true) < 0 ? HEIGHT : filled.indexOf(true);
        const height = HEIGHT - top;
        if (x === empty) {
            rating -= height * 9;
            continue;
        }
        rating -= filled.slice(top).filter(cell => !cell).length * 6 + height * height * 0.07;
        if (previous !== null) rating -= Math.abs(height - previous) * 0.6;
        previous = height;
    }
    return rating;
}

function copy(engine, piece = engine.piece) {
    const twin = new Engine({ battle: engine.battle });
    Object.assign(twin, { grid: engine.grid.slice(), piece: { ...piece }, pending: 0, rings: engine.rings });
    return twin;
}

/** Лучший ход и кнопки, которыми до него дойти. */
function findMove(engine) {
    const id = ({ side, x, rot }) => [side, x, rot].join();
    const before = Array.from({ length: SIDES }, (_, side) => rateSide(engine.grid, engine.width, side));
    const paths = new Map([[id(engine.piece), []]]);
    const queue = [{ ...engine.piece }];
    let best = null;
    while (queue.length) {
        const piece = queue.shift();
        const path = paths.get(id(piece));
        const landed = copy(engine, piece);
        landed.hardDrop();
        const rating = rateSide(landed.grid, engine.width, piece.side) - before[piece.side] - path.length * 0.01;
        if (!best || rating > best.rating) best = { rating, piece, path };
        for (const [key, act] of [
            ['ArrowLeft', twin => twin.move(-1)],
            ['ArrowRight', twin => twin.move(1)],
            ['ArrowUp', twin => twin.rotate()],
        ]) {
            const twin = copy(engine, piece);
            if (!act(twin) || paths.has(id(twin.piece))) continue;
            paths.set(id(twin.piece), [...path, key]);
            queue.push({ ...twin.piece });
        }
    }
    return best;
}

/** Счёт и кольца — такие, какие бывают к этой высоте в настоящей партии. */
function playClassic(moves) {
    const engine = new Engine({ foundation: true, random: seeded(20) });
    for (let i = 0; i < moves && !engine.over; i++) {
        Object.assign(engine.piece, findMove(engine).piece);
        engine.hardDrop();
    }
    // Фигуру показываем в воздухе, а не у самого верха
    Object.assign(engine, { score: 2480, rings: 7 });
    engine.piece.y = 3;
    return engine.save();
}

function playPlacement(moves) {
    const engine = new PlaceEngine({ random: seeded(11) });
    const neighbours = (column, y) =>
        (y + 1 >= PLACE_HEIGHT || engine.grid[placeIndex(column, y + 1)] ? 1 : 0) +
        [-1, 1].filter(step => engine.grid[placeIndex(column + step, y)]).length;
    for (let i = 0; i < moves && !engine.over; i++) {
        let best = null;
        engine.tray.forEach((id, slot) => {
            if (!id) return;
            const { cells, height } = SHAPES[id];
            for (let y = 0; y <= PLACE_HEIGHT - height; y++) {
                for (let column = 0; column < RING; column++) {
                    if (!engine.fits(id, column, y)) continue;
                    let rating = y * 0.8;
                    for (let c = 0; c < cells.length; c += 2) rating += neighbours(column + cells[c], y + cells[c + 1]) / 2;
                    if (!best || rating > best.rating) best = { rating, slot, column, y };
                }
            }
        });
        engine.place(best.slot, best.column, best.y);
    }
    return engine.save();
}

// ---------- Сервер: сама игра, рекорды и битвы ----------

const PLAYER = { id: 'player', username: 'Marko' };
const PROFILE = { ...PLAYER, singlePlayerMaxScore: 4280, placeMaxScore: 2915, networkWins: 17, gamesPlayed: 64 };
const API = {
    '/api/health': { ok: true },
    '/api/verify-token': { user: PLAYER },
    '/api/profile': PROFILE,
    '/api/matches/history': {
        matches: [
            { isMultiplayer: true, opponentName: 'Olena', result: 'WIN', score: 860 },
            { mode: 'classic', score: 4280 },
            { mode: 'place', score: 2915 },
        ],
    },
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

function serve(folder) {
    const server = createServer((request, response) => {
        const path = new URL(request.url, 'http://localhost').pathname;
        if (path.startsWith('/api/')) {
            response.writeHead(200, { 'Content-Type': 'application/json' });
            return response.end(JSON.stringify(API[path] ?? {}));
        }
        const file = join(folder, path);
        const found = path !== '/' && existsSync(file) ? file : join(folder, 'index.html');
        response.writeHead(200, { 'Content-Type': TYPES[extname(found)] ?? 'application/octet-stream' });
        response.end(readFileSync(found));
    });
    attachRealtime(new Server(server), {
        authenticate: async token => (token === 'rival' ? { id: 'rival', username: 'Olena' } : PLAYER),
        saveMatch: async () => {},
    });
    return new Promise(resolve => server.listen(0, () => resolve(server)));
}

// ---------- Съёмка ----------

const classicGame = playClassic(64);
const placeGame = playPlacement(21);

async function openGame(browser, base, { view: [width, height], top, bottom, width: pixels }, lang, dark) {
    const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: Math.min(3, Math.ceil(pixels / width)),
        isMobile: true,
        hasTouch: true,
    });
    await context.addInitScript(
        ([entries, insets]) => {
            for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
            document.addEventListener('DOMContentLoaded', () => {
                document.documentElement.style.setProperty('--safe-top', `${insets[0]}px`);
                document.documentElement.style.setProperty('--safe-bottom', `${insets[1]}px`);
            });
        },
        [
            {
                token: 'player',
                user: JSON.stringify(PLAYER),
                language: lang,
                theme: dark ? 'dark' : 'light',
                muted: '0',
                helpSeen: '1',
                helpSeen_place: '1',
                best_player: '4280',
                best_place_player: '2915',
                game_player: JSON.stringify(classicGame),
                game_place_player: JSON.stringify(placeGame),
            },
            [top, bottom],
        ],
    );
    const page = await context.newPage();
    page.on('pageerror', error => {
        throw error;
    });
    return { page, open: path => page.goto(base + path) };
}

/** Играет битву: соперник — отдельное подключение к серверу, ходы за игрока выбирает findMove. */
async function playBattle(base, page) {
    const rival = new Engine({ battle: true, random: seeded(5) });
    for (let i = 0; i < 30; i++) {
        Object.assign(rival.piece, findMove(rival).piece);
        rival.hardDrop();
    }
    const socket = connect(base, { auth: { token: 'rival' }, transports: ['websocket'] });
    let state = null;
    let turn = 0;
    socket.on('opponent-game-state', data => {
        state = { ...data, grid: data.grid ?? state?.grid };
        turn++;
    });
    const started = new Promise(resolve => socket.on('opponent-found', resolve));
    socket.emit('find-opponent');
    await started;
    await page.locator('.opponent').waitFor();
    const report = () =>
        socket.emit('opponent-game-state', { grid: gridToString(rival.grid), piece: rival.piece, score: 640, color: null });
    report();

    for (let i = 0; i < 38; i++) {
        if (i === 10) socket.emit('attack', { rows: 3 });
        while (!state?.grid || !state.piece) await page.waitForTimeout(20);
        const engine = new Engine({ battle: true });
        Object.assign(engine, { grid: gridFromString(state.grid, BATTLE_WIDTH), piece: { ...state.piece }, rings: 0 });
        for (const key of findMove(engine).path) await page.keyboard.press(key);
        const seen = turn;
        await page.keyboard.press('Space');
        while (turn === seen) await page.waitForTimeout(20);
        await page.waitForTimeout(130);
    }
    socket.emit('attack', { rows: 2 });
    report();
    await page.waitForTimeout(500);
    return () => socket.disconnect();
}

async function capture(browser, base, device, lang) {
    const images = {};
    await Promise.all(
        SHOTS.map(async ({ screen, dark }) => {
            const { page, open } = await openGame(browser, base, device, lang, dark);
            let finish = () => {};
            if (screen === 'battle') {
                await open('/game/network');
                finish = await playBattle(base, page);
            } else {
                await open({ classic: '/game/single', place: '/game/place', profile: '/profile', home: '/' }[screen]);
                if (screen === 'profile') {
                    await page.locator('.row--stack').first().waitFor();
                    await page.evaluate(() => {
                        const group = document.querySelector('.row--stack').closest('.group');
                        group.closest('.screen').scrollTop = group.offsetTop - 96;
                    });
                }
                await page.waitForTimeout(screen === 'classic' ? 700 : 2200);
            }
            images[screen] = (await page.screenshot({ type: 'png' })).toString('base64');
            finish();
            await page.context().close();
        }),
    );
    return images;
}

const font = readFileSync(
    fromFrontend.resolve('@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'),
).toString('base64');
const cyrillic = readFileSync(
    fromFrontend.resolve('@fontsource-variable/geist/files/geist-cyrillic-wght-normal.woff2'),
).toString('base64');
const STYLE = `
    @font-face { font-family: Geist; font-weight: 100 900; src: url(data:font/woff2;base64,${cyrillic}); unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116; }
    @font-face { font-family: Geist; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); unicode-range: U+0000-00FF, U+2000-206F; }
    * { box-sizing: border-box; margin: 0; }
    body { font-family: Geist; font-weight: 800; letter-spacing: -0.035em; overflow: hidden; }`;

async function draw(browser, width, height, body, options) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<style>${STYLE}</style>${body}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot(options);
    await page.close();
}

/** Подпись сверху, под ней экран устройства. */
function poster({ width, height, view }, { color, dark }, text, image) {
    const title = width * 0.094 * (width > 1400 ? 0.72 : 1);
    const frame = width * 0.012;
    const gap = title * 0.75;
    const space = height - gap * 3 - title * 2.1;
    const screenHeight = Math.min(space - frame * 2, ((width * 0.86 - frame * 2) * view[1]) / view[0]);
    const screenWidth = (screenHeight * view[0]) / view[1];
    const radius = width * (width > 1400 ? 0.022 : 0.075);
    return `
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:space-between;width:${width}px;height:${height}px;padding:${gap}px 0 ${gap}px;background:${color}">
            <p style="display:grid;place-items:center;flex:1;width:86%;color:${dark ? '#fff' : INK};font-size:${title}px;line-height:1.05;text-align:center;text-wrap:balance">${text}</p>
            <img src="data:image/png;base64,${image}" style="flex:none;margin-top:${gap}px;box-sizing:content-box;width:${screenWidth}px;height:${screenHeight}px;border:${frame}px solid ${dark ? '#3a3a38' : INK};border-radius:${radius + frame}px">
        </div>`;
}

const LETTERS = [...NAME.toLowerCase()];
const TAGLINE = { en: 'A block puzzle on a four-sided tower', uk: 'Блоки на вежі з\u00a0чотирма гранями' };

/** Шапка карточки в Google Play: 1024 × 500, без прозрачности. */
function banner(lang) {
    const tower = readFileSync(join(ROOT, 'frontend/public/icon.svg'), 'utf8').replace(/<path fill="#fcba00"[^>]*>/, '');
    const letters = LETTERS.map((letter, i) => {
        const tilt = i % 3 === 2 ? 'translateY(4px) rotate(6deg)' : i % 2 ? '' : 'translateY(-5px) rotate(-5deg)';
        return `<span style="display:inline-block;transform:${tilt};-webkit-text-stroke:17px #fff;paint-order:stroke fill">${letter}</span>`;
    }).join('');
    return `
        <div style="position:relative;width:1024px;height:500px;background:#fcba00;overflow:hidden">
            <div style="position:absolute;right:-6px;top:-22px;width:540px">${tower}</div>
            <p style="position:absolute;left:58px;top:158px;font-size:${Math.min(94, 850 / LETTERS.length)}px;font-weight:900;line-height:1;letter-spacing:-.02em;transform:rotate(-3deg)">${letters}</p>
            <p style="position:absolute;left:60px;top:285px;width:400px;font-size:38px;line-height:1.12;text-wrap:balance">${TAGLINE[lang]}</p>
        </div>`;
}

const folder = mkdtempSync(join(tmpdir(), 'store-'));
Object.assign(process.env, { VITE_API_URL: '', VITE_SOCKET_URL: '' });
await build({ root: join(ROOT, 'frontend'), logLevel: 'error', build: { outDir: folder, emptyOutDir: true } });
const server = await serve(folder);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const only = process.argv[2] ?? '';

try {
    for (const lang of ['en', 'uk']) {
        for (const device of DEVICES) {
            const path = join(OUT, device.file.replace('{lang}', lang));
            if (!path.includes(only)) continue;
            mkdirSync(join(path, '..'), { recursive: true });
            const images = await capture(browser, base, device, lang);
            await Promise.all(
                SHOTS.map((shot, i) =>
                    draw(browser, device.width, device.height, poster(device, shot, shot[lang], images[shot.screen]), {
                        path: `${path}-${i + 1}.jpg`,
                        quality: 88,
                    }),
                ),
            );
            console.log('готово', device.file.replace('{lang}', lang));
        }
        await draw(browser, 1024, 500, banner(lang), { path: join(OUT, `google-play/${lang}/feature.png`) });
    }
    const icon = readFileSync(join(ROOT, 'frontend/public/icon.svg'), 'utf8');
    await draw(browser, 512, 512, `<div style="width:512px;height:512px">${icon}</div>`, {
        path: join(OUT, 'google-play/icon.png'),
    });
} finally {
    await browser.close();
    server.close();
    rmSync(folder, { recursive: true, force: true });
}
process.exit(0);
