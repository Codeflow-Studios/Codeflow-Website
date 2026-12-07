import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const arcadeGames = {
  crowd: { title: 'Crowd Surfing', unit: 'punten', maxPerSecond: 3000, bonus: 10_000, growth: 0.1 },
  fighters: { title: 'Stage Fighters', unit: 'gewonnen CPU-matches', maxPerSecond: 1, bonus: 1 },
  rave: { title: 'Rave Rush', unit: 'punten', maxPerSecond: 1600, bonus: 3500 },
  // A full pot immediately respawns, so the estimate includes continuous fills and door bonuses.
  dixie: { title: 'Dixie Dash', unit: 'punten', maxPerSecond: 680, bonus: 2100 },
};
const base = '/api/skumic-scores';
const day = 86_400_000;
const festivalQuests = new Set(['manager','tour','booking','pr','digital','groupie']);
const origins = [
  'https://codeflowstudios.be', 'https://www.codeflowstudios.be',
  'https://codeflow-studios-production.up.railway.app',
  'https://skumic-meppn-production.up.railway.app',
];
function sha(value) { return createHash('sha256').update(value).digest('hex'); }
function code(bytes) { return randomBytes(bytes).toString('hex'); }
function validGame(id) { return typeof id === 'string' && Object.hasOwn(arcadeGames, id); }
class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function fail(status, message) { throw new RequestError(status, message); }
async function readJson(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) fail(415, 'Gebruik JSON.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= 2048) chunks.push(chunk);
  }
  if (size > 2048) fail(413, 'Aanvraag is te groot.');
  try {
    const data = JSON.parse(Buffer.concat(chunks));
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { }
  fail(400, 'Ongeldige aanvraag.');
}

function createStore(dir, now) {
  // Production is deliberately tied to its mounted volume. An ephemeral
  // container must never accept entries it would lose at the next deploy.
  if (!dir || !statSync(dir).isDirectory()) throw new Error('No arcade storage mounted');
  const file = join(dir, 'scores.sqlite');
  const db = new DatabaseSync(file);
  chmodSync(file, 0o600);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');
  db.exec(
    'CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, alias TEXT NOT NULL UNIQUE, joined INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS player_names (player INTEGER PRIMARY KEY REFERENCES players(id), name TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS player_quest_bonus (player INTEGER PRIMARY KEY REFERENCES players(id));' +
    'CREATE TABLE IF NOT EXISTS arcade_sessions (token TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id), expires INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS arcade_runs (id TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id), game TEXT NOT NULL, started INTEGER NOT NULL, score INTEGER, finished INTEGER);' +
    'CREATE TABLE IF NOT EXISTS highscores (game TEXT NOT NULL, player INTEGER NOT NULL REFERENCES players(id), score INTEGER NOT NULL, achieved INTEGER NOT NULL, PRIMARY KEY (game,player));' +
    'CREATE TABLE IF NOT EXISTS highscores_20261208 (game TEXT NOT NULL, player INTEGER NOT NULL REFERENCES players(id), score INTEGER NOT NULL, achieved INTEGER NOT NULL, PRIMARY KEY (game,player));' +
    'CREATE INDEX IF NOT EXISTS scores_order ON highscores(game,score DESC,achieved,player);' +
    'CREATE INDEX IF NOT EXISTS scores_order_20261208 ON highscores_20261208(game,score DESC,achieved,player);' +
    'CREATE TABLE IF NOT EXISTS arcade_score_resets (edition TEXT PRIMARY KEY, started INTEGER NOT NULL);' +
    'CREATE INDEX IF NOT EXISTS active_runs ON arcade_runs(player,started);' +
    'CREATE INDEX IF NOT EXISTS expired_sessions ON arcade_sessions(expires);'
  );
  const sql = statement => db.prepare(statement);
  function transact(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const value = fn(); db.exec('COMMIT'); return value; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  // The previous table is kept as an archive. Only post-reset rounds can rank in the new table.
  const reset = transact(() => {
    const edition = '2026-12-08';
    sql('INSERT OR IGNORE INTO arcade_score_resets(edition,started) VALUES(?,?)').run(edition, now());
    return sql('SELECT started FROM arcade_score_resets WHERE edition=?').get(edition).started;
  });
  const newPlayer = sql('INSERT INTO players(email,alias,joined) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING');
  const setName = sql('INSERT INTO player_names(player,name) VALUES(?,?) ON CONFLICT(player) DO NOTHING');
  const lookupPlayer = sql('SELECT id,alias FROM players WHERE email=?');
  const publicAlias = 'COALESCE(player_names.name,players.alias) AS alias';
  const storeSession = sql('INSERT INTO arcade_sessions(token,player,expires) VALUES(?,?,?)');
  const getSession = sql(`SELECT players.id,${publicAlias},player_names.name,expires,player_quest_bonus.player AS questBonus FROM arcade_sessions
    JOIN players ON players.id=arcade_sessions.player LEFT JOIN player_names ON player_names.player=players.id
    LEFT JOIN player_quest_bonus ON player_quest_bonus.player=players.id
    WHERE token=? AND expires>?`);
  const removeExpiredSessions = sql('DELETE FROM arcade_sessions WHERE expires<=?');
  const deleteExpiredRuns = sql('DELETE FROM arcade_runs WHERE finished IS NULL AND started<?');
  const activeCount = sql('SELECT count(*) AS count FROM arcade_runs WHERE player=? AND started>=?');
  const newRun = sql('INSERT INTO arcade_runs(id,player,game,started) VALUES(?,?,?,?)');
  const getRun = sql('SELECT game,started,score,finished FROM arcade_runs WHERE id=? AND player=?');
  const finishRun = sql('UPDATE arcade_runs SET score=?,finished=? WHERE id=?');
  const upsertBest = sql('INSERT INTO highscores_20261208 VALUES (?,?,?,?) ON CONFLICT(game,player) DO UPDATE SET score=excluded.score, achieved=excluded.achieved WHERE excluded.score>highscores_20261208.score');
  const addWin = sql('INSERT INTO highscores_20261208 VALUES (?,?,1,?) ON CONFLICT(game,player) DO UPDATE SET score=highscores_20261208.score+1, achieved=excluded.achieved');
  const unlockQuestBonus = sql('INSERT INTO player_quest_bonus(player) VALUES(?) ON CONFLICT(player) DO NOTHING');
  const lookupQuestBonus = sql('SELECT player FROM player_quest_bonus WHERE player=?');
  const lookupName = sql('SELECT name FROM player_names WHERE player=?');
  // Rank by the rounded, effective score. Keep submitted scores intact for retries and tie-breaking.
  const scores = `WITH scores AS (
    SELECT highscores.player, highscores.achieved, ${publicAlias}, players.email,
      CASE WHEN player_quest_bonus.player IS NOT NULL AND highscores.game <> 'fighters'
        THEN highscores.score + (highscores.score + 5) / 10 ELSE highscores.score END AS score
    FROM highscores_20261208 AS highscores
    JOIN players ON players.id=highscores.player
    LEFT JOIN player_names ON player_names.player=players.id
    LEFT JOIN player_quest_bonus ON player_quest_bonus.player=highscores.player
    WHERE highscores.game=?
  )`;
  const order = 'ORDER BY score DESC, achieved, player';
  const personal = sql(`${scores} SELECT score,achieved FROM scores WHERE player=?`);
  const rank = sql(`${scores} SELECT count(*)+1 AS position FROM scores
    WHERE score>? OR (score=? AND (achieved<? OR (achieved=? AND player<?)))`);
  const top = sql(`${scores} SELECT alias,score FROM scores ${order} LIMIT ?`);
  const privateTop = sql(`${scores} SELECT alias,email,score,achieved FROM scores ${order} LIMIT 100`);
  let nextCleanup = 0;
  function register(email, name) {
    return transact(() => {
      const time = now();
      if (time >= nextCleanup) {
        removeExpiredSessions.run(time);
        deleteExpiredRuns.run(time - day);
        nextCleanup = time + 3_600_000;
      }
      newPlayer.run(email, 'Speler ' + code(4).toUpperCase(), time);
      const row = lookupPlayer.get(email);
      if (name) setName.run(row.id, name);
      const savedName = lookupName.get(row.id)?.name;
      const token = code(32);
      const expires = time + 30 * day;
      storeSession.run(sha(token), row.id, expires);
      return { token, alias: savedName ?? row.alias, named: Boolean(savedName), expires, questBonus: Boolean(lookupQuestBonus.get(row.id)) };
    });
  }
  function start(player, game) {
    const time = now();
    if (activeCount.get(player.id, time - 60_000).count >= 18) fail(429, 'Even wachten voor je opnieuw speelt.');
    const run = code(18);
    newRun.run(run, player.id, game, time);
    return { run };
  }
  function finish(player, id, score) {
    return transact(() => {
      const run = getRun.get(id, player.id);
      if (!run || run.started < reset || now() - run.started > day) fail(404, 'Deze ronde is verlopen.');
      if (run.finished === null) {
        const seconds = (now() - run.started) / 1000;
        const game = arcadeGames[run.game];
        // Crowd Surfing gains passive points faster with each level, alongside combo bonuses.
        const maxScore = game.bonus + Math.ceil(game.maxPerSecond * seconds + (game.growth ?? 0) * seconds ** 2);
        if ((run.game === 'fighters' && (score > 1 || (score === 1 && seconds < 4))) ||
            (run.game !== 'fighters' && score > maxScore)) {
          fail(422, 'Deze score past niet bij de speelronde.');
        }
        finishRun.run(score, now(), id);
        if (run.game === 'fighters' && score === 1) addWin.run(run.game, player.id, now());
        else if (run.game !== 'fighters' && score > 0) upsertBest.run(run.game, player.id, score, now());
      } else if (score !== run.score) {
        fail(409, 'Deze ronde is al verwerkt.');
      }
      const best = personal.get(run.game, player.id);
      return best
        ? { best: best.score, rank: rank.get(run.game, best.score, best.score, best.achieved, best.achieved, player.id).position }
        : { best: 0, rank: null };
    });
  }
  return {
    register, start, finish,
    unlockQuestBonus: player => { unlockQuestBonus.run(player.id); return { questBonus: true }; },
    session: token => getSession.get(sha(token), now()),
    leaderboard: (game, limit = 25) => top.all(game, limit),
    personalScore: (game, id) => personal.get(game, id)?.score ?? null,
    privateTop: game => privateTop.all(game),
    close: () => db.close(),
  };
}

export function createArcadeScores({ env, now }) {
  const allowedOrigins = new Set([...origins, ...(env.SKUMIC_SCORE_DEV_ORIGIN ? [env.SKUMIC_SCORE_DEV_ORIGIN] : [])]);
  const budgets = new Map();
  let checkedAt = 0;
  let database;
  function db() {
    database ??= createStore(env.SKUMIC_SCORE_DB_DIR ||
      (env.RAILWAY_VOLUME_MOUNT_PATH === '/data/arcade' ? '/data/arcade' : undefined), now);
    return database;
  }
  function limit(key, cap) {
    const minute = Math.floor(now() / 60_000);
    if (checkedAt !== minute) {
      checkedAt = minute;
      budgets.clear();
    }
    const count = (budgets.get(key) || 0) + 1;
    if (count > cap) fail(429, 'Even wachten en probeer opnieuw.');
    budgets.set(key, count);
  }
  function send(req, res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(req.method === 'HEAD' ? undefined : JSON.stringify(data));
  }
  async function serve(req, res, pathname) {
    const url = new URL(req.url, 'http://localhost');
    const origin = req.headers.origin;
    res.setHeader('Cache-Control', 'no-store, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Origin');
    try {
      if (origin && !allowedOrigins.has(origin)) fail(403, 'Onbekende website.');
      if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '600',
        }).end();
        return;
      }
      const action = pathname.slice(base.length).replace(/\/$/, '');
      const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '')?.[1];
      if (['GET','HEAD'].includes(req.method)) {
        if (action === '/health') {
          db(); send(req, res, 200, { ready: true }); return;
        }
        const game = url.searchParams.get('game');
        if (action !== '/leaderboard' || !validGame(game)) fail(404, 'Onbekende ranglijst.');
        const { title, unit } = arcadeGames[game];
        const store = db();
        if (url.searchParams.get('scope') === 'stand') {
          const player = token && store.session(token);
          send(req, res, 200, { game, title, unit, leaders: store.leaderboard(game, 5),
            signedIn: Boolean(player), ownScore: player ? store.personalScore(game, player.id) : null });
        } else {
          send(req, res, 200, { game, title, unit, leaders: store.leaderboard(game) });
        }
        return;
      }
      if (req.method !== 'POST' || !origin) fail(405, 'Ongeldige aanvraag.');
      limit('all', 1500);
      const data = await readJson(req);
      if (action === '/register') {
        const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u.test(email) || /[\x00-\x1f\x7f]/.test(email)) {
          fail(422, 'Vul een geldig e-mailadres in.');
        }
        const name = typeof data.name === 'string' ? data.name.normalize('NFC').trim().replace(/ +/g, ' ') : '';
        if (data.name !== undefined && (name.length < 2 || name.length > 32 ||
            !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’\-]*$/u.test(name))) {
          fail(422, 'Kies een spelersnaam van 2 tot 32 tekens met letters, cijfers, spaties of . _ - ’.');
        }
        limit('register', 100);
        const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress || '').slice(0, 64);
        limit('register:' + ip, 12);
        send(req, res, 201, db().register(email, name)); return;
      }
      const player = token && db().session(token);
      if (!player) fail(401, 'Je speelsessie is verlopen. Vul je e-mailadres opnieuw in.');
      limit('player:' + player.id, 75);
      if (action === '/session') {
        send(req, res, 200, { alias: player.alias, named: Boolean(player.name), expires: player.expires, questBonus: Boolean(player.questBonus) });
        return;
      }
      if (action === '/quest-bonus') {
        const ids = data.quests;
        if (!Array.isArray(ids) || ids.length !== festivalQuests.size || new Set(ids).size !== festivalQuests.size ||
            !ids.every(id => festivalQuests.has(id))) {
          fail(422, 'Voltooi alle festivalquests voor de bonus.');
        }
        send(req, res, 200, db().unlockQuestBonus(player)); return;
      }
      if (action === '/run' && validGame(data.game)) { send(req, res, 201, db().start(player, data.game)); return; }
      if (action === '/finish' && typeof data.run === 'string' && /^[a-f0-9]{36}$/.test(data.run) &&
          Number.isSafeInteger(data.score) && data.score >= 0 && data.score <= 1_000_000_000) {
        send(req, res, 200, db().finish(player, data.run, data.score)); return;
      }
      fail(400, 'Ongeldige score of game.');
    } catch (error) {
      if (!(error instanceof RequestError)) console.error('Arcade scores unavailable:', error.code || error.name);
      send(req, res, error.status || 503, { error: error.status ? error.message : 'De ranglijst is tijdelijk onbereikbaar.' });
    }
  }
  return { serve, privateTop: game => db().privateTop(game), close: () => database?.close() };
}

export function isArcadeScoresPath(pathname) { return pathname === base || pathname.startsWith(base + '/'); }
