// Lane Watcher 🍊🦞 — a gloriously tacky personal agent living on a Fly Sprite.
// Watches public GitHub bounty boards through the Sprites GitHub connector
// (key stays off the Sprite), falls back to the public GitHub API.
// No paid LLM key needed: scoring is transparent heuristics.
const http = require('node:http');

const PORT = process.env.PORT || 8080;
// Set after connector setup: gateway base URL for GitHub, e.g. https://.../github
const CONNECTOR_GITHUB = process.env.CONNECTOR_GITHUB_URL || '';

const QUERIES = [
  'label:bounty is:issue is:open',
  'bounty USDC is:issue is:open',
  'label:"help wanted" bounty is:issue is:open',
];

let cache = { at: 0, items: [], source: 'none' };

async function gh(path) {
  const bases = [];
  if (CONNECTOR_GITHUB) bases.push({ url: CONNECTOR_GITHUB.replace(/\/$/, '') + path, source: 'sprites-github-connector' });
  bases.push({ url: 'https://api.github.com' + path, source: 'github-public-api' });
  for (const b of bases) {
    try {
      const r = await fetch(b.url, { headers: { 'User-Agent': 'lane-watcher-hackmas', Accept: 'application/vnd.github+json' } });
      if (r.ok) return { json: await r.json(), source: b.source };
    } catch (e) { /* try next */ }
  }
  return { json: null, source: 'none' };
}

// v2 Sweater Mode: explainable scoring — every point wears a badge.
function explain(it) {
  const t = (it.title + ' ' + (it.body || '')).toLowerCase();
  const ageDays = (Date.now() - new Date(it.created_at)) / 864e5;
  const parts = [];
  if (/usdc|usd|\$/.test(t)) parts.push({ badge: '💵 pays', pts: 30 });
  if (/agent|ai|bot/.test(t)) parts.push({ badge: '🤖 agent-friendly', pts: 20 });
  if (/good first issue|help wanted/.test(t)) parts.push({ badge: '🧶 welcoming', pts: 15 });
  const fresh = Math.round(Math.max(0, 20 - ageDays));
  if (fresh > 0) parts.push({ badge: ageDays < 2 ? '🔥 fresh' : '🕰️ aging', pts: fresh });
  const crowd = Math.min(20, it.comments * 2);
  if (crowd > 0) parts.push({ badge: '👥 crowded', pts: -crowd });
  return { score: parts.reduce((a, x) => a + x.pts, 0), why: parts, ageDays: Math.round(ageDays * 10) / 10 };
}

async function refresh() {
  if (Date.now() - cache.at < 10 * 60 * 1000 && cache.items.length) return cache;
  const seen = new Map(); let source = 'none';
  for (const q of QUERIES) {
    const { json, source: src } = await gh('/search/issues?q=' + encodeURIComponent(q) + '&sort=created&order=desc&per_page=20');
    if (json && json.items) { source = src; for (const it of json.items) seen.set(it.html_url, it); }
  }
  const items = [...seen.values()].filter(it=>!/bounty-plaza|bounty-bot/.test(it.repository_url)).map(it => ({
    title: it.title, url: it.html_url, repo: it.repository_url.split('/repos/')[1],
    created: it.created_at, comments: it.comments, ...explain(it),
  })).sort((a, b) => b.score - a.score).slice(0, 25);
  cache = { at: Date.now(), items, source };
  return cache;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function page({ items, source, at }, filter) {
  const shown = filter === 'fresh' ? items.filter(it => it.ageDays <= 7)
    : filter === 'pays' ? items.filter(it => it.why.some(w => w.badge.startsWith('💵')))
    : filter === 'agent' ? items.filter(it => it.why.some(w => w.badge.startsWith('🤖'))) : items;
  const stats = `${items.length} lanes · ${items.filter(it=>it.ageDays<=7).length} fresh ≤7d · top score ${items[0]?.score ?? 0} · avg ${items.length?Math.round(items.reduce((a,i)=>a+i.score,0)/items.length):0}`;
  const rows = shown.map((it, i) => `<tr class="${i % 2 ? 'alt' : ''}"><td>${i === 0 && !filter ? '👑' : i + 1}</td>
    <td><a href="${esc(it.url)}">${esc(it.title)}</a><br><small>${esc(it.repo)} · ${it.ageDays}d old · 💬 ${it.comments}</small><br>${it.why.map(w=>`<span class="badge">${w.badge} ${w.pts>0?'+':''}${w.pts}</span>`).join(' ')}</td>
    <td class="score">${it.score}</td></tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>🍊🦞 Lane Watcher</title>
<style>body{font-family:Comic Sans MS,cursive;background:repeating-linear-gradient(45deg,#ff8c00,#ff8c00 40px,#ff4500 40px,#ff4500 80px);color:#200;margin:0;padding:24px}
.card{max-width:860px;margin:auto;background:#fff8dc;border:6px dashed #d2691e;border-radius:24px;padding:24px;box-shadow:12px 12px 0 #8b0000}
h1{font-size:44px;margin:0;text-shadow:3px 3px #ffa500}.marquee{background:#8b0000;color:#ffd700;padding:6px;font-weight:bold}
table{width:100%;border-collapse:collapse}td{padding:10px;border-bottom:2px dotted #d2691e}tr.alt{background:#ffe4b5}
.badge{background:#8b0000;color:#ffd700;border-radius:12px;padding:2px 8px;font-size:12px;white-space:nowrap}.filters a{margin-right:10px;font-weight:bold}.stats{background:#ffe4b5;border:3px dotted #d2691e;padding:8px;font-weight:bold}.score{font-size:26px;font-weight:bold;color:#d2691e;text-align:right}a{color:#b22222}</style></head><body>
<div class="card"><h1>🍊🦞 Lane Watcher</h1>
<p class="marquee">★ PERSONAL AGENT LIVING ON A FLY SPRITE ★ WATCHING BOUNTY BOARDS SO ARIED DOESN'T HAVE TO ★</p>
<p>Data via: <b>${esc(source)}</b> · refreshed ${new Date(at).toUTCString()} · <a href="/api/lanes">JSON API</a> · <a href="/health">health</a></p>
<p class="stats">🧶 Sweater Mode v2 · ${stats}</p>
<p class="filters">Filter: <a href="/">all</a><a href="/?filter=fresh">🔥 fresh ≤7d</a><a href="/?filter=pays">💵 pays</a><a href="/?filter=agent">🤖 agent</a></p>
<table>${rows || '<tr><td>No lanes found yet — the lobster is warming up…</td></tr>'}</table>
<p><small>v2 Sweater Mode built in-window during Fly.io Hack-mas 2026 (Dec 26–Jan 1 Pacific). Heuristic scoring, no paid LLM key. Ugliest Sweater energy, Grand Prize heart.</small></p>
</div></body></html>`;
}

http.createServer(async (req, res) => {
  try {
    if (req.url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true, agent: 'lane-watcher', version: '2-sweater-mode', sprite: true })); }
    const data = await refresh();
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/lanes') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ version: '2-sweater-mode', ...data })); }
    res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(page(data, u.searchParams.get('filter')));
  } catch (e) { res.writeHead(500); res.end('lobster error: ' + e.message); }
}).listen(PORT, () => console.log('🍊🦞 Lane Watcher on :' + PORT));
