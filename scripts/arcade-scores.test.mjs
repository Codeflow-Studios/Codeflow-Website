import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAdminServer, hashPassword } from './admin-server.mjs';

test('arcade scores stay private and persist across server restarts', async t => {
  const dbDir = mkdtempSync(join(tmpdir(), 'skumic-scores-test-'));
  const origin = 'https://codeflowstudios.be';
  const admin = 'https://admin.example.test';
  const password = 'local-test-password';
  const env = { SKUMIC_SCORE_DB_DIR: dbDir, ADMIN_ORIGIN: admin, ADMIN_USERNAME: 'admin',
    ADMIN_PASSWORD_HASH: await hashPassword(password), ADMIN_SESSION_SECRET: 'x'.repeat(32) };
  let time = Date.now();
  let server;
  let root;
  async function startServer() {
    server = createAdminServer({ upstreamPort: 1, env, now: () => time });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    root = 'http://127.0.0.1:' + server.address().port;
  }
  const stop = () => new Promise(resolve => server.close(resolve));
  await startServer();
  t.after(async () => { if (server.listening) await stop(); });
  async function api(path, data, token, from = origin) {
    const headers = { Origin: from };
    if (data) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(root + '/api/skumic-scores/' + path, {
      method: data ? 'POST' : 'GET', headers, body: data ? JSON.stringify(data) : undefined
    });
    return { status: response.status, cors: response.headers.get('access-control-allow-origin'), data: await response.json() };
  }
  assert.equal((await api('health')).status, 200);
  assert.equal((await api('register', {email:'abc'})).status, 422);
  assert.equal((await api('register', {email:'scoring-fixture@example.test'}, null, 'https://unrelated.test')).status, 403);
  const registered = await api('register', {email:'  Score-One@Example.test '});
  const { token, alias } = registered.data;
  assert.equal(registered.status, 201);
  assert.equal(registered.cors, origin);
  assert.equal(registered.data.named, false);
  assert.equal(Object.hasOwn(registered.data, 'email'), false);
  const same = (await api('register', {email:'score-one@example.test'})).data;
  assert.equal(same.alias, alias);
  assert.notEqual(same.token, token);
  for (const name of ['', 'a', 'é'.repeat(33), 'another@example.test', '<b>Speler</b>']) {
    assert.equal((await api('register', {email:'score-two@example.test', name})).status, 422);
  }
  const another = (await api('register', {email:'score-two@example.test', name:' José  DJ_8 '})).data;
  assert.equal(another.alias, 'José DJ_8');
  assert.equal(another.named, true);
  assert.equal((await api('run', {game:'crowd'})).status, 401);
  async function run(game, token, score) {
    const ticket = await api('run', {game}, token);
    assert.equal(ticket.status, 201);
    time += 5000;
    const done = await api('finish', {run:ticket.data.run, score}, token);
    assert.equal(done.status, 200);
    return { ticket: ticket.data.run, ...done.data };
  }
  assert.equal((await run('crowd', token, 160)).best, 160);
  assert.equal((await run('crowd', same.token, 90)).best, 160);
  assert.equal((await run('crowd', another.token, 160)).rank, 2, 'first equal score wins tie');
  assert.equal((await run('dixie', token, 270)).rank, 1);
  assert.equal((await run('rave', token, 380)).rank, 1);
  assert.equal((await run('fighters', token, 0)).rank, null);
  const won = await run('fighters', token, 1);
  assert.equal(won.best, 1);
  assert.equal((await api('finish', {run:won.ticket,score:1}, token)).data.best, 1);
  assert.equal((await api('finish', {run:won.ticket,score:0}, token)).status, 409);
  assert.equal((await api('finish', {run:won.ticket,score:1}, another.token)).status, 404);
  assert.equal((await run('fighters', token, 1)).best, 2);
  const named = await api('register', {email:'score-one@example.test', name:'  Meester  Beat  '});
  assert.equal(named.data.alias, 'Meester Beat');
  assert.equal(named.data.named, true);
  assert.equal((await api('register', {email:'score-one@example.test', name:'Other'})).data.alias, 'Meester Beat');
  const renewed = await api('session', {}, token);
  assert.equal(renewed.data.alias, 'Meester Beat');
  assert.equal(renewed.data.named, true);
  await stop();
  await startServer();
  for(const [game, score] of [['crowd',160],['fighters',2],['dixie',270],['rave',380]]) {
    const persisted = await api('leaderboard?game=' + game);
    assert.deepEqual(persisted.data.leaders[0], {alias:'Meester Beat', score});
    if (game === 'crowd') assert.deepEqual(persisted.data.leaders[1], {alias:'José DJ_8',score:160});
    assert.ok(!JSON.stringify(persisted).includes('@'));
  }
  const longCrowdRun = await api('run', {game:'crowd'}, token);
  time += 60_000;
  const comboScore = await api('finish', {run:longCrowdRun.data.run, score:25_000}, token);
  assert.deepEqual(comboScore.data, {best:25_000, rank:1});

  for (let i = 0; i < 5; i++) {
    const player = await api('register', {email:`preview-${i}@example.test`, name:`Challenger ${i + 1}`});
    assert.equal(player.status, 201);
    await run('crowd', player.data.token, 1_000 + i);
  }
  const personal = await api('leaderboard?game=crowd&scope=stand', undefined, another.token);
  assert.equal(personal.status, 200);
  assert.equal(personal.data.signedIn, true);
  assert.equal(personal.data.ownScore, 160);
  assert.deepEqual(personal.data.leaders.map(({score}) => score), [25_000, 1_004, 1_003, 1_002, 1_001]);
  assert.ok(personal.data.leaders.every(row => Object.keys(row).sort().join(',') === 'alias,score'));
  const guest = await api('leaderboard?game=crowd&scope=stand');
  assert.deepEqual(guest.data, { ...personal.data, signedIn:false, ownScore:null });
  const newGame = await api('leaderboard?game=dixie&scope=stand', undefined, another.token);
  assert.equal(newGame.data.signedIn, true);
  assert.equal(newGame.data.ownScore, null);
  const publicBoard = await api('leaderboard?game=crowd', undefined, another.token);
  assert.equal(publicBoard.data.leaders.length, 7);
  assert.equal(Object.hasOwn(publicBoard.data, 'ownScore'), false);

  const adminRequest = (path, { method = 'GET', body, headers = {} } = {}) => new Promise((resolve, reject) => {
    const req = request(root + path, { method, headers: { Host:'admin.example.test', ...headers } }, res => {
      let text = '';
      res.on('data', chunk => text += chunk);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on('error', reject);
    req.end(body);
  });
  let response = await adminRequest('/admin/skumic-scores/');
  assert.equal(response.status, 303);
  assert.equal(response.headers.location, '/admin/login');
  response = await adminRequest('/admin/login');
  const nonce = response.headers['set-cookie'][0].split(';')[0];
  const csrf = /name="csrf" value="([^"]+)"/.exec(response.text)[1];
  response = await adminRequest('/admin/login', { method:'POST',
    headers:{Origin:admin, Cookie:nonce, 'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({username:'admin',password,csrf}).toString()
  });
  assert.equal(response.status, 303);
  const cookie = response.headers['set-cookie'][0].split(';')[0];
  response = await adminRequest('/admin/skumic-scores/', { headers:{Cookie:cookie} });
  assert.equal(response.status, 200);
  assert.match(response.headers['cache-control'], /private/);
  const report = response.text;
  assert.match(report, /score-one@example\.test/);
  assert.match(report, /score-two@example\.test/);

  const previous = await run('rave', another.token, 351);
  assert.equal(previous.rank, 2);
  const quests = ['manager', 'tour', 'booking', 'pr', 'digital', 'groupie'];
  assert.equal((await api('quest-bonus', { quests }, null)).status, 401);
  assert.equal((await api('quest-bonus', { quests: quests.slice(0, -1) }, another.token)).status, 422);
  assert.equal((await api('quest-bonus', { quests: [...quests.slice(0, -1), 'manager'] }, another.token)).status, 422);
  assert.equal((await api('session', {}, another.token)).data.questBonus, false);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual((await api('quest-bonus', { quests }, another.token)).data, { questBonus: true });
  }
  assert.deepEqual((await api('finish', { run: previous.ticket, score: 351 }, another.token)).data, { best: 386, rank: 1 });
  assert.equal((await api('leaderboard?game=crowd&scope=stand', undefined, another.token)).data.ownScore, 176);
  const topRave = (await api('leaderboard?game=rave')).data.leaders;
  assert.deepEqual(topRave, [{ alias: 'José DJ_8', score: 386 }, { alias: 'Meester Beat', score: 380 }]);
  assert.equal((await run('dixie', another.token, 405)).best, 446);
  assert.equal((await run('fighters', another.token, 1)).best, 1);
  assert.equal((await api('session', {}, token)).data.questBonus, false);

  await stop();
  await startServer();
  assert.equal((await api('session', {}, another.token)).data.questBonus, true);
  assert.equal((await api('register', { email: 'score-two@example.test' })).data.questBonus, true);
  assert.deepEqual((await api('leaderboard?game=rave')).data.leaders, topRave);
});

test('the 8 December reset archives all previous scores and applies only once', async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const dbDir = mkdtempSync(join(tmpdir(), 'skumic-reset-test-'));
  const file = join(dbDir, 'scores.sqlite');
  const time = Date.UTC(2026, 11, 8);
  const legacy = new DatabaseSync(file);
  legacy.exec(`
    CREATE TABLE players (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, alias TEXT NOT NULL UNIQUE, joined INTEGER NOT NULL);
    CREATE TABLE highscores (game TEXT NOT NULL, player INTEGER NOT NULL REFERENCES players(id),
      score INTEGER NOT NULL, achieved INTEGER NOT NULL, PRIMARY KEY (game,player));
    CREATE TABLE arcade_runs (id TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id),
      game TEXT NOT NULL, started INTEGER NOT NULL, score INTEGER, finished INTEGER);
    INSERT INTO players VALUES (1, 'fixture@example.test', 'Testspeler', 0);
    INSERT INTO highscores VALUES ('crowd', 1, 900, 0), ('fighters', 1, 10, 0), ('dixie', 1, 500, 0), ('rave', 1, 800, 0);
  `);
  const oldTicket = '3'.repeat(36);
  legacy.prepare('INSERT INTO arcade_runs(id,player,game,started) VALUES (?,1,?,?)').run(oldTicket, 'crowd', time - 1000);
  legacy.close();

  let clock = time;
  let server;
  const env = { SKUMIC_SCORE_DB_DIR: dbDir };
  const open = async () => {
    server = createAdminServer({ upstreamPort: 1, env, now: () => clock });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  };
  const stop = () => new Promise(resolve => server.close(resolve));
  t.after(async () => { if (server?.listening) await stop(); });
  const api = async (path, data, token) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/skumic-scores/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { Origin: 'https://codeflowstudios.be', ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: data ? JSON.stringify(data) : undefined,
    });
    return { status: response.status, data: await response.json() };
  };
  await open();
  for (const game of ['crowd', 'fighters', 'dixie', 'rave']) {
    assert.deepEqual((await api('leaderboard?game=' + game)).data.leaders, []);
  }
  const { data: { token, alias } } = await api('register', { email: 'fixture@example.test' });
  assert.equal(alias, 'Testspeler');
  assert.equal((await api('finish', { run: oldTicket, score: 100 }, token)).status, 404);
  const { data: { run } } = await api('run', { game: 'fighters' }, token);
  clock += 5000;
  assert.equal((await api('finish', { run, score: 1 }, token)).data.best, 1);
  await stop();
  await open();
  assert.deepEqual((await api('leaderboard?game=fighters')).data.leaders, [{ alias: 'Testspeler', score: 1 }]);
  assert.equal((await api('session', {}, token)).status, 200);
  const archive = new DatabaseSync(file, { readOnly: true });
  assert.equal(archive.prepare('SELECT count(*) AS total FROM highscores').get().total, 4);
  archive.close();
});
