import React, { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { mountPlanet } from './planet.js';

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
);
const rd = (ms) => ({ '--rd': `${ms}ms` });

function Nav({ streak }) {
  return (
    <nav className="mx-auto flex max-w-[1180px] items-center justify-between px-5 py-5">
      <span className="brand"><span className="brand-mark">▲</span>HiveMind</span>
      <span className="btn btn-ghost" aria-label="Daily streak">🔥 {streak} day streak</span>
    </nav>
  );
}

function Progress({ results, current }) {
  return (
    <div className="dots" aria-label="Round progress">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className={`dot ${results[i] ? (results[i].correct ? 'on' : 'bad') : i === current ? 'cur' : ''}`} />
      ))}
    </div>
  );
}

function Round({ round, result, onPick, busy, onNext, isLast, runStreak }) {
  const revealed = !!result;
  const pctOf = (k) => (revealed ? result.split[k] : 0);
  const Opt = ({ k }) => (
    <button
      className={`opt ${!revealed && !busy ? 'hint' : ''} ${revealed && result.majority === k ? 'win' : ''} ${revealed && result.choice === k ? 'mine' : ''}`}
      disabled={revealed || busy}
      onClick={() => onPick(k)}
    >
      <div className="fill" style={{ width: `${pctOf(k)}%` }} />
      <span className="flex items-center justify-between gap-3">
        <span>{round[k]}</span>
        {revealed && <span className="pop text-2xl font-extrabold text-accent">{pctOf(k)}%</span>}
      </span>
      {revealed && result.choice === k && <span className="mt-1 block text-xs font-semibold text-muted-2" style={{ color: 'var(--muted)' }}>your prediction</span>}
    </button>
  );
  return (
    <div>
      <p className="text-sm font-semibold" style={{ color: 'var(--muted)' }}>Round {round.n} of 5</p>
      <h2 className="mb-6 mt-2 text-[clamp(24px,4vw,34px)] font-extrabold leading-tight tracking-tight" style={{ textShadow: '0 2px 40px rgba(0,0,0,.6)' }}>{round.q}</h2>
      <div className="grid gap-3">
        <Opt k="a" /><Opt k="b" />
      </div>
      {revealed && (
        <div className="pop mt-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-lg font-extrabold">
              {result.correct ? `+${result.points} pts` : 'The crowd went the other way'}
              {result.upset && <span className="ml-2 text-accent">Upset bonus</span>}
            </p>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {result.correct ? `${'🔥'.repeat(Math.min(runStreak, 5))} ${runStreak} in a row${result.mult > 1 ? ` · ×${result.mult.toFixed(2)}` : ''}` : 'Streak reset'}
            </p>
          </div>
          <button className="btn btn-primary" onClick={onNext}>{isLast ? 'See my results' : 'Next round'} <Arrow /></button>
        </div>
      )}
    </div>
  );
}

function Summary({ summary, rounds }) {
  const [copied, setCopied] = useState(false);
  const share = `HiveMind Daily ${summary.scorecard} ${summary.correct}/5 · ${summary.score} pts · ${summary.title}${summary.streak > 1 ? ` · 🔥${summary.streak}` : ''}`;
  const copy = async () => { try { await navigator.clipboard.writeText(share); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt('Copy your scorecard:', share); } };
  return (
    <div>
      <p className="eyebrow">Today's result</p>
      <h2 className="text-[clamp(34px,6vw,54px)] font-black leading-none tracking-tight">
        <span style={{ background: 'linear-gradient(180deg,#fff,var(--accent))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{summary.matchPct}% {summary.title}</span>
      </h2>
      <div className="mt-6 grid grid-cols-3 gap-3 text-center">
        {[[summary.score, 'points'], [`${summary.correct}/5`, 'matched the crowd'], [`🔥 ${summary.streak}`, 'day streak']].map(([v, l]) => (
          <div key={l} className="panel px-2 py-4"><div className="text-2xl font-extrabold">{v}</div><div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>{l}</div></div>
        ))}
      </div>
      <ul className="mt-6 grid gap-2">
        {summary.picks.map((p, i) => (
          <li key={p.n} className="panel flex items-center gap-3 px-4 py-3 text-sm">
            <span className="text-lg">{p.correct ? '🟩' : '🟥'}</span>
            <span className="flex-1">
              <span className="block font-semibold">{rounds[i].q}</span>
              <span style={{ color: 'var(--muted)' }}>You: {rounds[i][p.choice]} · Crowd: {rounds[i][p.majority]} ({Math.max(p.split.a, p.split.b)}%)</span>
            </span>
            <span className="font-bold text-accent">+{p.points}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" onClick={copy}>{copied ? 'Copied' : 'Copy emoji scorecard'}</button>
        <span className="text-xl tracking-widest">{summary.scorecard}</span>
      </div>
    </div>
  );
}

function Thread({ summary }) {
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const load = () => api.comments().then((d) => setComments(d.comments)).catch(() => {});
  useEffect(() => { load(); }, []);
  const post = async () => {
    setErr('');
    try {
      const t = text.trim() || `${summary.scorecard} ${summary.correct}/5`;
      await api.comment(t, localStorage.getItem('hm_name') || '');
      setText(''); load();
    } catch (e) { setErr(e.message); }
  };
  return (
    <section className="panel mt-4 p-5">
      <h3 className="text-lg font-bold">Defend your pick</h3>
      <p className="mb-3 text-sm" style={{ color: 'var(--muted)' }}>Post one sentence on your most controversial call. Leave it empty to post just your scorecard.</p>
      <textarea className="field" rows={2} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder="I stand by it because…" />
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-sm" style={{ color: '#ff8da1' }}>{err}</span>
        <button className="btn btn-outline" onClick={post}>Post comment</button>
      </div>
      <ul className="mt-4 grid gap-3">
        {comments.map((c, i) => (
          <li key={i} className="rounded-xl border border-[var(--line)] bg-black/20 p-3 text-sm">
            <div className="mb-1 flex justify-between"><b>{c.name}</b><span>{c.scorecard}</span></div>
            <p style={{ color: 'var(--muted)' }}>{c.text}</p>
          </li>
        ))}
        {!comments.length && <li className="text-sm" style={{ color: 'var(--muted-2)' }}>No comments yet. Be the first.</li>}
      </ul>
    </section>
  );
}

function Submit() {
  const [f, setF] = useState({ q: '', a: '', b: '' });
  const [msg, setMsg] = useState(null);
  const go = async () => {
    try { await api.submit(f.q, f.a, f.b); setMsg({ ok: true, t: 'Submitted. It joins the queue for a future day.' }); setF({ q: '', a: '', b: '' }); }
    catch (e) { setMsg({ ok: false, t: e.message }); }
  };
  return (
    <section className="panel mt-4 p-5">
      <h3 className="text-lg font-bold">Write tomorrow's dilemma</h3>
      <div className="mt-3 grid gap-2">
        <input className="field" maxLength={90} placeholder="The question, e.g. Cereal order" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <input className="field" maxLength={40} placeholder="Option A" value={f.a} onChange={(e) => setF({ ...f, a: e.target.value })} />
          <input className="field" maxLength={40} placeholder="Option B" value={f.b} onChange={(e) => setF({ ...f, b: e.target.value })} />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-sm" style={{ color: msg?.ok ? 'var(--accent)' : '#ff8da1' }}>{msg?.t}</span>
        <button className="btn btn-outline" onClick={go}>Submit dilemma</button>
      </div>
    </section>
  );
}

export default function App() {
  const [st, setSt] = useState(null);
  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState(null);
  const [cur, setCur] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const planet = useRef(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { planet.current = mountPlanet(document.getElementById('planet'), { reduced }); } catch (e) { console.warn('WebGL unavailable', e); }
    api.state().then((d) => {
      setSt(d); setResults(d.results); setSummary(d.summary);
      setCur(d.done ? 5 : d.results.length);
    }).catch((e) => setErr(e.message));
    return () => planet.current && planet.current.dispose();
  }, []);

  useEffect(() => { planet.current && planet.current.setProgress(Math.min(cur, 5) / 5); }, [cur]);

  const pick = async (choice) => {
    setBusy(true); setErr('');
    try {
      const d = await api.vote(cur + 1, choice);
      setResults((r) => [...r, d.result]);
      if (d.summary) setSummary(d.summary);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const revealed = results[cur];
  const done = cur >= 5 && summary;

  return (
    <div style={{ background: 'radial-gradient(125% 62% at 50% -10%, rgba(4,6,15,.82) 0%, rgba(4,6,15,.28) 44%, transparent 68%)', minHeight: '100vh' }}>
      <Nav streak={summary ? summary.streak : st ? st.streak : 0} />
      <main className="mx-auto max-w-[640px] px-5 pb-24 pt-6">
        <header className="rise mb-8 text-center" style={rd(60)}>
          <h1 className="mx-auto text-[clamp(30px,5vw,50px)] font-extrabold leading-[1.04] tracking-[-.03em]" style={{ textShadow: '0 2px 50px rgba(0,0,0,.55)' }}>
            Don't pick your favorite.<br />Pick what Reddit thinks will <em style={{ fontStyle: 'normal', background: 'linear-gradient(180deg,var(--accent),var(--accent-2))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>win</em>.
          </h1>
        </header>

        {!st && !err && <div className="glass p-8 text-center" style={{ color: 'var(--muted)' }}>Loading today's board…</div>}
        {err && !st && <div className="glass p-8 text-center">Couldn't reach the server. {err}</div>}

        {st && (
          <div className="rise" style={rd(180)}>
            <div className="glass p-6 sm:p-8">
              {!done && <div className="mb-6"><Progress results={results} current={cur} /></div>}
              {done ? (
                <Summary summary={summary} rounds={st.rounds} />
              ) : (
                <Round
                  key={cur}
                  round={st.rounds[cur]}
                  result={revealed}
                  busy={busy}
                  onPick={pick}
                  isLast={cur === 4}
                  runStreak={revealed ? revealed.runStreak : 0}
                  onNext={() => setCur(cur + 1)}
                />
              )}
              {err && <p className="mt-4 text-sm" style={{ color: '#ff8da1' }}>{err}</p>}
            </div>
            {done && <><Thread summary={summary} /><Submit /></>}
          </div>
        )}
        <p className="mt-10 text-center text-sm" style={{ color: 'var(--muted-2)' }}>© {new Date().getFullYear()} HiveMind Daily — new board every day at 00:00 UTC.</p>
      </main>
    </div>
  );
}
