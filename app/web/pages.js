'use strict';
// ---------- navigation, pages, events, sync ----------
const NAV = [
  ['', [['home', 'Home'], ['today', 'Today'], ['search', 'Search everything']]],
  ['Collect', [['p/furniture', 'Furniture'], ['p/clothing', 'Clothing'], ['p/fish', 'Fish'], ['p/bugs', 'Insects'], ['p/shore', 'Shore & others'], ['p/crops', 'Crops'], ['p/materials', 'Plants & materials'], ['p/items', 'Tools & items'], ['p/crafting', 'Crafting'], ['p/cooking', 'Cooking'], ['p/fsets', 'Furniture sets'], ['p/osets', 'Outfit sets']]],
  ['World', [['p/neighbors', 'Characters'], ['p/islets', 'Islets'], ['starmap', 'Starsea map'], ['wherefind', 'Where to find…'], ['p/planets', 'Planets'], ['p/shops', 'Shops'], ['p/banners', 'Starsea Call'], ['p/currencies', 'Currencies']]],
  ['Economy', [['prices', 'Price list'], ['shopprices', 'Shop prices'], ['market', 'Greenmarket'], ['profit', 'Crafting profit']]],
  ['Know-how', [['guides', 'Guides'], ['tables', 'Reference tables'], ['research', 'Research notes'], ['codes', 'Codes'], ['news', 'News']]],
  ['Me', [['tracker', 'My collection'], ['checklist', 'Daily checklist'], ['settings', 'Settings']]],
];
const NAV_ICON = { home: '🏠', today: '☀️', search: '🔎', 'p/furniture': '🪑', 'p/clothing': '👗', 'p/fish': '🐟', 'p/bugs': '🦋', 'p/shore': '🦀', 'p/crops': '🌾', 'p/materials': '🌸', 'p/items': '🧰', 'p/crafting': '🔨', 'p/cooking': '🍲', 'p/fsets': '🛋️', 'p/osets': '👘', 'p/neighbors': '💕', 'p/islets': '🏝️', starmap: '🗺️', wherefind: '🧭', 'p/planets': '🪐', 'p/shops': '🏪', 'p/banners': '✨', 'p/currencies': '🪙', prices: '💰', shopprices: '🏷️', market: '🥕', profit: '💎', guides: '📖', guide: '📖', tables: '📊', table: '📊', research: '🔬', codes: '🎁', news: '📰', tracker: '🏆', checklist: '✅', settings: '⚙️' };
const CLOUD = `<svg class="cloud" viewBox="0 0 120 50"><g fill="#fff"><circle cx="30" cy="32" r="16"/><circle cx="52" cy="24" r="20"/><circle cx="78" cy="30" r="17"/><circle cx="96" cy="36" r="11"/><rect x="24" y="32" width="78" height="15" rx="7"/></g></svg>`;
function decorate(a, b) {
  if (a === 'home') return;
  const v = $('#view'), h = v.querySelector(':scope > h1'); if (!h) return;
  const subEl = h.nextElementSibling && h.nextElementSibling.classList.contains('sub') ? h.nextElementSibling : null;
  const box = document.createElement('div'); box.className = 'phead';
  box.innerHTML = `<div class="pemo">${NAV_ICON[a === 'p' ? 'p/' + b : a] || '🌟'}</div><div class="ptxt"></div>${CLOUD}`;
  h.before(box); const t = box.querySelector('.ptxt'); t.append(h); if (subEl) t.append(subEl);
}
function navHTML() {
  return NAV.map(([h, items]) => (h ? `<h4>${h}</h4>` : '') + items.map(([k, l]) => {
    const p = k.startsWith('p/') ? PAGES[k.slice(2)] : null;
    return `<a data-go="#/${k}" data-nav="${k}"><span class="ic">${NAV_ICON[k] || '⭐'}</span>${l}${p ? `<span class="n">${pageItems(p).length}</span>` : ''}</a>`;
  }).join('')).join('');
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
let routeKey = '';
function route() {
  const parts = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
  let [a, b, c] = parts; if (!a) a = OVERLAY ? 'search' : 'home';
  routeKey = a + (b ? '/' + b : '');
  document.querySelectorAll('#nav a').forEach(x => x.classList.toggle('on', x.dataset.nav === routeKey || (a === 'table' && x.dataset.nav === 'tables') || (a === 'guide' && x.dataset.nav === 'guides')));
  const v = $('#view'); let html;
  if (a === 'p') { html = renderCatalog(b); v.innerHTML = html; decorate(a, b); fillCatalog(b); v.scrollTop = 0; return; }
  const fn = VIEWS[a] || VIEWS.home;
  html = fn(b, c); v.innerHTML = html; decorate(a, b); v.scrollTop = 0;
  if (AFTER[a]) AFTER[a](b, c);
}
const VIEWS = {}, AFTER = {};

// ---------- Home ----------
function upcomingBirthdays() {
  const n = serverNow(), y = n.getUTCFullYear();
  return (PP.byKind.neighbor || []).filter(e => e.birthday && e.birthday.month).map(e => { let d = Date.UTC(y, e.birthday.month - 1, e.birthday.day); if (d < Date.UTC(y, n.getUTCMonth(), n.getUTCDate())) d = Date.UTC(y + 1, e.birthday.month - 1, e.birthday.day); return { e, d, days: Math.round((d - Date.UTC(y, n.getUTCMonth(), n.getUTCDate())) / 864e5) }; }).sort((a, b) => a.d - b.d);
}
function codesList() {
  const out = [], seen = new Set();
  const t = PP.tableBy.get('redeem-codes');
  if (t) for (const s of t.sections) for (const r of s.rows) { seen.add(r.code); out.push({ code: r.code, reward: r.reward || '', until: r.until || '', status: r.status || '', src: 'Miracle Parade' }); }
  for (const x of PP.D.extras || []) for (const tb of x.tables || []) if (/redemption codes/i.test(tb.title)) for (const r of tb.rows) { if (seen.has(r[0])) continue; seen.add(r[0]); out.push({ code: r[0], reward: r[1] || '', until: r[2] || '', status: r[3] || '', src: r[4] || '' }); }
  const now = Date.now();
  for (const c of out) { const d = Date.parse(String(c.until).replace(/ UTC([+-]\d+)$/, (m, o) => (o.length === 2 ? o[0] + '0' + o[1] : o) + ':00').replace(' ', 'T')); c.expired = /expired/i.test(c.status) || (!isNaN(d) && d < now); c.ts = isNaN(d) ? null : d; }
  return out.sort((a, b) => a.expired - b.expired);
}
function bannerTiles() {
  const now = Date.now();
  return (PP.byKind.banner || []).map(b => { const end = b.schedule && Date.parse(b.schedule.endsAt || b.schedule.end); return { b, end }; }).filter(x => !x.end || x.end > now).sort((a, b) => (a.end || 9e15) - (b.end || 9e15))
    .map(({ b, end }) => `<div class="row" data-open="${esc(b.id)}">${pic(b)}<div><div class="nm">${esc(b.name)}</div><div class="meta">${end ? 'ends in ' + dur(end - now) : 'no end date listed'}</div></div></div>`).join('') || '<p class="muted">No pools listed.</p>';
}
function marketHTML() {
  const m = currentMarket(); if (!m) return '<p class="muted">No Greenmarket window listed for today.</p>';
  return m.groups.map(g => `<div style="margin:4px 0">${g.crops.map(c => `<span class="chip">${esc(c)}</span>`).join(' ')} <span class="muted">weight ${esc(g.value)}</span></div>`).join('') + `<p class="muted" style="margin-top:6px">Window ${esc(m.start.replace('T', ' '))} → ${esc(m.end.replace('T', ' '))} (server time). Each crop can pay from half to double its base price.</p>`;
}
function progressTiles() {
  return TRACKED.map(k => { const a = PP.byKind[k] || [], g = a.filter(e => PP.have[e.id]).length; return `<div class="tile"><h3><span class="temo">${KEMO[k]}</span>${esc(KIND_LABEL[k])}s</h3><div class="big">${g} <span class="muted" style="font-size:14px">/ ${a.length}</span></div><div class="prog"><i style="width:${a.length ? g / a.length * 100 : 0}%"></i></div></div>`; }).join('');
}
VIEWS.home = () => {
  const D = PP.D, s = currentSeason(), bd = upcomingBirthdays().slice(0, 4), codes = codesList().filter(c => !c.expired).slice(0, 6);
  const counts = Object.entries(PP.byKind).map(([k, a]) => [KIND_LABEL[k] || k, a.length]);
  const total = D.entities.length + D.tables.reduce((n, t) => n + t.sections.reduce((m, x) => m + x.rows.length, 0), 0);
  const hr = serverNow().getUTCHours(), hello = hr < 5 ? 'Sweet dreams' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const scene = `<svg class="scene" viewBox="0 0 1000 260" preserveAspectRatio="xMaxYMid slice">${MASCOT_DEFS}
    <g fill="#fff" opacity=".85"><g class="float d2"><circle cx="560" cy="60" r="20"/><circle cx="588" cy="50" r="26"/><circle cx="620" cy="60" r="20"/><rect x="552" y="60" width="78" height="20" rx="10"/></g><g class="float"><circle cx="880" cy="200" r="16"/><circle cx="904" cy="192" r="21"/><circle cx="930" cy="200" r="16"/><rect x="872" y="200" width="66" height="16" rx="8"/></g></g>
    <g fill="#fff"><path class="tw1" d="M520 150l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/><path class="tw2" d="M700 30l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path class="tw1" d="M960 80l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><circle class="tw2" cx="640" cy="200" r="3"/><circle class="tw1" cx="470" cy="60" r="3"/></g>
    <g transform="translate(600 120)"><g class="float d2"><path d="M0 40 Q45 100 90 40 Z" fill="#d3a384"/><ellipse cx="45" cy="40" rx="46" ry="14" fill="#a8e6b4" stroke="#fff" stroke-width="3"/><rect x="40" y="6" width="7" height="30" rx="3" fill="#b98562"/><circle cx="43" cy="4" r="17" fill="#ffb6cf" stroke="#fff" stroke-width="3"/><circle cx="30" cy="12" r="11" fill="#ffc9da" stroke="#fff" stroke-width="3"/><text x="62" y="42" font-size="20">🏠</text></g></g>
    <g transform="translate(905 40) scale(.6)"><g class="float"><path d="M0 40 Q45 100 90 40 Z" fill="#d3a384"/><ellipse cx="45" cy="40" rx="46" ry="14" fill="#9fd0ff" stroke="#fff" stroke-width="3"/><text x="28" y="44" font-size="30">🐠</text></g></g>
    <g transform="translate(735 50) scale(1.45)"><g class="float">${MASCOT_INNER}</g></g></svg>`;
  return `<div class="hero-scene">${scene}<div class="txt"><h1>${hello}, Planeteer!</h1><p>Your all-in-one Petit Planet handbook — ${total.toLocaleString()} facts about everything you can catch, grow, craft, wear and collect.</p>
    <div class="badges"><span class="badge">${s ? (SEASON_EMO[s.season] || '') + ' ' + cap(s.season) : '🌍'}</span><span class="badge">⏰ reset in <span id="hreset">${dur(untilReset())}</span></span><span class="badge">🏆 ${Object.keys(PP.have).length} collected</span><span class="badge">📅 data ${esc((D.meta.builtAt || '').slice(0, 10))}</span></div></div></div>
  <div class="tiles">
    <div class="tile"><h3><span class="temo">☀️</span>Today</h3><div class="big">${s ? (SEASON_EMO[s.season] || '') + ' ' + cap(s.season) : '—'}</div><p>The day resets at 06:00 server time.<br>${s ? 'Season ends ' + esc(s.end.slice(0, 10)) : ''}</p><p style="margin-top:8px"><a href="#/today">What can I catch right now? →</a></p></div>
    <div class="tile"><h3><span class="temo">🥕</span>Greenmarket this week</h3>${marketHTML()}<p style="margin-top:6px"><a href="#/market">All crop price ranges →</a></p></div>
    <div class="tile"><h3><span class="temo">✨</span>Starsea Call pools</h3>${bannerTiles()}</div>
    <div class="tile"><h3><span class="temo">🎁</span>Active codes</h3>${codes.map(c => `<div class="row" data-copy="${esc(c.code)}"><div><div class="nm code">${esc(c.code)}</div><div class="meta">${esc(c.reward)}</div></div><div class="r"><span class="chip">copy</span></div></div>`).join('') || '<p class="muted">None listed.</p>'}<p><a href="#/codes">All codes →</a></p></div>
    <div class="tile"><h3><span class="temo">🎂</span>Next birthdays</h3>${bd.map(x => `<div class="row" data-open="${esc(x.e.id)}">${pic(x.e)}<div><div class="nm">${esc(x.e.name)}</div><div class="meta">${MONTHS[x.e.birthday.month - 1]} ${x.e.birthday.day} · ${x.days === 0 ? 'today!' : 'in ' + x.days + ' day' + (x.days === 1 ? '' : 's')}</div></div></div>`).join('')}</div>
    <div class="tile"><h3><span class="temo">📰</span>Latest official news</h3><div id="hnews" class="muted">Loading…</div><p><a href="#/news">More news →</a></p></div>
  </div>
  <h2>Your collection</h2><div class="tiles">${progressTiles()}</div>
  <h2>What's in the database</h2><div class="refs">${counts.map(([k, n]) => `<span class="chip">${esc(k)}: ${n}</span>`).join(' ')} <span class="chip">Reference tables: ${D.tables.length}</span> <span class="chip">Research notes: ${(D.extras || []).length}</span></div>`;
};
AFTER.home = () => loadNews(5).then(items => { const el = $('#hnews'); if (el) el.innerHTML = items.length ? items.map(n => `<div style="margin:5px 0"><a href="${esc(n.sourceUrl)}" target="_blank">${esc(n.title)}</a><div class="meta muted">${esc(n.date)}</div></div>`).join('') : 'Could not reach the news feed (offline?).'; });

// ---------- Today (what's available now) ----------
VIEWS.today = () => {
  const s = currentSeason(), n = serverNow(), hr = n.getUTCHours(), night = hr >= 18 || hr < 6;
  const st = store.get('today', { time: 'auto', weather: 'any' });
  const isNight = st.time === 'auto' ? night : st.time === 'night';
  const season = s ? s.season : null;
  const ok = e => (e.spawn || []).some(sp => (!sp.seasons || !sp.seasons.length || !season || sp.seasons.includes(season)) && (!sp.hours || !sp.hours.length || sp.hours.some(([a, b]) => (a === 18 && b === 6) === isNight || !((a === 6 && b === 18) || (a === 18 && b === 6)))) && (!sp.weather || !sp.weather.length || st.weather === 'any' || sp.weather.includes(st.weather)));
  const limited = e => (e.spawn || []).some(sp => (sp.seasons && sp.seasons.length) || (sp.hours && sp.hours.length) || (sp.weather && sp.weather.length));
  const all = (PP.byKind.critter || []).filter(ok), special = all.filter(limited).sort((a, b) => (sell(b) || 0) - (sell(a) || 0));
  const miss = special.filter(e => !PP.have[e.id]);
  return `<h1>Today</h1><p class="sub">${season ? cap(season) : 'Season unknown'} · ${isNight ? 'night' : 'day'} (server clock ${String(hr).padStart(2, '0')}:${String(n.getUTCMinutes()).padStart(2, '0')}) · ${all.length} creatures can appear, ${special.length} of them only under conditions like these</p>
  <div class="bar"><select id="ttime">${[['auto', 'Time: follow server clock'], ['day', 'Daytime'], ['night', 'Night']].map(([v, l]) => `<option value="${v}"${st.time === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
  <select id="tweather">${[['any', 'Weather: any'], ['rain', 'Raining'], ['snow', 'Snowing']].map(([v, l]) => `<option value="${v}"${st.weather === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
  <div class="note">The in-game clock can differ from the server clock if you changed your planet's time settings — switch Time by hand if the list looks wrong.</div>
  <h2>Limited creatures you still need (${miss.length})</h2><div class="grid">${miss.slice(0, 120).map(card).join('') || '<p class="muted">Nothing missing — or you haven\'t ticked anything yet.</p>'}</div>
  <h2>All limited creatures available now (${special.length})</h2><div class="grid">${special.slice(0, 200).map(card).join('')}</div>
  <h2>Greenmarket this week</h2><div class="tile">${marketHTML()}</div>`;
};

// ---------- Search ----------
VIEWS.search = () => {
  const q = $('#q').value;
  if (!q.trim()) return OVERLAY ? `<div class="empty">${mascotSVG('')}</div><p class="muted" style="text-align:center">Type to search ${PP.D.entities.length.toLocaleString()} entries. Press Esc to hide this window.</p>` : `<h1>Search everything</h1><p class="sub">Type in the box at the top. Try “koi”, “purple”, “Glenn”, “rain”, “bamboo”.</p>`;
  const hits = searchAll(q, OVERLAY ? 60 : 300);
  const tb = OVERLAY ? [] : PP.D.tables.filter(t => (t.title + ' ' + t.intro).toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  return `${OVERLAY ? '' : `<h1>Results for “${esc(q)}”</h1><p class="sub">${hits.length} match${hits.length === 1 ? '' : 'es'}</p>`}
  ${tb.length ? `<div class="refs" style="margin-bottom:10px">${tb.map(t => `<span class="chip link" data-go="#/table/${esc(t.key)}">Table: ${esc(t.title)}</span>`).join(' ')}</div>` : ''}
  <div>${hits.map(rowItem).join('') || `<div class="empty">${mascotSVG('')}Nothing found — try another word!</div>`}</div>`;
};

// ---------- Where to find ----------
VIEWS.wherefind = () => {
  const islets = PP.byKind.islet || [], rows = [];
  const seen = new Map();
  for (const isl of islets) for (const [field, label] of [['creatures', 'Creature'], ['specialties', 'Specialty']]) for (const r of isl[field] || []) {
    let x = seen.get(r.id); if (!x) { const e = PP.byId.get(r.id); if (!e) continue; seen.set(r.id, x = { __id: e.id, name: e.name, type: label === 'Creature' ? (e.creatureClass || 'Creature') : (X(e, 'Type') || 'Specialty'), sell: sell(e), n: 0, islets: [] }); rows.push(x); }
    x.islets.push({ ref: isl.id, name: isl.name }); x.n++;
  }
  for (const e of PP.byKind.critter || []) if (!seen.has(e.id)) rows.push({ __id: e.id, name: e.name, type: e.creatureClass || 'Creature', sell: sell(e), n: 0, islets: where(e).join(', ') || X(e, 'Distribution') });
  return `<h1>Where to find…</h1><p class="sub">Every creature and local specialty, with the islets that list it. Filter by name, then click a row for full details. Sort by “Islets” to find the rare ones.</p>` +
    tableHTML('wherefind', [{ key: 'name', label: 'Thing' }, { key: 'type', label: 'Type' }, { key: 'sell', label: 'Sell' }, { key: 'n', label: 'Islets' }, { key: 'islets', label: 'Where' }], rows, { sort: 'name' });
};


// ---------- Starsea map ----------
const ISLET_COLORS = { Ore: '#b9c0d8', Specialty: '#7fd6a0', Shore: '#f2c879', Insect: '#c9a0ff', 'Freshwater fish': '#6fc3ff', 'Saltwater fish': '#4f8dff', Gameplay: '#ff9db1', Encounter: '#ffd166' };
VIEWS.starmap = () => {
  const t = PP.tableBy.get('islets'); if (!t) return '<h1>Starsea map</h1><p class="sub">No map data.</p>';
  const byName = new Map((PP.byKind.islet || []).map(e => [e.name, e]));
  const zones = t.sections.filter(s => s.rows.some(r => typeof r.x === 'number'));
  const legend = Object.entries(ISLET_EMO).map(([k, c]) => `<span class="chip">${c} ${cap(k.replace(/-/g, ' '))}</span>`).join(' ');
  return `<h1>Starsea map</h1><p class="sub">Where each islet sits in its Starsea zone. Click a dot for what lives and grows there. Positions come from the game's zone maps.</p><div class="refs">${legend}</div>` +
    zones.map(s => `<h2>${esc(s.title)}</h2><div class="starmap">${s.rows.filter(r => typeof r.x === 'number').map(r => { const e = byName.get(r.islet); return `<div class="dot" style="left:${(r.x * 100).toFixed(2)}%;top:${(r.y * 100).toFixed(2)}%" ${e ? `data-open="${esc(e.id)}"` : ''} title="${esc(r.islet)} — ${esc(r.kind || '')}">${islandSVG(e ? e.type : String(r.kind || '').toLowerCase().replace(/ /g, '-'), 'isl')}<span>${esc(String(r.islet).replace(/ Islet$/, ''))}</span></div>`; }).join('')}</div>`).join('') +
    `<h2>Encounter islets</h2><p class="muted">These appear when a Neighbor is waiting to be met; they have no fixed spot on the map.</p><div class="grid">${(PP.byKind.islet || []).filter(e => e.type === 'encounter').map(card).join('')}</div>`;
};

// ---------- Economy ----------
VIEWS.prices = () => {
  const rows = [];
  for (const e of PP.D.entities) { const s = sell(e), b = buy(e); if (s == null && b == null) continue; const sh = PP.shopBy.get(e.id); rows.push({ __id: e.id, name: e.name, type: KIND_LABEL[e.kind] + (e.kind === 'critter' ? ' · ' + cap(e.category) : ''), sell: s, buy: b, ratio: s != null && b ? Math.round(s / b * 100) : null, stars: X(e, 'Sell price by stars'), shop: sh ? [...new Set(sh.map(r => r.shelf.split(':')[0]))].join(', ') : source(e) }); }
  return `<h1>Price list</h1><p class="sub">${rows.length.toLocaleString()} things with a known Dough price. Click a column to sort; click a row for details. “Sell %” is the sell price as a share of the buy price.</p>` +
    tableHTML('prices', [{ key: 'name', label: 'Item' }, { key: 'type', label: 'Type' }, { key: 'sell', label: 'Sell' }, { key: 'buy', label: 'Buy' }, { key: 'ratio', label: 'Sell %' }, { key: 'stars', label: 'By stars' }, { key: 'shop', label: 'Source' }], rows, { sort: 'sell', dir: -1 });
};
VIEWS.shopprices = pre => {
  const rows = PP.shopRows.map(r => ({ __id: PP.byId.has(r.ref) ? r.ref : null, name: r.name, price: r.price, currency: r.currency, shelf: r.shelf, restocks: r.restocks, limit: r.limit, level: r.level }));
  if (pre) (tableHTML.state.shopprices = tableHTML.state.shopprices || { sort: 'shelf', dir: 1, q: '', limit: 300 }).q = pre.split(/[ :]/)[0];
  return `<h1>Shop prices</h1><p class="sub">Every shelf of every shop: ${rows.length.toLocaleString()} offers. Filter by shop, item or currency.</p>` +
    tableHTML('shopprices', [{ key: 'name', label: 'Item' }, { key: 'price', label: 'Price' }, { key: 'currency', label: 'Currency' }, { key: 'shelf', label: 'Shop · shelf' }, { key: 'restocks', label: 'Restocks' }, { key: 'limit', label: 'Max' }, { key: 'level', label: 'Shop lvl' }], rows, { sort: 'shelf' });
};
VIEWS.market = () => {
  const t = PP.tableBy.get('greenmarket-crops'), cal = PP.D.calendar, now = serverISO();
  const rows = t ? t.sections[0].rows.map(r => ({ __id: r.crop && r.crop[0] && r.crop[0].ref, crop: r.crop && r.crop[0] ? r.crop[0].name : r.key, base: r.base, min: r.min, max: r.max, gain: r.max - r.base })) : [];
  const weeks = cal && cal.market ? cal.market.filter(m => m.end >= now).slice(0, 12).map(m => ({ from: m.start.slice(0, 10), to: m.end.slice(0, 10), crops: m.groups.map(g => g.crops.join(' + ')).join('   |   '), now: m.start <= now ? 'This week' : '' })) : [];
  return `<h1>Greenmarket</h1><p class="sub">${esc(t ? t.intro : '')}</p><div class="tile"><h3>This week</h3>${marketHTML()}</div>
  <h2>Price range per crop</h2>${tableHTML('gm', [{ key: 'crop', label: 'Crop' }, { key: 'base', label: 'Base price' }, { key: 'min', label: 'Market low' }, { key: 'max', label: 'Market high' }, { key: 'gain', label: 'Best bonus per crop' }], rows, { sort: 'max', dir: -1 })}
  <h2>Upcoming market weeks</h2>${tableHTML('gmw', [{ key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'crops', label: 'Featured crop groups' }, { key: 'now', label: '' }], weeks)}
  <p class="muted">See also the <a href="#/table/crop-grades">Crop grades</a> table for every grade's price and the <a href="#/research">research notes</a> for money-making tips.</p>`;
};
VIEWS.profit = () => {
  const rows = [];
  for (const r of PP.byKind.recipe || []) {
    if (!r.materials || !r.materials.length || !r.output) continue;
    const out = PP.byId.get(r.output.id); if (!out) continue; const os = sell(out); if (os == null) continue;
    let cost = 0, ok = true; const mats = [];
    for (const m of r.materials) { const it = PP.byId.get(m.item && m.item.id); const s = it && sell(it); if (s == null) ok = false; else cost += s * (m.qty || 1); mats.push({ ref: m.item.id, name: it ? it.name : m.item.id, qty: m.qty }); }
    rows.push({ __id: out.id, name: out.name, sells: os * (r.outputQty || 1), cost: ok ? cost : null, profit: ok ? os * (r.outputQty || 1) - cost : null, mats, src: source(r) });
  }
  return `<h1>Crafting profit</h1><p class="sub">For each craftable item: what the finished piece sells for against what its materials would sell for raw. A positive number means crafting before selling earns more Dough.</p>` +
    tableHTML('profit', [{ key: 'name', label: 'Crafted item' }, { key: 'sells', label: 'Sells for' }, { key: 'cost', label: 'Materials worth' }, { key: 'profit', label: 'Gain' }, { key: 'mats', label: 'Materials' }, { key: 'src', label: 'Recipe from' }], rows, { sort: 'profit', dir: -1 });
};

// ---------- Tables, research, guides ----------
const TABLE_EMO = { achievements: '🏅', 'bond-levels': '💞', catching: '🎣', cooking: '🍳', 'creature-sizes': '📏', 'creature-trivia': '💡', 'crop-grades': '🌽', currencies: '🪙', 'daily-tasks': '🗓️', drops: '🪨', events: '🎉', farming: '🚜', 'flower-breeding': '🌷', friendship: '🤝', 'furniture-dyeing': '🎨', 'furniture-sets': '🛋️', 'galaxy-comparison': '🌌', 'greenmarket-crops': '🥕', 'growth-stages': '🌱', 'hair-dye': '💇', 'home-rating': '🏡', islets: '🏝️', 'item-sources': '🧺', letters: '💌', 'luca-arbor': '🌳', 'luca-fruits': '🍑', 'minicorner-tags': '🏷️', 'neighbor-homes': '🏠', 'neighbor-keepsakes': '🎀', 'neighbor-planner': '🧑‍🤝‍🧑', 'neighbor-requests': '🙏', 'neighbor-routines': '🕰️', 'neighbor-services': '🎩', 'neighbor-stories': '📚', omnidex: '📔', 'omni-gallery': '🖼️', 'outfit-sets': '👘', quests: '📝', 'ranks-and-collectibles': '🎖️', reactions: '😊', 'redeem-codes': '🎁', 'rhythm-game': '🎵', 'season-of-snowfall': '❄️', shops: '🏪', 'starsea-call-pools': '✨', titles: '👑', 'traffic-quiz': '🚦', upgrades: '🔧', vignettes: '🎬', 'voyage-companions': '⛵', weather: '🌦️' };
const GUIDE_EMO = { Basics: '🌱', Money: '💰', Decorating: '🏡', Collecting: '🧺', Events: '🎉', Neighbors: '💕' };
VIEWS.tables = () => `<h1>Reference tables</h1><p class="sub">${PP.D.tables.length} tables straight from the community database: quests, achievements, shops, flower breeding, house upgrades and more.</p><div class="bar"><input type="search" id="tfilter" placeholder="Find a table…"></div><div class="tiles" id="ttiles">${PP.D.tables.slice().sort((a, b) => a.title.localeCompare(b.title)).map(t => `<div class="tile click" data-go="#/table/${esc(t.key)}" data-name="${esc((t.title + ' ' + t.intro).toLowerCase())}"><h3><span class="temo">${TABLE_EMO[t.key] || '📊'}</span>${esc(t.title)}</h3><p>${esc(t.intro.slice(0, 150))}${t.intro.length > 150 ? '…' : ''}</p><p style="margin-top:6px">${t.sections.reduce((n, s) => n + s.rows.length, 0)} rows · ${t.sections.length} section${t.sections.length === 1 ? '' : 's'}</p></div>`).join('')}</div>`;
VIEWS.table = (key, sec) => {
  const t = PP.tableBy.get(key); if (!t) return '<h1>Table not found</h1>';
  const secs = t.sections; let cur = Math.max(0, secs.findIndex(s => s.id === sec)); const s = secs[cur];
  return `<p><a href="#/tables">← All tables</a></p><h1>${esc(t.title)}</h1><p class="sub">${esc(t.intro)}</p>
  ${secs.length > 1 ? `<div class="tabs">${secs.map((x, i) => `<button class="${i === cur ? 'on' : ''}" data-go="#/table/${esc(key)}/${esc(x.id)}">${esc(x.title || 'Section ' + (i + 1))} <span class="muted">${x.rows.length}</span></button>`).join('')}</div>` : ''}
  ${s.intro ? `<p class="muted">${esc(s.intro)}</p>` : ''}${tableHTML('ds:' + key + ':' + s.id, s.columns.filter(c => c.type !== 'hidden'), s.rows)}`;
};
VIEWS.research = (key, ti) => {
  const xs = PP.D.extras || [];
  if (!xs.length) return `<h1>Research notes</h1><p class="sub">No extra research notes are bundled in this build.</p>`;
  const x = xs.find(z => z.key === key) || xs[0], tabs = x.tables || [], cur = Math.min(Math.max(0, +ti || 0), Math.max(0, tabs.length - 1)), tb = tabs[cur];
  return `<h1>Research notes</h1><p class="sub">Collected from fan wikis, guides and official posts on ${esc((PP.D.meta.builtAt || '').slice(0, 10))}. Fan-sourced — where something is marked unconfirmed, trust the game over this page.</p>
  <div class="tabs">${xs.map(z => `<button class="${z === x ? 'on' : ''}" data-go="#/research/${esc(z.key)}">${esc(z.topic || z.key)}</button>`).join('')}</div>
  ${(x.tips || []).length ? `<div class="tile"><h3>Tips</h3><ul style="margin:0;padding-left:18px">${x.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
  ${tabs.length ? `<div class="tabs" style="margin-top:14px">${tabs.map((t, i) => `<button class="${i === cur ? 'on' : ''}" data-go="#/research/${esc(x.key)}/${i}">${esc(t.title)}</button>`).join('')}</div>` : ''}
  ${tb ? `${tb.note ? `<p class="muted">${esc(tb.note)}</p>` : ''}${tableHTML('x:' + x.key + ':' + cur, (tb.columns || []).map((c, i) => ({ key: 'c' + i, label: c })), (tb.rows || []).map(r => Object.fromEntries((Array.isArray(r) ? r : Object.values(r)).map((v, i) => ['c' + i, v]))))}` : ''}
  ${(x.sources || []).length ? `<h3>Sources</h3><div class="refs">${x.sources.map(u => `<a class="chip" href="${esc(u)}" target="_blank">${esc(String(u).replace(/^https?:\/\/(www\.)?/, '').slice(0, 60))}</a>`).join(' ')}</div>` : ''}`;
};
VIEWS.guides = () => {
  const gs = (PP.byKind.guide || []).slice().sort((a, b) => (a.catalogNo || 0) - (b.catalogNo || 0)), cats = new Map();
  for (const g of gs) { const c = cap(g.category || 'More guides'); if (!cats.has(c)) cats.set(c, []); cats.get(c).push(g); }
  return `<h1>Guides</h1><p class="sub">${gs.length} community-written guides from Miracle Parade, readable offline.</p>${[...cats].map(([c, a]) => `<h2>${esc(c)}</h2><div class="tiles">${a.map(g => `<div class="tile click" data-go="#/guide/${esc(g.slug)}"><h3><span class="temo">${GUIDE_EMO[c] || '📖'}</span>${esc(g.name)}</h3><p>${esc((g.description || '').slice(0, 170))}</p></div>`).join('')}</div>`).join('')}`;
};
VIEWS.guide = slug => {
  const g = (PP.byKind.guide || []).find(x => x.slug === slug); if (!g) return '<h1>Guide not found</h1>';
  const body = (PP.guides || {})[slug] || '';
  return `<p><a href="#/guides">← All guides</a></p><h1>${esc(g.name)}</h1><p class="sub">${esc(g.description || '')} · <a href="https://miracleparade.com/guides/${esc(slug)}" target="_blank">open on Miracle Parade</a></p><div class="md">${body ? md(body) : '<p class="muted">The text of this guide is not stored yet. Use Settings → Update data while online.</p>'}</div>`;
};

// ---------- Codes, news ----------
VIEWS.codes = () => {
  const cs = codesList();
  return `<h1>Redemption codes</h1><p class="sub">Redeem in game under Settings → Account → Redemption Code, or on the <a href="https://planet.hoyoverse.com/en-us/redeem" target="_blank">official redeem page</a>. Rewards arrive in your PuffPost box.</p>
  <table class="t"><thead><tr><th>Code</th><th>Reward</th><th>Valid until</th><th>Status</th><th></th></tr></thead><tbody>${cs.map(c => `<tr><td class="code ${c.expired ? 'muted' : ''}">${esc(c.code)}</td><td>${esc(c.reward)}</td><td>${esc(String(c.until).replace('T', ' '))}${c.ts && !c.expired ? `<div class="muted">${dur(c.ts - Date.now())} left</div>` : ''}</td><td class="${c.expired ? 'bad' : /verified working/i.test(c.status) ? 'ok' : ''}">${c.expired ? 'Expired' : esc(c.status)}</td><td><button class="btn sm" data-copy="${esc(c.code)}">Copy</button></td></tr>`).join('')}</tbody></table>
  <p class="muted">Codes change often. Settings → Update data pulls the newest list.</p>`;
};
let newsCache = null;
async function loadNews(n) {
  try { if (!newsCache) { const r = await fetch('https://api.miracleparade.com/v1/news?limit=40&langs=eng'); newsCache = (await r.json()).map(x => ({ title: (x.title && x.title.eng) || x.officialTitle || '', date: x.date, sourceUrl: x.sourceUrl, summary: (x.summary && x.summary.eng) || '', category: x.category || '' })); store.set('news', newsCache); } }
  catch { newsCache = null; return (store.get('news', []) || []).slice(0, n); }
  return newsCache.slice(0, n);
}
VIEWS.news = () => `<h1>Official news</h1><p class="sub">Live from the Miracle Parade news mirror; each entry links to the official post.</p><div id="newslist" class="muted">Loading…</div>`;
AFTER.news = () => loadNews(40).then(items => { const el = $('#newslist'); if (el) el.innerHTML = items.length ? items.map(n => `<div class="tile" style="margin-bottom:8px"><h3><a href="${esc(n.sourceUrl)}" target="_blank">${esc(n.title)}</a></h3><p>${esc(n.date)} · ${esc(n.category)}</p>${n.summary ? `<div class="md" style="margin-top:6px">${md(n.summary)}</div>` : ''}</div>`).join('') : 'Could not reach the news feed. Check your connection.'; });

// ---------- Me ----------
VIEWS.tracker = () => {
  const rows = [];
  for (const [key, p] of Object.entries(PAGES)) { if (!TRACKED.includes(p.kind)) continue; const a = pageItems(p), g = a.filter(e => PP.have[e.id]).length; rows.push(`<div class="tile click" data-go="#/p/${key}"><h3>${esc(p.title)}</h3><div class="big">${g} <span class="muted" style="font-size:14px">/ ${a.length}</span></div><div class="prog"><i style="width:${a.length ? g / a.length * 100 : 0}%"></i></div></div>`); }
  const sets = [...(PP.byKind['furniture-set'] || []), ...(PP.byKind['outfit-set'] || [])].map(s => { const n = (s.pieces || []).length, g = (s.pieces || []).filter(p => PP.have[p.id]).length; return { __id: s.id, name: s.name, type: KIND_LABEL[s.kind], have: g, total: n, pct: n ? Math.round(g / n * 100) : 0, missing: (s.pieces || []).filter(p => !PP.have[p.id]).map(p => ({ ref: p.id, name: (PP.byId.get(p.id) || {}).name })) }; });
  return `<h1>My collection</h1><p class="sub">Tick the round button on any card to mark it collected. ${Object.keys(PP.have).length.toLocaleString()} ticked so far. Your list is stored on this PC only.</p>
  <div class="bar"><button class="btn" id="exp">Save my list to a file</button><button class="btn" id="imp">Load a list from a file</button><input type="file" id="impf" accept=".json" hidden><button class="btn" id="clr">Clear everything</button></div>
  <div class="tiles">${rows.join('')}</div><h2>Set completion</h2>${tableHTML('sets', [{ key: 'name', label: 'Set' }, { key: 'type', label: 'Type' }, { key: 'have', label: 'Have' }, { key: 'total', label: 'Pieces' }, { key: 'pct', label: '%' }, { key: 'missing', label: 'Still missing' }], sets, { sort: 'pct', dir: -1 })}`;
};
const DEFAULT_CHECKS = ['Finish Daily Footprints', "Check Glenn's Goods daily stock", 'Check Loomix Mart Daily New', 'Talk to every Neighbor and give gifts', 'Water crops and flowers, harvest what is ready', 'Collect PuffPost mail', 'Do your delivery orders', 'Go on a Starsea Voyage', 'Visit the Galactic Bazaar (mini-games, Prize Kiosk)', 'Sell crops if the Greenmarket price is high', 'Shake trees, hit rocks, comb the beach'];
function checks() { const c = store.get('checks', null) || { items: DEFAULT_CHECKS.slice(), done: {}, day: '' }; const day = serverDayKey(); if (c.day !== day) { c.done = {}; c.day = day; store.set('checks', c); } return c; }
VIEWS.checklist = () => {
  const c = checks(), n = c.items.filter((x, i) => c.done[i]).length;
  return `<h1>Daily checklist</h1><p class="sub">${n} of ${c.items.length} done · clears itself at the daily reset (in ${dur(untilReset())}).</p>
  <div class="tile">${c.items.map((t, i) => `<label class="check${c.done[i] ? ' done' : ''}"><input type="checkbox" data-chk="${i}"${c.done[i] ? ' checked' : ''}><span style="flex:1">${esc(t)}</span><button class="btn sm hide-ov" data-chkdel="${i}" title="Remove">✕</button></label>`).join('')}
  <div class="bar hide-ov" style="margin-top:10px"><input type="text" id="chkadd" placeholder="Add your own task…" style="max-width:340px;flex:1"><button class="btn" id="chkaddb">Add</button><button class="btn" id="chkreset">Restore default list</button></div></div>
  <p class="muted">The game's own task sets are in the <a href="#/table/daily-tasks">Daily tasks</a> table.</p>`;
};
VIEWS.settings = () => {
  const hs = PP.hostSettings || {}, m = PP.D.meta || {};
  return `<h1>Settings</h1>
  <div class="tiles">
  <div class="tile"><h3><span class="temo">🎨</span>Look</h3><div class="bar"><select id="stheme">${[['peach', '🍑 Peach cream'], ['mint', '🌿 Mint soda'], ['night', '🌙 Starry night']].map(([v, l]) => `<option value="${v}"${theme() === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    <h3>Your server</h3><div class="bar"><select id="sregion">${Object.entries(REGIONS).map(([k, [l, o]]) => `<option value="${k}"${store.get('region', 'america') === k ? ' selected' : ''}>${l} (UTC${o >= 0 ? '+' : ''}${o})</option>`).join('')}</select></div><p>Used for the reset countdown, the season and the Greenmarket week.</p></div>
  <div class="tile"><h3><span class="temo">📦</span>Game data</h3><p>Current data: <b>${esc((m.builtAt || '').slice(0, 16).replace('T', ' '))}</b> (${m.source === 'synced' ? 'downloaded on this PC' : 'shipped with the app'}).</p><div class="bar"><button class="btn pri" id="sync">Update data now</button><button class="btn" id="unsync">Go back to built-in data</button></div><p id="syncmsg"></p><p>Updates come from the free Miracle Parade community API. One update is about 25 MB; the service allows 10 an hour.</p></div>
  <div class="tile"><h3><span class="temo">🪟</span>Overlay window</h3>${PP.hasHost ? `<p>A small always-on-top search window for use while you play. It is an ordinary window: it never reads, touches or automates the game.</p>
    <div class="bar"><button class="btn pri" id="ovshow">Show / hide overlay</button></div>
    <div class="bar">Shortcut <select id="shot">${['Ctrl+Alt+P', 'Ctrl+Shift+Space', 'Alt+`', 'F8', 'F9', 'Ctrl+Alt+O'].map(h => `<option${hs.hotkey === h ? ' selected' : ''}>${h}</option>`).join('')}</select></div>${hs.hotkeyOk === false ? '<p class="bad">Another program already uses this shortcut. Pick a different one, or use the Overlay button.</p>' : ''}
    <div class="bar">See-through <input type="range" id="sopa" min="35" max="100" value="${hs.opacity || 92}"> <span id="sopav">${hs.opacity || 92}%</span></div>
    <p>The game must run in windowed or borderless mode for any other window to show on top of it.</p>` : '<p>The overlay is available in the desktop app.</p>'}</div>
  <div class="tile"><h3><span class="temo">💌</span>About</h3><p><b>Planet Pal</b> is an unofficial fan-made companion. It is not affiliated with or endorsed by HoYoverse / COGNOSPHERE, and it is free and non-commercial.</p>
    <p style="margin-top:6px">Game names, images and text © COGNOSPHERE. All other property not derived from Petit Planet, and all rights, title, and interest therein (including intellectual property rights), belong to their respective rights holders.</p>
    <p style="margin-top:6px">Data and guides: <a href="https://miracleparade.com" target="_blank">Miracle Parade</a> community wiki and API, plus fan research with sources listed under Research notes. Images load from the Miracle Parade image host when you are online.</p></div>
  </div>`;
};

// ---------- sync (IndexedDB) ----------
function idb() { return new Promise((res, rej) => { const r = indexedDB.open('ppc', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function idbSet(k, v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); if (v === undefined) tx.objectStore('kv').delete(k); else tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
async function syncNow(say) {
  const API = 'https://api.miracleparade.com/v1', j = async u => { const r = await fetch(u); if (!r.ok) throw new Error((r.status === 429 ? 'The data service is busy (rate limit). Try again later.' : 'Download failed: ' + r.status)); return r.json(); };
  say('Downloading the catalog…'); const exp = await j(API + '/export');
  say('Downloading reference tables…'); const idx = await j(API + '/datasets?langs=eng'), ds = {};
  let i = 0; for (const d of idx) { if (!d.rows && d.key !== 'calendar') continue; say(`Downloading tables… ${++i}/${idx.length}`); try { ds[d.key] = await j(`${API}/datasets/${d.key}?langs=eng`); } catch (e) { if (/busy/.test(e.message)) throw e; } await new Promise(r => setTimeout(r, 250)); }
  for (const [k, n] of [['calendar', '__calendar'], ['starsea-call-schedule', '__schedule']]) { try { ds[n] = ds[k] || await j(`${API}/datasets/${k}?langs=eng`); } catch { } delete ds[k]; }
  say('Building the database…');
  const db = PPNormalize.normalize(exp, ds, window.PP_DATA.extras || [], { source: 'synced' }), guides = {};
  for (const e of db.entities) if (e.kind === 'guide') { guides[e.slug] = e.notes || ''; delete e.notes; }
  if (db.entities.length < 1000) throw new Error('The download looked incomplete, so the old data was kept.');
  await idbSet('data', db); await idbSet('guides', guides);
  return db.entities.length;
}


// ---------- showcase stand (turnable cut-out) ----------
const ST = { ry: -25, rx: 8, z: 1, auto: true, drag: false, raf: 0, last: 0 };
function stageApply() { $('#spin').style.transform = `scale(${ST.z}) rotateX(${ST.rx}deg) rotateY(${ST.ry}deg)`; }
function stageLoop(t) { if (!$('#stage').classList.contains('on')) return; if (ST.auto && !ST.drag) { ST.ry += Math.min(50, t - (ST.last || t)) * 0.045; stageApply(); } ST.last = t; ST.raf = requestAnimationFrame(stageLoop); }
function openStage(id) {
  const e = PP.byId.get(id); if (!e) return;
  $('#stname').textContent = e.name; $('#stsub').textContent = subline(e);
  let html = '';
  if (e.icon) { const N = 15, full = /\/icons\/full\//.test(e.icon) ? e.icon : e.icon.replace('/icons/', '/icons/full/').replace(/\.webp$/, '.png'); for (let i = 0; i < N; i++) { const edge = i === 0 || i === N - 1; html += `<img src="${esc(full)}" alt="" draggable="false" onerror="if(this.src!==this.dataset.s)this.src=this.dataset.s" data-s="${esc(e.icon)}" style="transform:translateZ(${((i - (N - 1) / 2) * 1.3).toFixed(1)}px);${edge ? '' : 'filter:brightness(.72) saturate(.9)'}">`; } }
  else html = artFor(e);
  $('#spin').innerHTML = html;
  Object.assign(ST, { ry: -25, rx: 8, z: 1, auto: true, last: 0 }); stageApply();
  $('#stage').classList.add('on'); cancelAnimationFrame(ST.raf); ST.raf = requestAnimationFrame(stageLoop);
}
function closeStage() { $('#stage').classList.remove('on'); cancelAnimationFrame(ST.raf); }
(function () {
  const st = $('#stand'); let px = 0, py = 0;
  st.addEventListener('pointerdown', ev => { ST.drag = true; ST.auto = false; px = ev.clientX; py = ev.clientY; st.classList.add('drag'); st.setPointerCapture(ev.pointerId); });
  st.addEventListener('pointermove', ev => { if (!ST.drag) return; ST.ry += (ev.clientX - px) * 0.6; ST.rx = Math.max(-70, Math.min(70, ST.rx - (ev.clientY - py) * 0.4)); px = ev.clientX; py = ev.clientY; stageApply(); });
  const up = () => { ST.drag = false; st.classList.remove('drag'); };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  $('#stage').addEventListener('wheel', ev => { ev.preventDefault(); ST.z = Math.max(.5, Math.min(2.6, ST.z * (ev.deltaY < 0 ? 1.1 : 0.9))); stageApply(); }, { passive: false });
})();

// ---------- events ----------
document.addEventListener('click', ev => {
  const t = ev.target, c = s => t.closest(s);
  let el;
  if (c('#stage')) {
    if (t.id === 'stclose' || t.id === 'stage') closeStage();
    else if (t.id === 'stspin') ST.auto = !ST.auto;
    else if (t.id === 'stflip') { ST.auto = false; ST.ry += 180; stageApply(); }
    else if (t.id === 'stzin' || t.id === 'stzout') { ST.z = Math.max(.5, Math.min(2.6, ST.z * (t.id === 'stzin' ? 1.2 : 0.83))); stageApply(); }
    else if (t.id === 'streset') { Object.assign(ST, { ry: -25, rx: 8, z: 1, auto: false }); stageApply(); }
    return;
  }
  if (c('#dbody .hero .pic') && dstack.length) { openStage(dstack[dstack.length - 1]); return; }
  if ((el = c('[data-tick]'))) { ev.stopPropagation(); ev.preventDefault(); const id = el.dataset.tick, on = !PP.have[id]; setHave(id, on); if (el.dataset.redraw) openDetail(id, false); document.querySelectorAll(`.card[data-open="${CSS.escape(id)}"]`).forEach(k => { k.classList.toggle('have', on); const b = k.querySelector('.tick'); if (b) b.classList.toggle('on', on); }); return; }
  if ((el = c('[data-copy]'))) { navigator.clipboard.writeText(el.dataset.copy).then(() => toast('Copied ' + el.dataset.copy)); return; }
  if ((el = c('[data-go]'))) { ev.preventDefault(); if (el.closest('#drawer')) closeDetail(); go(el.dataset.go); return; }
  if ((el = c('[data-ts]'))) { const st = tableHTML.state[el.dataset.ts], k = el.dataset.k; if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = 1; } document.getElementById('tw-' + el.dataset.ts).innerHTML = tableBody(el.dataset.ts); return; }
  if ((el = c('[data-tmore]'))) { tableHTML.state[el.dataset.tmore].limit = 1e9; document.getElementById('tw-' + el.dataset.tmore).innerHTML = tableBody(el.dataset.tmore); return; }
  if ((el = c('[data-open]'))) { ev.preventDefault(); openDetail(el.dataset.open); return; }
  if ((el = c('a[href^="http"]'))) { if (host({ type: 'open', url: el.href })) ev.preventDefault(); return; }
  if (t.id === 'cmorebtn') { pageState[routeKey.slice(2)].limit += 300; fillCatalog(routeKey.slice(2)); return; }
  if (t.id === 'creset') { delete pageState[routeKey.slice(2)]; route(); return; }
  if (t.id === 'dclose') return closeDetail();
  if (t.id === 'dback') { dstack.pop(); const p = dstack[dstack.length - 1]; if (p) openDetail(p, false); else closeDetail(); return; }
  if (t.id === 'ovbtn' || t.id === 'ovshow') { if (!host({ type: 'overlay' })) toast('The overlay works in the desktop app'); return; }
  if (t.id === 'exp') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'PlanetPal', have: Object.keys(PP.have) })], { type: 'application/json' })); a.download = 'planet-pal-collection.json'; a.click(); return; }
  if (t.id === 'imp') return $('#impf').click();
  if (t.id === 'clr') { if (confirm('Clear every collected tick? This cannot be undone.')) { PP.have = {}; store.set('have', {}); route(); } return; }
  if (t.id === 'chkaddb') { const v = $('#chkadd').value.trim(); if (v) { const k = checks(); k.items.push(v); store.set('checks', k); route(); } return; }
  if (t.id === 'chkreset') { store.set('checks', null); route(); return; }
  if ((el = c('[data-chkdel]'))) { ev.preventDefault(); const k = checks(), i = +el.dataset.chkdel; k.items.splice(i, 1); const d = {}; Object.keys(k.done).forEach(x => { if (+x < i) d[x] = 1; else if (+x > i) d[x - 1] = 1; }); k.done = d; store.set('checks', k); route(); return; }
  if (t.id === 'sync') { const m = $('#syncmsg'); t.disabled = true; syncNow(s => { m.textContent = s; }).then(n => { m.textContent = `Done: ${n.toLocaleString()} entries. Reloading…`; setTimeout(() => location.reload(), 700); }).catch(e => { m.textContent = e.message || String(e); t.disabled = false; }); return; }
  if (t.id === 'unsync') { Promise.all([idbSet('data'), idbSet('guides')]).then(() => location.reload()); return; }
  if (!c('#drawer') && $('#drawer').classList.contains('open')) closeDetail();
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'q') { clearTimeout(route.t); route.t = setTimeout(() => { if (routeKey !== 'search') go('#/search'); else route(); }, 120); return; }
  if (t.dataset.tq) { tableHTML.state[t.dataset.tq].q = t.value; document.getElementById('tw-' + t.dataset.tq).innerHTML = tableBody(t.dataset.tq); return; }
  if (t.id === 'cq') { pageState[routeKey.slice(2)].q = t.value; fillCatalog(routeKey.slice(2)); return; }
  if (t.id === 'cfind') { pageState[routeKey.slice(2)].find = t.value; fillCatalog(routeKey.slice(2)); return; }
  if (t.id === 'tfilter') { const q = t.value.toLowerCase(); document.querySelectorAll('#ttiles .tile').forEach(x => { x.style.display = x.dataset.name.includes(q) ? '' : 'none'; }); return; }
  if (t.id === 'sopa') { $('#sopav').textContent = t.value + '%'; host({ type: 'opacity', value: +t.value }); return; }
});
document.addEventListener('change', ev => {
  const t = ev.target, key = routeKey.slice(2);
  if (t.dataset.facet !== undefined) { pageState[key].f[t.dataset.facet] = t.value; pageState[key].limit = 150; fillCatalog(key); return; }
  if (t.id === 'csort') { pageState[key].sort = t.value; fillCatalog(key); return; }
  if (t.id === 'chave') { pageState[key].have = t.value; fillCatalog(key); return; }
  if (t.id === 'stheme') { store.set('theme', t.value); applyTheme(); return; }
  if (t.id === 'sregion') { store.set('region', t.value); tickClock(); return; }
  if (t.id === 'shot') { host({ type: 'hotkey', value: t.value }); return; }
  if (t.id === 'ttime' || t.id === 'tweather') { const s = store.get('today', { time: 'auto', weather: 'any' }); s[t.id === 'ttime' ? 'time' : 'weather'] = t.value; store.set('today', s); route(); return; }
  if (t.dataset.chk !== undefined) { const k = checks(); if (t.checked) k.done[t.dataset.chk] = 1; else delete k.done[t.dataset.chk]; store.set('checks', k); t.closest('.check').classList.toggle('done', t.checked); return; }
  if (t.id === 'impf' && t.files[0]) { t.files[0].text().then(s => { const j = JSON.parse(s); const ids = Array.isArray(j.have) ? j.have : Object.keys(j.have || {}); let n = 0; for (const id of ids) if (PP.byId.has(id)) { PP.have[id] = 1; n++; } store.set('have', PP.have); toast(`Loaded ${n} collected items`); route(); }).catch(() => toast('That file could not be read')); }
});
document.addEventListener('keydown', ev => {
  if ((ev.ctrlKey && ev.key.toLowerCase() === 'k') || (ev.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { ev.preventDefault(); $('#q').focus(); $('#q').select(); }
  if (ev.key === 'Escape') { if ($('#stage').classList.contains('on')) closeStage(); else if ($('#drawer').classList.contains('open')) closeDetail(); else if (OVERLAY) host({ type: 'hideOverlay' }); else if ($('#q').value) { $('#q').value = ''; route(); } }
});
window.addEventListener('hashchange', route);
if (window.chrome && window.chrome.webview) {
  PP.hasHost = true;
  window.chrome.webview.addEventListener('message', ev => { const m = ev.data || {}; if (m.type === 'settings') { PP.hostSettings = m; if (routeKey === 'settings') route(); } if (m.type === 'focus') { $('#q').focus(); $('#q').select(); } });
  host({ type: 'ready' });
}

// ---------- start ----------
(async function start() {
  let D = window.PP_DATA; PP.guides = window.PP_GUIDES || {};
  try { const s = await idbGet('data'); if (s && s.meta && s.meta.builtAt > D.meta.builtAt) { D = s; PP.guides = (await idbGet('guides')) || PP.guides; } } catch { }
  buildIndex(D);
  $('#mascot').innerHTML = mascotSVG();
  $('#nav').innerHTML = navHTML();
  $('#foot').innerHTML = `♡ Unofficial fan tool<br>data ${esc((D.meta.builtAt || '').slice(0, 10))}`;
  tickClock(); route();
  setInterval(() => { const el = $('#hreset'); if (el) el.textContent = dur(untilReset()); }, 1000);
  if (OVERLAY) $('#q').focus();
})();
