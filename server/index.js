import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { createStore } from './store.js';
import { roundsFor, baseline } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const db = createStore();
app.use(express.json({ limit: '10kb' }));

const today = () => new Date().toISOString().slice(0, 10);
const yesterday = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

function uid(req, res, next) {
  const id = clean(req.get('x-uid'), 40);
  if (!/^[a-zA-Z0-9_-]{8,40}$/.test(id)) return res.status(400).json({ error: 'Missing or invalid x-uid header.' });
  req.uid = id; next();
}

const K = {
  counts: (d, n) => `daily:${d}:round:${n}:counts`,
  run: (u, d) => `user:${u}:run:${d}`,
  played: (u, d) => `user:${u}:played:${d}`,
  streak: (u) => `user:${u}:streak`,
  last: (u) => `user:${u}:last`,
  comments: (d) => `comments:${d}`,
};

async function seedRound(date, n) {
  const b = baseline(date, n);
  await db.hsetnx(K.counts(date, n), 'a', b.a);
  await db.hsetnx(K.counts(date, n), 'b', b.b);
}
async function getCounts(date, n) {
  await seedRound(date, n);
  const c = await db.hgetall(K.counts(date, n));
  return { a: Number(c.a), b: Number(c.b) };
}
const pct = (c) => { const t = c.a + c.b; const a = Math.round((c.a / t) * 100); return { a, b: 100 - a, total: t }; };

function rankTitle(correct) {
  return ['Chaos Agent', 'Certified Contrarian', 'Free Thinker', 'Pretty Normal', 'Mind Reader', 'Hive Mind Oracle'][correct];
}

async function loadRun(uidv, date) {
  const run = await db.hgetall(K.run(uidv, date));
  const results = [];
  for (let n = 1; n <= 5; n++) {
    const raw = run[`r${n}`];
    if (!raw || raw === 'pending') break;
    results.push(JSON.parse(raw));
  }
  return results;
}

async function buildSummary(uidv, date, results) {
  const correct = results.filter((r) => r.correct).length;
  const score = results.reduce((s, r) => s + r.points, 0);
  const streak = Number((await db.get(K.streak(uidv))) || 0);
  return {
    score, correct, streak,
    title: rankTitle(correct),
    matchPct: Math.round((correct / 5) * 100),
    scorecard: results.map((r) => (r.correct ? '🟩' : '🟥')).join(''),
    picks: results,
  };
}

app.get('/api/state', uid, async (req, res) => {
  try {
    const date = today();
    const rounds = roundsFor(date);
    const results = await loadRun(req.uid, date);
    const done = results.length === 5;
    res.json({
      date, rounds, results, done,
      streak: Number((await db.get(K.streak(req.uid))) || 0),
      summary: done ? await buildSummary(req.uid, date, results) : null,
    });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error.' }); }
});

app.post('/api/vote', uid, async (req, res) => {
  try {
    const date = today();
    const n = Number(req.body.round);
    const choice = req.body.choice;
    if (!Number.isInteger(n) || n < 1 || n > 5 || !['a', 'b'].includes(choice)) return res.status(400).json({ error: 'Invalid vote.' });
    const results = await loadRun(req.uid, date);
    if (results.length !== n - 1) return res.status(409).json({ error: 'Round already played or out of order.' });
    // Claim the round atomically so a double tap or second tab cannot vote twice.
    const claimed = await db.hsetnx(K.run(req.uid, date), `r${n}`, 'pending');
    if (!claimed) return res.status(409).json({ error: 'Round already played.' });

    const before = await getCounts(date, n);            // crowd BEFORE this vote
    const majority = before.a === before.b ? choice : before.a > before.b ? 'a' : 'b';
    const correct = choice === majority;
    const winShare = Math.max(pct(before).a, pct(before).b);
    const upset = correct && winShare >= 50 && winShare <= 55;
    const prevStreak = results.length && results[results.length - 1].correct ? results[results.length - 1].runStreak : 0;
    const runStreak = correct ? prevStreak + 1 : 0;
    const mult = correct ? Math.min(2, 1 + 0.25 * (runStreak - 1)) : 0;
    const points = correct ? Math.round((100 + (upset ? 50 : 0)) * mult) : 0;

    await db.hincrby(K.counts(date, n), choice, 1);
    const after = await getCounts(date, n);
    const result = { n, choice, majority, correct, upset, runStreak, mult, points, split: pct(after) };
    await db.hset(K.run(req.uid, date), `r${n}`, JSON.stringify(result));

    let summary = null;
    if (n === 5) {
      const all = [...results, result];
      await db.set(K.played(req.uid, date), '1');
      const last = await db.get(K.last(req.uid));
      if (last !== date) {
        const cur = Number((await db.get(K.streak(req.uid))) || 0);
        await db.set(K.streak(req.uid), last === yesterday() ? cur + 1 : 1);
        await db.set(K.last(req.uid), date);
      }
      summary = await buildSummary(req.uid, date, all);
    }
    res.json({ result, summary });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error.' }); }
});

app.get('/api/comments', async (_req, res) => {
  const raw = await db.lrange(K.comments(today()), 0, 49);
  res.json({ comments: raw.map((r) => JSON.parse(r)) });
});

app.post('/api/comment', uid, async (req, res) => {
  const date = today();
  const results = await loadRun(req.uid, date);
  if (results.length < 5) return res.status(403).json({ error: 'Finish today\'s run before commenting.' });
  const text = clean(req.body.text, 280);
  if (!text) return res.status(400).json({ error: 'Write something first.' });
  const name = clean(req.body.name, 20) || `player_${req.uid.slice(0, 4)}`;
  const entry = { name, text, scorecard: results.map((r) => (r.correct ? '🟩' : '🟥')).join(''), at: Date.now() };
  await db.lpush(K.comments(date), JSON.stringify(entry));
  res.json({ ok: true, entry });
});

app.post('/api/submit', uid, async (req, res) => {
  const date = today();
  const q = clean(req.body.q, 90), a = clean(req.body.a, 40), b = clean(req.body.b, 40);
  if (!q || !a || !b) return res.status(400).json({ error: 'Add a question and two options.' });
  const claimed = await db.hsetnx(`user:${req.uid}:submitted`, date, '1');
  if (!claimed) return res.status(429).json({ error: 'One submission per day. Come back tomorrow.' });
  await db.lpush('submissions:queue', JSON.stringify({ q, a, b, by: req.uid.slice(0, 6), at: Date.now() }));
  res.json({ ok: true });
});

app.get('/api/admin/queue', async (req, res) => {
  if (!process.env.ADMIN_KEY || req.get('x-admin-key') !== process.env.ADMIN_KEY) return res.status(401).json({ error: 'Unauthorized.' });
  const raw = await db.lrange('submissions:queue', 0, -1);
  res.json({ queue: raw.map((r) => JSON.parse(r)) });
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

const dist = path.join(__dirname, '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
const port = process.env.PORT || 8787;
app.listen(port, () => console.log(`HiveMind Daily on :${port}`));
