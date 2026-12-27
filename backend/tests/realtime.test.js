import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { attachRealtime } from '../realtime.js';

const once = (socket, event) => new Promise(resolve => socket.once(event, resolve));
const settled = () => new Promise(resolve => setTimeout(resolve, 60));

/** Поднимает сервер на свободном порту; токен "id:имя" заменяет JWT. */
async function start(t) {
    const saved = [];
    const server = http.createServer();
    const io = new Server(server);
    const { matches } = attachRealtime(io, {
        authenticate: async token => {
            const [id, username] = String(token ?? '').split(':');
            return username ? { id, username } : null;
        },
        saveMatch: async match => void saved.push(match),
    });
    await new Promise(resolve => server.listen(0, resolve));
    const clients = [];
    const join = token => {
        const client = connect(`http://localhost:${server.address().port}`, { auth: { token }, reconnection: false, forceNew: true });
        clients.push(client);
        return client;
    };
    t.after(() => {
        clients.forEach(client => client.disconnect());
        io.close();
    });
    /** Сводит двух игроков в матч. */
    const pair = async () => {
        const [ann, bob] = [join('1:ann'), join('2:bob')];
        await Promise.all([once(ann, 'connect'), once(bob, 'connect')]);
        const found = [once(ann, 'opponent-found'), once(bob, 'opponent-found')];
        ann.emit('find-opponent');
        await once(ann, 'waiting-for-opponent');
        bob.emit('find-opponent');
        const [forAnn, forBob] = await Promise.all(found);
        return { ann, bob, forAnn, forBob };
    };
    return { saved, matches, join, pair };
}

test('без действительного токена подключиться нельзя', async t => {
    const { join } = await start(t);
    const error = await once(join('мусор'), 'connect_error');
    assert.equal(error.message, 'unauthorized');
});

test('игроки находят друг друга и видят имена', async t => {
    const { pair } = await start(t);
    const { forAnn, forBob } = await pair();
    assert.equal(forAnn.opponent.username, 'bob');
    assert.equal(forBob.opponent.username, 'ann');
    assert.equal(forAnn.gameId, forBob.gameId);
});

test('игрок не попадает в матч с самим собой', async t => {
    const { join, matches } = await start(t);
    const [first, second] = [join('1:ann'), join('1:ann')];
    await Promise.all([once(first, 'connect'), once(second, 'connect')]);
    first.emit('find-opponent');
    await once(first, 'waiting-for-opponent');
    second.emit('find-opponent');
    await once(second, 'waiting-for-opponent');
    assert.equal(matches.size, 0);
});

test('состояние доходит до соперника, лишнее отбрасывается', async t => {
    const { pair } = await start(t);
    const { ann, bob } = await pair();
    const state = once(bob, 'opponent-game-state');
    ann.emit('opponent-game-state', { grid: '0'.repeat(640), piece: { type: 1 }, score: 100, junk: 'x' });
    assert.deepEqual(await state, { grid: '0'.repeat(640), piece: { type: 1 }, score: 100 });
    const broken = once(bob, 'opponent-game-state');
    ann.emit('opponent-game-state', { grid: 'короткая', piece: null, score: -5 });
    assert.deepEqual(await broken, { piece: null, score: 0 });
});

test('атака доходит до соперника, неверная отбрасывается', async t => {
    const { pair } = await start(t);
    const { ann, bob } = await pair();
    const received = [];
    bob.on('attack', data => received.push(data));
    for (const rows of [0, 5, 1.5, '2', null]) ann.emit('attack', { rows });
    ann.emit('attack');
    ann.emit('attack', { rows: 2, junk: 'x' });
    await settled();
    assert.deepEqual(received, [{ rows: 2 }]);
});

test('побеждает тот, чья башня держится дольше, даже с меньшим счётом', async t => {
    const { pair, saved, matches } = await start(t);
    const { ann, bob } = await pair();
    bob.emit('opponent-game-state', { grid: '0'.repeat(640), piece: null, score: 200 });
    await once(ann, 'opponent-game-state');
    const results = Promise.all([once(ann, 'game-over'), once(bob, 'game-over')]);
    ann.emit('game-over', { score: 300 });
    ann.emit('game-over', { score: 900 }); // повтор не учитывается
    const [forAnn, forBob] = await results;
    assert.deepEqual(forAnn, forBob);
    assert.equal(forAnn.winnerId, '2');
    assert.equal(forAnn.forfeit, false);
    ann.disconnect();
    await settled();
    assert.deepEqual(saved, [
        { winner: { id: '2', username: 'bob', score: 200 }, loser: { id: '1', username: 'ann', score: 300 } },
    ]);
    assert.equal(matches.size, 0);
});

test('вышедший из матча проигрывает, даже если счёт у него больше', async t => {
    const { pair, saved } = await start(t);
    const { ann, bob } = await pair();
    ann.emit('opponent-game-state', { grid: '0'.repeat(640), piece: null, score: 500 });
    await once(bob, 'opponent-game-state');
    const result = once(bob, 'game-over');
    ann.disconnect();
    const { winner, forfeit, loserScore } = await result;
    assert.deepEqual([winner, forfeit, loserScore], ['bob', true, 500]);
    await settled();
    assert.equal(saved.length, 1);
});

test('после матча можно сразу искать следующий', async t => {
    const { pair } = await start(t);
    const { ann, bob } = await pair();
    const over = Promise.all([once(ann, 'game-over'), once(bob, 'game-over')]);
    ann.emit('game-over', { score: 0 });
    await over;
    ann.emit('find-opponent');
    await once(ann, 'waiting-for-opponent');
    const found = once(ann, 'opponent-found');
    bob.emit('find-opponent');
    assert.equal((await found).opponent.username, 'bob');
});
