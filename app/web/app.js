'use strict';
// ---------- core: data, indexes, helpers, catalog, detail drawer ----------
const PP = {};
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => (typeof n === 'number' ? n.toLocaleString('en-US') : n);
const OVERLAY = new URLSearchParams(location.search).has('overlay');
if (OVERLAY) document.body.classList.add('overlay');

const store = {
  get(k, d) { try { const v = localStorage.getItem('ppc.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem('ppc.' + k, JSON.stringify(v)); },
};
function host(msg) { try { window.chrome && window.chrome.webview && window.chrome.webview.postMessage(msg); return !!(window.chrome && window.chrome.webview); } catch { return false; } }
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 1800); }

const KIND_LABEL = {
  furniture: 'Furniture', clothing: 'Clothing', critter: 'Creature', crop: 'Crop', forage: 'Plant / material', item: 'Item',
  recipe: 'Recipe', neighbor: 'Character', islet: 'Islet', planetoid: 'Planet', shop: 'Shop', currency: 'Currency',
  banner: 'Starsea Call', 'furniture-set': 'Furniture set', 'outfit-set': 'Outfit set', guide: 'Guide',
};
const TRACKED = ['furniture', 'clothing', 'critter', 'crop', 'forage', 'recipe', 'item', 'neighbor'];

// ---------- indexes ----------
function buildIndex(D) {
  PP.D = D;
  PP.byId = new Map(); PP.byKind = {};
  for (const e of D.entities) { PP.byId.set(e.id, e); (PP.byKind[e.kind] = PP.byKind[e.kind] || []).push(e); }
  // backlinks: who mentions whom
  PP.back = new Map();
  const walk = (v, from, field) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) { for (const x of v) walk(x, from, field); return; }
    if (typeof v.id === 'string' && typeof v.kind === 'string' && v !== from && Object.keys(v).length <= 3) {
      if (v.id !== from.id) { let a = PP.back.get(v.id); if (!a) PP.back.set(v.id, a = []); a.push({ from, field }); }
      return;
    }
    for (const k of Object.keys(v)) walk(v[k], from, field || k);
  };
  for (const e of D.entities) for (const k of Object.keys(e)) walk(e[k], e, k);
  // table mentions + shop prices
  PP.inTables = new Map(); PP.shopRows = []; PP.shopBy = new Map();
  for (const t of D.tables) for (const s of t.sections) for (const row of s.rows) {
    for (const c of s.columns) {
      const v = row[c.key];
      if (Array.isArray(v)) for (const it of v) if (it && it.ref) {
        let a = PP.inTables.get(it.ref); if (!a) PP.inTables.set(it.ref, a = []);
        a.push({ t, s, row });
        if (t.key === 'shops' && typeof row.price === 'number') {
          const r = { ref: it.ref, name: it.name, price: row.price, currency: row.currency || '', shelf: s.title, restocks: row.restocks || '', limit: row.limit, level: row.level };
          PP.shopRows.push(r);
          let b = PP.shopBy.get(it.ref); if (!b) PP.shopBy.set(it.ref, b = []); b.push(r);
        }
      }
    }
  }
  PP.tableBy = new Map(D.tables.map(t => [t.key, t]));
  // search index
  PP.search = D.entities.map(e => ({ e, n: (e.name || '').toLowerCase(), x: ((e.category || '') + ' ' + (e.subCategory || '') + ' ' + (e.setTheme || '') + ' ' + (e.extra || []).map(z => z.value).join(' ')).toLowerCase() }));
}
const X = (e, label) => { const f = (e.extra || []).find(z => z.label === label); return f ? f.value : ''; };
const split = s => s ? String(s).split(/,\s*/).filter(Boolean) : [];
function source(e) {
  let s = X(e, 'Obtained from') || X(e, 'How to get') || X(e, 'From quest') && 'Quest' || X(e, 'Picked from') || '';
  if (!s && e.kind === 'clothing' && X(e, 'Default unlocked')) s = 'Default';
  s = String(s);
  if (/^Inspo Card/i.test(s)) return 'Inspo Card (crafted)';
  return s.split(/[:;(]/)[0].trim().replace(/Neighbours/, 'Neighbors');
}
const sell = e => (typeof e.sellPrice === 'number' ? e.sellPrice : null);
function buy(e) {
  if (typeof e.buyPrice === 'number') return e.buyPrice;
  if (typeof e.shopPrice === 'number') return e.shopPrice;
  if (typeof e.seedPrice === 'number') return e.seedPrice;
  const s = (PP.shopBy.get(e.id) || []).filter(r => /dough/i.test(r.currency));
  return s.length ? Math.min(...s.map(r => r.price)) : null;
}
const isCooking = e => e.kind === 'recipe' && (!!e.taste || !!X(e, 'Dish type') || !!X(e, 'Ingredients'));
function subline(e) {
  switch (e.kind) {
    case 'furniture': return [e.subCategory, X(e, 'Quality')].filter(Boolean).join(' · ');
    case 'clothing': return [cap(e.category), X(e, 'Set')].filter(Boolean).join(' · ');
    case 'critter': return [e.creatureClass || cap(e.category), e.habitat].filter(Boolean).join(' · ');
    case 'crop': case 'forage': return [X(e, 'Type') || X(e, 'Crop'), X(e, 'Grade')].filter(Boolean).join(' · ') || KIND_LABEL[e.kind];
    case 'recipe': return isCooking(e) ? [X(e, 'Dish type') || 'Dish', X(e, 'Quality')].filter(Boolean).join(' · ') : 'Crafting · ' + (source(e) || 'Inspo Card');
    case 'neighbor': return [X(e, 'Role') || (e.role === 'npc' ? 'NPC' : 'Neighbor'), e.galaxy && cap(e.galaxy)].filter(Boolean).join(' · ');
    case 'islet': return [cap(e.galaxy), cap(String(e.type || '').replace(/-/g, ' '))].filter(Boolean).join(' · ');
    case 'item': return cap(String(e.category || 'item').replace(/-/g, ' '));
    case 'guide': return 'Guide' + (e.category ? ' · ' + cap(e.category) : '');
    default: return KIND_LABEL[e.kind] || e.kind;
  }
}
const cap = s => s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '';

// ---------- collection ----------
PP.have = store.get('have', {});
function setHave(id, on) { if (on) PP.have[id] = 1; else delete PP.have[id]; store.set('have', PP.have); }
window.addEventListener('storage', ev => { if (ev.key === 'ppc.have') PP.have = store.get('have', {}); if (ev.key === 'ppc.theme') applyTheme(); });


// ---------- drawn art: mascot, islands, placeholder pictures ----------
const KEMO = { furniture: '🪑', clothing: '👕', critter: '🐟', crop: '🌾', forage: '🌿', item: '🎒', recipe: '📜', neighbor: '💕', islet: '🏝️', planetoid: '🪐', shop: '🏪', currency: '🪙', banner: '✨', 'furniture-set': '🛋️', 'outfit-set': '👘', guide: '📖' };
const CLOTH_EMO = { top: '👕', hat: '🎩', bottom: '👖', shoes: '👟', face: '👓', socks: '🧦', dress: '👗', accessory: '🎀', hair: '💇', other: '🧣' };
const ISLET_EMO = { ore: '⛏️', specialty: '🌸', shore: '🐚', insect: '🦋', 'freshwater-fish': '🐟', 'saltwater-fish': '🐠', gameplay: '🧩', encounter: '💌' };
const ISLET_TOP = { ore: '#c9cfe6', specialty: '#a8e6b4', shore: '#ffe2a6', insect: '#c8f0a0', 'freshwater-fish': '#a6e3d8', 'saltwater-fish': '#9fd0ff', gameplay: '#ffc2d4', encounter: '#ffe08a' };
function islandSVG(type, cls) {
  const top = ISLET_TOP[type] || '#b9ecc0', emo = ISLET_EMO[type] || '🏝️';
  return `<svg class="${cls || 'art'}" viewBox="0 0 100 100"><ellipse cx="50" cy="93" rx="24" ry="3.5" fill="rgba(0,0,0,.10)"/><path d="M12 54 Q50 106 88 54 Z" fill="#d3a384"/><path d="M24 60 Q50 94 76 60 Z" fill="#b98562" opacity=".55"/><ellipse cx="50" cy="54" rx="40" ry="13" fill="${top}" stroke="#fff" stroke-width="2.5"/><ellipse cx="42" cy="50" rx="22" ry="5" fill="#fff" opacity=".35"/><circle cx="17" cy="24" r="2.6" fill="#fff"/><circle cx="85" cy="18" r="2" fill="#fff"/><text x="50" y="49" font-size="34" text-anchor="middle">${emo}</text></svg>`;
}
function blobSVG(emo, seed) {
  let h = 0; for (const c of String(seed || emo)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `<svg class="art" viewBox="0 0 100 100"><path d="M50 7c23 0 41 14 43 37s-12 47-43 49S7 71 7 46 27 7 50 7z" fill="hsl(${h} 85% 88%)" stroke="#fff" stroke-width="3"/><path d="M30 20c8-6 20-8 30-5" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/><text x="50" y="66" font-size="42" text-anchor="middle">${emo}</text></svg>`;
}
const MASCOT_INNER = `<ellipse cx="60" cy="68" rx="55" ry="13" fill="none" stroke="#fff" stroke-width="6" transform="rotate(-16 60 68)" opacity=".85"/><circle cx="60" cy="66" r="36" fill="url(#mg)" stroke="#fff" stroke-width="4"/><path d="M34 46c8-9 20-13 32-11" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M5 68 A55 13 0 0 0 115 68" transform="rotate(-16 60 68)" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M5 68 A55 13 0 0 0 115 68" transform="rotate(-16 60 68)" fill="none" stroke="#ffd36b" stroke-width="2.5" stroke-linecap="round"/><path d="M60 31c0-9 2-13 5-16" fill="none" stroke="#5fc48f" stroke-width="4" stroke-linecap="round"/><ellipse cx="73" cy="13" rx="10" ry="5.5" fill="#7fdca6" stroke="#fff" stroke-width="2" transform="rotate(-25 73 13)"/><ellipse cx="55" cy="17" rx="8" ry="4.5" fill="#9be8b9" stroke="#fff" stroke-width="2" transform="rotate(30 55 17)"/><circle cx="47" cy="64" r="5.2" fill="#5a4560"/><circle cx="73" cy="64" r="5.2" fill="#5a4560"/><circle cx="48.8" cy="62" r="1.9" fill="#fff"/><circle cx="74.8" cy="62" r="1.9" fill="#fff"/><ellipse cx="38" cy="74" rx="6" ry="3.6" fill="#ff8fb0" opacity=".75"/><ellipse cx="82" cy="74" rx="6" ry="3.6" fill="#ff8fb0" opacity=".75"/><path d="M54 73q6 6 12 0" fill="none" stroke="#5a4560" stroke-width="2.6" stroke-linecap="round"/>`;
const MASCOT_DEFS = `<defs><radialGradient id="mg" cx=".35" cy=".3"><stop offset="0" stop-color="#fff3c4"/><stop offset=".55" stop-color="#ffb6cf"/><stop offset="1" stop-color="#c9a2ff"/></radialGradient></defs>`;
const mascotSVG = cls => `<svg class="${cls || 'mascot'}" viewBox="0 0 120 120">${MASCOT_DEFS}${MASCOT_INNER}</svg>`;
function artFor(e) {
  if (e.kind === 'islet') return islandSVG(e.type);
  if (e.pieces && e.pieces.length) { const ic = e.pieces.map(p => PP.byId.get(p.id)).filter(x => x && x.icon).slice(0, 4); if (ic.length) return `<div class="collage">${ic.map(x => `<img loading="lazy" src="${esc(x.icon)}" alt="" onerror="this.style.visibility='hidden'">`).join('')}</div>`; }
  if (e.kind === 'shop' && e.keeper) { const k = PP.byId.get(e.keeper.id); if (k && k.icon) return `<img loading="lazy" src="${esc(k.icon)}" alt="">`; }
  let emo = KEMO[e.kind] || '✨';
  if (e.kind === 'clothing') emo = CLOTH_EMO[e.category] || emo;
  if (e.kind === 'critter') emo = e.category === 'bug' ? '🦋' : e.category === 'critter' ? '🦀' : '🐟';
  if (e.kind === 'item') emo = { tool: '🧰', farming: '🌱', story: '📦', 'gift-box': '🎁', blueprint: '📐' }[e.category] || emo;
  if (e.kind === 'recipe') emo = isCooking(e) ? '🍲' : '🔨';
  return blobSVG(emo, e.id);
}
window.ppImgFail = img => { const e = PP.byId.get(img.dataset.fail); img.outerHTML = e ? artFor(Object.assign({}, e, { icon: '' })) : blobSVG('✨'); };
const SEASON_EMO = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' };
function condBadges(e) {
  if (e.kind !== 'critter') return '';
  const b = new Set();
  for (const sp of e.spawn || []) { (sp.seasons || []).forEach(x => b.add(SEASON_EMO[x] || '')); (sp.hours || []).forEach(([a]) => b.add(a === 18 ? '🌙' : a === 6 ? '🌞' : '🕒')); (sp.weather || []).forEach(x => b.add(x === 'rain' ? '🌧️' : x === 'snow' ? '🌨️' : '')); }
  return (e.rarity ? `<span title="Rarity" style="color:var(--gold)">${'★'.repeat(e.rarity)}</span> ` : '') + [...b].filter(Boolean).join(' ');
}

// ---------- small render pieces ----------
function pic(e) {
  if (!e.icon) return artFor(e);
  return `<img loading="lazy" src="${esc(e.icon)}" alt="" data-fail="${esc(e.id)}" onerror="ppImgFail(this)">`;
}
function priceChips(e) {
  const s = sell(e), b = buy(e); let o = '';
  if (s != null) o += `<span class="chip sell" title="Sell price (Dough)"><i class="coin"></i>Sell ${num(s)}</span>`;
  if (b != null) o += `<span class="chip buy" title="Buy price (Dough)"><i class="coin"></i>Buy ${num(b)}</span>`;
  return o;
}
function card(e) {
  const t = TRACKED.includes(e.kind);
  const q = X(e, 'Quality');
  const cb = condBadges(e);
  return `<div class="card${PP.have[e.id] ? ' have' : ''}" data-open="${esc(e.id)}" data-q="${esc(q)}">
    ${t ? `<button class="tick${PP.have[e.id] ? ' on' : ''}" data-tick="${esc(e.id)}" title="Mark as collected">♥</button>` : ''}
    <div class="pic">${pic(e)}</div><div class="nm">${esc(e.name)}</div>
    <div class="meta ${q ? 'q-' + esc(q) : ''}">${esc(subline(e))}</div>${cb ? `<div class="meta">${cb}</div>` : ''}<div class="pr">${priceChips(e)}</div></div>`;
}
function rowItem(e) {
  return `<div class="row" data-open="${esc(e.id)}">${pic(e)}<div><div class="nm">${esc(e.name)}</div><div class="meta">${esc(KIND_LABEL[e.kind] || e.kind)} · ${esc(subline(e))}</div></div><div class="r">${priceChips(e)}</div></div>`;
}
function refChip(id, extra) {
  const e = PP.byId.get(id);
  if (!e) return `<span class="chip">${esc(extra || id)}</span>`;
  return `<span class="chip link" data-open="${esc(id)}">${e.icon ? `<img loading="lazy" src="${esc(e.icon)}" alt="" onerror="this.remove()">` : ''}${esc(e.name)}${extra ? ' ' + esc(extra) : ''}</span>`;
}

// ---------- generic table ----------
// cols: [{key,label,num?}], rows: array of objects; cell(row,col) optional html renderer
function tableHTML(id, cols, rows, opts) {
  opts = opts || {};
  const st = tableHTML.state[id] = tableHTML.state[id] || { sort: opts.sort || null, dir: opts.dir || 1, q: '', limit: opts.limit || 300 };
  tableHTML.defs[id] = { cols, rows, opts };
  return `<div class="bar"><input type="search" placeholder="Filter this table…" data-tq="${esc(id)}" value="${esc(st.q)}"><span class="count" id="tc-${esc(id)}"></span></div><div class="tw" id="tw-${esc(id)}">${tableBody(id)}</div>`;
}
tableHTML.state = {}; tableHTML.defs = {};
function cellText(v) {
  if (v == null) return '';
  if (Array.isArray(v)) return v.map(cellText).join(', ');
  if (typeof v === 'object') return v.name || v.eng || Object.entries(v).map(([k, x]) => k + ': ' + cellText(x)).join(', ');
  return String(v);
}
function cellHTML(v) {
  if (v == null || v === '') return '';
  if (Array.isArray(v)) return v.map(x => x && x.ref ? refChip(x.ref, x.qty ? '×' + x.qty : '') : esc(cellText(x))).join(' ');
  if (typeof v === 'object') return v.ref ? refChip(v.ref) : esc(cellText(v));
  if (typeof v === 'number') return num(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  const s = String(v);
  if (/^https?:\/\/\S+$/.test(s)) return `<a href="${esc(s)}" target="_blank">${esc(s.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a>`;
  return esc(s);
}
function tableBody(id) {
  const { cols, rows, opts } = tableHTML.defs[id], st = tableHTML.state[id];
  let r = rows;
  if (st.q) { const q = st.q.toLowerCase(); r = r.filter(row => cols.some(c => cellText(row[c.key]).toLowerCase().includes(q))); }
  if (st.sort) {
    const k = st.sort;
    r = r.slice().sort((a, b) => {
      const x = a[k], y = b[k];
      if (typeof x === 'number' || typeof y === 'number') return ((x == null ? -Infinity : x) - (y == null ? -Infinity : y)) * st.dir;
      return cellText(x).localeCompare(cellText(y), 'en', { numeric: true }) * st.dir;
    });
  }
  const shown = r.slice(0, st.limit);
  setTimeout(() => { const c = document.getElementById('tc-' + id); if (c) c.textContent = `${r.length.toLocaleString()} row${r.length === 1 ? '' : 's'}`; });
  return `<table class="t"><thead><tr>${cols.map(c => `<th data-ts="${esc(id)}" data-k="${esc(c.key)}">${esc(c.label)}${st.sort === c.key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>${
    shown.map(row => `<tr${row.__id ? ` data-open="${esc(row.__id)}" style="cursor:pointer"` : ''}>${cols.map(c => `<td class="${typeof row[c.key] === 'number' ? 'num' : ''}">${opts.cell && opts.cell(row, c) != null ? opts.cell(row, c) : cellHTML(row[c.key])}</td>`).join('')}</tr>`).join('')
  }</tbody></table>${r.length > shown.length ? `<button class="btn more" data-tmore="${esc(id)}">Show all ${r.length.toLocaleString()} rows</button>` : ''}`;
}

// ---------- catalog pages ----------
const hoursLabel = h => (h && h.length ? h.map(([a, b]) => (a === 6 && b === 18 ? 'Day' : a === 18 && b === 6 ? 'Night' : `${a}:00–${b}:00`)).join(', ') : 'Any time');
const spawnVals = (e, k, any) => { const s = new Set(); for (const sp of e.spawn || []) { const v = sp[k]; if (v && v.length) v.forEach(x => s.add(k === 'hours' ? hoursLabel([x]) : cap(x))); else s.add(any); } return [...s]; };
const where = e => { const s = new Set(); for (const sp of e.spawn || []) for (const b of sp.biomes || []) { const p = PP.byId.get(b.id); s.add(p ? p.name : b.id); } for (const l of e.locations || []) { const p = PP.byId.get(l.id); if (p) s.add(p.name); } return [...s]; };
const critterFacets = [['Class', e => e.creatureClass], ['Habitat', e => e.habitat], ['Rarity', e => (e.rarity ? '★'.repeat(e.rarity) : '')], ['Season', e => spawnVals(e, 'seasons', 'All year')], ['Time', e => spawnVals(e, 'hours', 'Any time')], ['Weather', e => spawnVals(e, 'weather', 'Any weather')], ['Found in', where], ['Difficulty', e => X(e, 'Catch difficulty')]];
const PAGES = {
  furniture: { title: 'Furniture', kind: 'furniture', facets: [['Category', e => cap(e.category)], ['Type', e => e.subCategory], ['Quality', e => X(e, 'Quality')], ['Set', e => e.setTheme], ['Source', source], ['Color', e => split(X(e, 'Color'))], ['Material', e => split(X(e, 'Material'))], ['Craftable', e => (e.recipe ? 'Craftable' : 'Not craftable')]] },
  clothing: { title: 'Clothing', kind: 'clothing', facets: [['Slot', e => cap(e.category)], ['Set', e => X(e, 'Set')], ['Source', source]] },
  fish: { title: 'Fish', kind: 'critter', filter: e => e.category === 'fish', facets: critterFacets },
  bugs: { title: 'Insects', kind: 'critter', filter: e => e.category === 'bug', facets: critterFacets },
  shore: { title: 'Shore & other creatures', kind: 'critter', filter: e => e.category === 'critter', facets: critterFacets },
  crops: { title: 'Crops', kind: 'crop', facets: [['Crop', e => X(e, 'Crop')], ['Grade', e => X(e, 'Grade')], ['Rank', e => X(e, 'Rank')], ['Galaxy', e => X(e, 'Galaxy')]] },
  materials: { title: 'Plants, flowers & materials', kind: 'forage', facets: [['Type', e => X(e, 'Type') || (X(e, 'Crop') ? 'Crop harvest' : 'Material')], ['Grade', e => X(e, 'Grade')], ['Galaxy', e => X(e, 'Galaxy')], ['Found in', where]] },
  items: { title: 'Tools & items', kind: 'item', facets: [['Category', e => cap(String(e.category).replace(/-/g, ' '))]] },
  crafting: { title: 'Crafting (Inspo Cards)', kind: 'recipe', filter: e => !isCooking(e), facets: [['Source', source]] },
  cooking: { title: 'Cooking recipes', kind: 'recipe', filter: isCooking, facets: [['Dish type', e => X(e, 'Dish type')], ['Quality', e => X(e, 'Quality')], ['Taste', e => (e.taste || []).map(cap)], ['Effect', e => split(X(e, 'Effects')).map(s => s.replace(/\s+[IVX]+$/, ''))], ['Cooked in', e => X(e, 'Cooked in')]] },
  fsets: { title: 'Furniture sets', kind: 'furniture-set', facets: [] },
  osets: { title: 'Outfit sets', kind: 'outfit-set', facets: [] },
  neighbors: { title: 'Characters', kind: 'neighbor', facets: [['Kind', e => (e.role === 'npc' ? 'NPC' : 'Neighbor (can live on your planet)')], ['Galaxy', e => cap(e.galaxy)], ['Seasonal', e => (X(e, 'Seasonal Neighbor') ? 'Seasonal' : 'Regular')]] },
  islets: { title: 'Islets (star islands)', kind: 'islet', facets: [['Galaxy', e => cap(e.galaxy)], ['Kind', e => cap(String(e.type || '').replace(/-/g, ' '))], ['Unlock', e => e.unlock]] },
  planets: { title: 'Planets', kind: 'planetoid', facets: [] },
  shops: { title: 'Shops', kind: 'shop', facets: [] },
  banners: { title: 'Starsea Call', kind: 'banner', facets: [['Status', e => cap(e.status)]] },
  currencies: { title: 'Currencies', kind: 'currency', facets: [] },
};
const pageState = {};
function pageItems(p) { let a = PP.byKind[p.kind] || []; if (p.filter) a = a.filter(p.filter); return a; }
function renderCatalog(key) {
  const p = PAGES[key]; if (!p) return '<h1>Not found</h1>';
  const st = pageState[key] = pageState[key] || { q: '', f: {}, sort: 'name', have: '', limit: 150, find: '' };
  const all = pageItems(p);
  const facetHTML = p.facets.map(([label, fn], i) => {
    const counts = new Map();
    for (const e of all) { let v = fn(e); if (!Array.isArray(v)) v = [v]; for (const x of v) if (x) counts.set(x, (counts.get(x) || 0) + 1); }
    if (counts.size < 2) return '';
    const optsA = [...counts.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'en', { numeric: true }));
    return `<select data-facet="${i}"><option value="">${esc(label)}: all</option>${optsA.map(([v, n]) => `<option value="${esc(v)}"${st.f[i] === v ? ' selected' : ''}>${esc(v)} (${n})</option>`).join('')}</select>`;
  }).join('');
  const tracked = TRACKED.includes(p.kind);
  const got = all.filter(e => PP.have[e.id]).length;
  return `<h1>${esc(p.title)}</h1><p class="sub">${all.length.toLocaleString()} entries${tracked ? ` · you have ${got} (${all.length ? Math.round(got / all.length * 100) : 0}%)` : ''}</p>
  <div class="bar" id="cbar"><input type="search" id="cq" placeholder="Filter by name…" value="${esc(st.q)}">${facetHTML}
  ${key === 'islets' ? `<input type="text" id="cfind" placeholder="Has creature / resource…" value="${esc(st.find)}">` : ''}
  <select id="csort">${[['name', 'Sort: name'], ['sellD', 'Sell price: high → low'], ['sellA', 'Sell price: low → high'], ['buyD', 'Buy price: high → low'], ['buyA', 'Buy price: low → high'], ['no', 'Catalog number']].map(([v, l]) => `<option value="${v}"${st.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
  ${tracked ? `<select id="chave"><option value="">Collected: all</option><option value="y"${st.have === 'y' ? ' selected' : ''}>Collected only</option><option value="n"${st.have === 'n' ? ' selected' : ''}>Missing only</option></select>` : ''}
  <button class="btn sm" id="creset">Reset</button><span class="count" id="ccount"></span></div><div class="grid" id="cgrid"></div><div id="cmore"></div>`;
}
function fillCatalog(key) {
  const p = PAGES[key], st = pageState[key]; if (!p || !st) return;
  let a = pageItems(p);
  const q = st.q.trim().toLowerCase();
  if (q) a = a.filter(e => (e.name || '').toLowerCase().includes(q) || subline(e).toLowerCase().includes(q));
  p.facets.forEach(([, fn], i) => { const want = st.f[i]; if (!want) return; a = a.filter(e => { const v = fn(e); return Array.isArray(v) ? v.includes(want) : v === want; }); });
  if (st.find && key === 'islets') { const f = st.find.toLowerCase(); a = a.filter(e => [...(e.creatures || []), ...(e.specialties || [])].some(r => ((PP.byId.get(r.id) || {}).name || '').toLowerCase().includes(f))); }
  if (st.have) a = a.filter(e => (st.have === 'y') === !!PP.have[e.id]);
  const s = st.sort, big = Infinity;
  a = a.slice().sort(s === 'sellD' ? (x, y) => (sell(y) ?? -1) - (sell(x) ?? -1) : s === 'sellA' ? (x, y) => (sell(x) ?? big) - (sell(y) ?? big) : s === 'buyD' ? (x, y) => (buy(y) ?? -1) - (buy(x) ?? -1) : s === 'buyA' ? (x, y) => (buy(x) ?? big) - (buy(y) ?? big) : s === 'no' ? (x, y) => (x.catalogNo || 0) - (y.catalogNo || 0) : (x, y) => (x.name || '').localeCompare(y.name || ''));
  $('#ccount').textContent = `${a.length.toLocaleString()} shown`;
  $('#cgrid').innerHTML = a.slice(0, st.limit).map(card).join('') || `<div class="empty">${mascotSVG('')}Nothing matches those filters… try the Reset button!</div>`;
  $('#cmore').innerHTML = a.length > st.limit ? `<button class="btn more" id="cmorebtn">Show more (${(a.length - st.limit).toLocaleString()} left)</button>` : '';
}

// ---------- detail drawer ----------
const dstack = [];
function openDetail(id, push) {
  const e = PP.byId.get(id); if (!e) return;
  if (push !== false) dstack.push(id);
  $('#dtitle').textContent = KIND_LABEL[e.kind] || e.kind;
  $('#dbody').innerHTML = detailHTML(e);
  $('#drawer').classList.add('open'); $('#dbody').scrollTop = 0;
}
function closeDetail() { dstack.length = 0; $('#drawer').classList.remove('open'); }
const FIELD_LABEL = { category: 'Category', subCategory: 'Type', setTheme: 'Set', sellPrice: 'Sell price', buyPrice: 'Buy price', shopPrice: 'Shop price', seedPrice: 'Seed price', rarity: 'Rarity', creatureClass: 'Class', habitat: 'Habitat', growthDays: 'Growth days', regrows: 'Regrows', cookingGrade: 'Cooking grade', outputQty: 'Makes', unlock: 'Unlock', pronouns: 'Pronouns', galaxy: 'Galaxy', role: 'Kind', type: 'Kind', tiers: 'Tier chances', biome: 'Biome', status: 'Status', catalogNo: 'Catalog no.', taste: 'Taste', partner: 'Partner' };
const REF_LABEL = { lovedGifts: 'Loves these gifts', likedGifts: 'Likes', dislikedGifts: 'Dislikes', cooksInto: 'Used in dishes', creatures: 'Creatures found here', specialties: 'Local specialties', pieces: 'Pieces in this set', featured: 'Featured', currencies: 'Currencies', recipe: 'Crafted with', output: 'Makes', keeper: 'Shopkeeper', locations: 'Found in', contents: 'Contains', related: 'Related', neighbor: 'Neighbor met here' };
const BACK_LABEL = { lovedGifts: 'Loved gift of', likedGifts: 'Liked by', dislikedGifts: 'Disliked by', cooksInto: 'Ingredients that make this', creatures: 'Found on islets', specialties: 'Specialty of islets', pieces: 'Part of set', featured: 'Featured in', materials: 'Used as a material in', recipe: 'Recipe for', output: 'Made by recipe', currencies: 'Used at', keeper: 'Runs', spawn: 'Creatures here', locations: 'Found here', contents: 'Comes from', related: 'Related to', neighbor: 'Encounter islet' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function refList(v) {
  const out = [];
  const one = r => { if (!r) return; if (r.id && r.kind) out.push(refChip(r.id, r.qty ? '×' + r.qty : '')); else if (r.item && r.item.id) out.push(refChip(r.item.id, r.qty ? '×' + r.qty : '')); };
  if (Array.isArray(v)) v.forEach(one); else one(v);
  return out;
}
function detailHTML(e) {
  const facts = [], secs = [];
  const add = (k, v) => { if (v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)) facts.push([k, v]); };
  for (const k of Object.keys(e)) {
    const v = e[k];
    if (['id', 'slug', 'kind', 'name', 'description', 'icon', 'extra', 'notes', 'hasNotes', 'classKey', 'spawn', 'zone', 'tables', 'stock', 'schedule', 'updatedAt', 'countsAs', 'materials', 'birthday', 'size'].includes(k)) continue;
    if (v == null || v === '') continue;
    if (typeof v !== 'object') { let s = v; if (k === 'rarity') s = '★'.repeat(v); else if (typeof v === 'number') s = num(v) + (/Price/.test(k) ? ' Dough' : ''); else if (typeof v === 'boolean') s = v ? 'Yes' : 'No'; else s = cap(String(v).replace(/-/g, ' ')); add(FIELD_LABEL[k] || cap(k), esc(s)); continue; }
    if (Array.isArray(v) && v.every(x => typeof x !== 'object')) { add(FIELD_LABEL[k] || cap(k), esc(v.map(cap).join(', '))); continue; }
    const chips = refList(v);
    if (chips.length) secs.push([REF_LABEL[k] || cap(k), chips.join(' ')]);
  }
  if (e.size) add('Size', `${e.size.w} × ${e.size.h}`);
  if (e.birthday && e.birthday.month) add('Birthday', `${MONTHS[e.birthday.month - 1]} ${e.birthday.day}`);
  if (e.countsAs && e.countsAs.length) add('Counts as', esc(e.countsAs.map(c => c.name).join(', ')));
  for (const x of e.extra || []) add(x.label, x.href ? `<a href="${esc(x.href)}" target="_blank">${esc(x.value)}</a>` : esc(x.value));
  if (e.schedule) { add('Runs', esc(`${e.schedule.start} → ${String(e.schedule.end).replace('T', ' ')} (${e.schedule.timeBasis === 'server' ? 'server time' : 'UTC+' + e.schedule.utcOffset})`)); if (e.schedule.noticeUrl) add('Official notice', `<a href="${esc(e.schedule.noticeUrl)}" target="_blank">Open</a>`); }
  if (e.spawn && e.spawn.length) {
    add('Where', esc(where(e).join(', ')));
    add('Season', esc(spawnVals(e, 'seasons', 'All year').join(', ')));
    add('Time', esc(spawnVals(e, 'hours', 'Any time').join(', ')));
    add('Weather', esc(spawnVals(e, 'weather', 'Any weather').join(', ')));
  }
  if (e.materials && e.materials.length) {
    const chips = refList(e.materials);
    let cost = 0, known = true;
    for (const m of e.materials) { const it = PP.byId.get(m.item && m.item.id); const s = it && sell(it); if (s == null) known = false; else cost += s * (m.qty || 1); }
    const out = e.output && PP.byId.get(e.output.id); const os = out && sell(out);
    secs.unshift(['Materials', chips.join(' ') + (cost ? `<div class="note">Materials would sell for ${known ? '' : 'at least '}<b>${num(cost)}</b> Dough${os != null ? ` · the finished item sells for <b>${num(os)}</b> (${os - cost >= 0 ? '+' : ''}${num(os - cost)})` : ''}</div>` : '')]);
  }
  const shops = PP.shopBy.get(e.id);
  if (shops) secs.push(['Sold at', `<table class="t"><tbody>${shops.map(r => `<tr><td>${esc(r.shelf)}</td><td class="num"><b>${num(r.price)}</b> ${esc(r.currency)}</td><td>${esc(r.restocks)}</td></tr>`).join('')}</tbody></table>`]);
  // backlinks grouped
  const back = PP.back.get(e.id) || [], groups = new Map();
  for (const b of back) { const k = BACK_LABEL[b.field] || 'Mentioned by'; let g = groups.get(k); if (!g) groups.set(k, g = new Map()); g.set(b.from.id, b.from); }
  for (const [k, g] of groups) secs.push([k, [...g.values()].slice(0, 80).map(x => refChip(x.id)).join(' ') + (g.size > 80 ? ` <span class="muted">+${g.size - 80} more</span>` : '')]);
  if (e.kind === 'islet' && e.zone) secs.push(['Zone', `<span class="chip link" data-go="#/table/${esc(e.zone.table)}">${esc(String(e.zone.section).toUpperCase().replace('-', ' '))}</span>`]);
  if (e.tables) secs.push(['Pool tables', e.tables.map(t => `<span class="chip link" data-go="#/table/${esc(t.table)}/${esc(t.section)}">${esc(t.section)}</span>`).join(' ')]);
  if (e.stock) secs.push(['Stock list', `<span class="chip link" data-go="#/shopprices/${esc(e.name)}">See everything this shop sells</span>`]);
  const tabs = PP.inTables.get(e.id);
  if (tabs) { const u = new Map(); for (const m of tabs) if (m.t.key !== 'shops') u.set(m.t.key + '|' + m.s.id, m); if (u.size) secs.push(['Appears in tables', [...u.values()].slice(0, 30).map(m => `<span class="chip link" data-go="#/table/${esc(m.t.key)}/${esc(m.s.id)}">${esc(m.t.title)}${m.s.title ? ': ' + esc(m.s.title) : ''}</span>`).join(' ')]); }
  // fan research rows that name this entry in their first column
  const norm = t => String(t || '').toLowerCase().replace(/^encounter:\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  if (['islet', 'neighbor', 'planetoid', 'item'].includes(e.kind)) for (const x of PP.D.extras || []) for (const tb of x.tables || []) for (const r of tb.rows || []) {
    const cells = Array.isArray(r) ? r : Object.values(r);
    if (norm(cells[0]) !== norm(e.name) || cells.length < 3) continue;
    secs.push([`${tb.title} (fan research)`, `<dl class="facts" style="width:100%">${cells.slice(1).map((c, i) => (c ? `<dt>${esc((tb.columns || [])[i + 1] || '')}</dt><dd>${esc(c)}</dd>` : '')).join('')}</dl>`]);
  }
  const tracked = TRACKED.includes(e.kind);
  return `<div class="hero"><div class="pic">${pic(e)}</div><div><h2>${esc(e.name)}</h2><div class="muted">${esc(subline(e))}</div><div class="pr" style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${priceChips(e)}</div>
    ${tracked ? `<button class="btn sm ${PP.have[e.id] ? 'pri' : ''}" style="margin-top:8px" data-tick="${esc(e.id)}" data-redraw="1">${PP.have[e.id] ? '♥ Got it!' : '♡ Mark as collected'}</button>` : ''}
    ${e.kind === 'guide' ? `<button class="btn sm pri" style="margin-top:8px" data-go="#/guide/${esc(e.slug)}">Read guide</button>` : ''}</div></div>
    ${e.description ? `<p class="desc">${esc(e.description)}</p>` : ''}
    <dl class="facts">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>
    ${e.notes && e.kind !== 'guide' ? `<h3>Notes</h3><div class="md">${md(e.notes)}</div>` : ''}
    ${secs.map(([k, v]) => `<h3>${esc(k)}</h3><div class="refs">${v}</div>`).join('')}`;
}

// ---------- tiny markdown ----------
function md(src) {
  const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => {
      const hit = /^\/(\w[\w-]*)\/([\w-]+)$/.exec(u); if (hit) { const k = { gallery: null, neighbors: 'neighbor', furniture: 'furniture', recipes: 'recipe', starsea: null, guides: 'guide' }[hit[1]]; const ent = PP.D.entities.find(e => e.slug === hit[2] && (!k || e.kind === k)); if (ent) return ent.kind === 'guide' ? `<a href="#/guide/${ent.slug}">${t}</a>` : `<a href="#" data-open="${ent.id}">${t}</a>`; }
      return `<a href="${/^https?:/.test(u) ? u : 'https://miracleparade.com' + u}" target="_blank">${t}</a>`;
    });
  const lines = String(src).replace(/\r/g, '').split('\n'); let out = '', i = 0, list = null;
  const endList = () => { if (list) { out += `</${list}>`; list = null; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|/.test(l) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
      endList(); const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()));
      out += '<div class="tw"><table><tr>' + cells(l).map(c => `<th>${c}</th>`).join('') + '</tr>'; i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) { out += '<tr>' + cells(lines[i]).map(c => `<td>${c}</td>`).join('') + '</tr>'; i++; }
      out += '</table></div>'; continue;
    }
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) { endList(); const n = Math.min(m[1].length + 1, 4); out += `<h${n}>${inline(m[2])}</h${n}>`; }
    else if ((m = /^\s*[-*]\s+(.*)$/.exec(l))) { if (list !== 'ul') { endList(); out += '<ul>'; list = 'ul'; } out += `<li>${inline(m[1])}</li>`; }
    else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(l))) { if (list !== 'ol') { endList(); out += '<ol>'; list = 'ol'; } out += `<li>${inline(m[1])}</li>`; }
    else if ((m = /^>\s?(.*)$/.exec(l))) { endList(); out += `<div class="note">${inline(m[1])}</div>`; }
    else if (!l.trim()) endList();
    else { endList(); out += `<p>${inline(l)}</p>`; }
    i++;
  }
  endList(); return out;
}

// ---------- search ----------
function searchAll(q, limit) {
  q = q.trim().toLowerCase(); if (!q) return [];
  const words = q.split(/\s+/), hits = [];
  for (const r of PP.search) {
    let score = 0;
    if (r.n === q) score = 100; else if (r.n.startsWith(q)) score = 60; else if (r.n.includes(q)) score = 40;
    else if (words.every(w => r.n.includes(w))) score = 30; else if (words.every(w => r.n.includes(w) || r.x.includes(w))) score = 10;
    if (score) hits.push([score, r.e]);
  }
  hits.sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length);
  return hits.slice(0, limit || 200).map(h => h[1]);
}

// ---------- theme + clock ----------
function theme() { const t = store.get('theme', 'peach'); return t === 'dark' ? 'night' : t === 'light' ? 'peach' : t; }
function applyTheme() { document.documentElement.dataset.theme = theme(); }
applyTheme();
const REGIONS = { america: ['America', -5], europe: ['Europe', 1], asia: ['Asia', 8], tw: ['TW / HK / MO', 8] };
const RESET_HOUR = 6;
function serverNow() { const off = REGIONS[store.get('region', 'america')][1]; return new Date(Date.now() + off * 3600e3); } // read with getUTC*
function serverISO(d) { return (d || serverNow()).toISOString().slice(0, 19); }
function untilReset() { const n = serverNow(); const r = new Date(n); r.setUTCHours(RESET_HOUR, 0, 0, 0); if (r <= n) r.setUTCDate(r.getUTCDate() + 1); return r - n; }
function serverDayKey() { const n = new Date(serverNow() - RESET_HOUR * 3600e3); return n.toISOString().slice(0, 10); }
function dur(ms) { const s = Math.max(0, Math.floor(ms / 1000)); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`; }
function currentSeason() { const c = PP.D.calendar; if (!c || !c.seasons) return null; const now = serverISO(); return c.seasons.find(s => s.start <= now && now <= s.end) || null; }
function currentMarket() { const c = PP.D.calendar; if (!c || !c.market) return null; const now = serverISO(); return c.market.find(s => s.start <= now && now <= s.end) || null; }
function tickClock() {
  const el = $('#clock'); if (!el) return;
  const n = serverNow(), s = currentSeason();
  el.innerHTML = `<b>${String(n.getUTCHours()).padStart(2, '0')}:${String(n.getUTCMinutes()).padStart(2, '0')}</b> server (${REGIONS[store.get('region', 'america')][0]})${s ? ' · ' + cap(s.season) : ''}<br>Daily reset in ${dur(untilReset())}`;
}
setInterval(tickClock, 1000);
