import test from 'node:test';
import assert from 'node:assert/strict';
import { databaseProblem, findProblem } from '../database.js';

const env = { MONGODB_URI: 'mongodb://localhost/t', JWT_SECRET: 'x' };

test('называет недостающую переменную и не трогает базу', async () => {
    const connect = () => assert.fail('подключаться не нужно');
    assert.equal(await findProblem({ JWT_SECRET: 'x' }, connect), 'MONGODB_URI_MISSING');
    assert.equal(await findProblem({ MONGODB_URI: 'mongodb://localhost/t' }, connect), 'JWT_SECRET_MISSING');
});

test('после неудачи следующая проверка подключается снова', async () => {
    let calls = 0;
    const connect = async () => { if (++calls === 1) throw new Error('connect ECONNREFUSED'); };
    assert.equal(await findProblem(env, connect), 'DATABASE_UNREACHABLE');
    assert.equal(await findProblem(env, connect), null);
});

test('различает пароль, адрес и недоступность базы', () => {
    const error = (name, message, code) => Object.assign(new Error(message), { name, code });
    assert.equal(databaseProblem(error('MongoServerError', 'bad auth : authentication failed', 8000)), 'DATABASE_AUTH_FAILED');
    assert.equal(databaseProblem(error('MongoParseError', 'Invalid scheme')), 'MONGODB_URI_INVALID');
    assert.equal(databaseProblem(error('Error', 'querySrv ENOTFOUND _mongodb._tcp.x.mongodb.net')), 'MONGODB_URI_INVALID');
    assert.equal(databaseProblem(error('MongooseServerSelectionError', 'Could not connect to any servers')), 'DATABASE_UNREACHABLE');
});
