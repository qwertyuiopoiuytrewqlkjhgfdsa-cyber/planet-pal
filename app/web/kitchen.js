'use strict';
// ---------- Kitchen: what counts as what, dish checker, "what can I cook?" ----------
const KQ = ['', '', 'Rare', 'Stellar'];
const KG_EMO = { Seafood: '⭐', Shellfish: '🐚', Fish: '🐟', 'Freshwater Fish': '🐟', 'Saltwater Fish': '🐠', Crab: '🦀', Shrimp: '🦐', Lobster: '🦞', 'Sea Urchin': '🟣', Vegetables: '🥬', Fruit: '🍎', Grains: '🌾', Flower: '🌷', Mushroom: '🍄', Meat: '🍖', Egg: '🥚', Milk: '🥛', 'Meat Dish': '🍖', 'Red Fruit': '🔴', 'Yellow Fruit': '🟡', 'Green Fruit': '🟢', 'Blue Fruit': '🔵', 'Red Vegetable': '🔴', 'Yellow Vegetable': '🟡', 'Green Vegetable': '🟢', 'Purple Vegetable': '🟣', Tomato: '🍅', Potato: '🥔', Carrot: '🥕', Corn: '🌽', Pepper: '🌶️', Garlic: '🧄', Eggplant: '🍆', Cucumber: '🥒', Cabbage: '🥬', Wheat: '🌾', Rice: '🍚', Apple: '🍎', Melon: '🍈', Pineapple: '🍍', Strawberry: '🍓', Blueberry: '🫐', Mango: '🥭', Plum: '🍑', Avocado: '🥑', 'Dragon Fruit': '🐉', 'Passion Fruit': '💛', 'Bamboo Shoot': '🎍', 'Cactus Fruit': '🌵' };
const KG_NOTE = {
  Seafood: 'NOT "anything from the sea". In this game Seafood is only the odd shore creatures below (sea stars, sea squirts and friends). Crabs, shrimp, lobsters, shellfish, sea urchins and fish are separate groups and do not count.',
  Shellfish: 'Clams, oysters, scallops, cockles and abalone. Crabs, shrimp and lobsters are NOT shellfish here; each is its own group.',
  Fish: 'Any fish you catch with a rod, freshwater or saltwater. The game data does not list this group out, so this is our reading of it: Freshwater Fish plus Saltwater Fish. Shore creatures do not count.',
  'Freshwater Fish': 'Fish caught in rivers, lakes and ponds.',
  'Saltwater Fish': 'Fish caught in the sea.',
  Crab: 'Crabs only. There is no "crustacean" group in the game: crabs, shrimp and lobsters are three separate groups.',
  Shrimp: 'Shrimp and prawns only. Not crabs, not lobsters.',
  Lobster: 'Lobsters only. Not shrimp, not crabs.',
  'Sea Urchin': 'Sea urchins only. They are not Seafood and not Shellfish.',
  Vegetables: 'Every vegetable crop in any grade: tomato, potato, carrot, corn, pepper, garlic, eggplant, cucumber and cabbage.',
  Fruit: 'Every fruit crop in any grade, plus tree fruit like Apple and Avocado.',
  Grains: 'Wheat, rice and corn in any grade.',
  Flower: 'Any picked flower. Hybrid colours are the Rare and Stellar ones.',
  Mushroom: 'The three mushrooms you gather.',
  'Meat Dish': 'The game data does not say what this covers. Best guess: Meat, or any fish or shore catch. Treat our answer for this slot as a guess.',
};
const K_COLOUR = /^(Red|Yellow|Green|Blue|Purple) (Fruit|Vegetable)$/;
let KM = null;
const KS = { tab: 'dishes', dish: null, slots: [], pick: 0, q: '', dq: '', ware: '', pot: [], pq: '', group: null, fitsOnly: false };

function kModel() {
  if (KM && KM.D === PP.D) return KM;
  const ings = [], byId = new Map(), groups = new Map();
  const addG = (name, ing) => { if (!groups.has(name)) groups.set(name, []); groups.get(name).push(ing); ing.groups.add(name); };
  for (const e of PP.D.entities) {
    if (e.kind === 'recipe' || !((e.cooksInto && e.cooksInto.length) || (e.countsAs && e.countsAs.length))) continue;
    const crit = e.kind === 'critter';
    const ing = { id: e.id, e, name: e.name, groups: new Set(), crit, grade: e.cookingGrade || (crit && e.rarity >= 2 ? Math.min(3, e.rarity) : 1), gradeKnown: !crit || e.rarity != null };
    for (const c of e.countsAs || []) addG(c.name, ing);
    if (crit && e.creatureClass) { addG(e.creatureClass, ing); if (/Fish$/.test(e.creatureClass)) addG('Fish', ing); }
    ings.push(ing); byId.set(ing.id, ing);
  }
  const dishes = [];
  for (const e of PP.byKind.recipe || []) {
    const s = X(e, 'Ingredients'); if (!s) continue;
    const slots = s.split(' + ').map(raw => {
      let t = raw.trim(), grade = 0; const m = t.match(/^(.*?)\s*\((Rare|Stellar)\)$/);
      if (m) { t = m[1]; grade = m[2] === 'Rare' ? 2 : 3; }
      if (/^Vegetable\s*\/?\s*Meat Dish$/.test(t)) return { any: true, grade, label: 'Any ingredient' + (grade ? ` (${KQ[grade]})` : '') };
      const alts = t.split(' / ').map(a => { a = a.trim(); return { term: a === 'Vegetable' ? 'Vegetables' : a, grade }; });
      return { alts, grade, label: alts.map(a => a.term).join(' or ') + (grade ? ` (${KQ[grade]})` : '') };
    });
    const ci = X(e, 'Cooked in') || '';
    dishes.push({ id: e.id, e, name: e.name, slots, ware: ci.split(' · ')[0] || '', level: +((ci.match(/Level (\d+)/) || [])[1] || 0), effect: X(e, 'Effects') || '', type: X(e, 'Dish type') || '', raw: s });
  }
  // ingredients the recipes name but the database has no entry for yet
  for (const d of dishes) for (const sl of d.slots) for (const a of sl.alts || []) {
    if (groups.has(a.term) || a.term === 'Meat Dish') continue;
    const real = ings.find(i => i.name === a.term && !i.phantom); if (real) { addG(a.term, real); continue; }
    const src = PP.D.entities.find(x => x.name === a.term + ' Tree') || PP.D.entities.find(x => x.name === a.term.split(' ')[0] && x.kind === 'forage');
    const ing = { id: 'x:' + a.term, name: a.term, phantom: true, src, groups: new Set(), grade: 1, gradeKnown: true };
    addG(a.term, ing); ings.push(ing); byId.set(ing.id, ing);
  }
  for (const d of dishes) d.spec = d.slots.reduce((n, sl) => n + (sl.any ? 999 : Math.min(...sl.alts.map(a => (groups.get(a.term) || []).length || 400))) - sl.grade * 3, 0);
  ings.sort((a, b) => a.name.localeCompare(b.name)); dishes.sort((a, b) => a.name.localeCompare(b.name));
  for (const d of dishes) for (const sl of d.slots) for (const a of sl.alts || []) { const g = groups.get(a.term); if (g) (g.dishes = g.dishes || new Set()).add(d); }
  return (KM = { D: PP.D, ings, byId, groups, dishes, dishById: new Map(dishes.map(d => [d.id, d])) });
}
const kGradeWord = g => g === 3 ? 'Stellar' : g === 2 ? 'Rare' : 'normal';
// does this ingredient fit this recipe slot?  s: ok | maybe | no
function kFit(ing, sl) {
  let guess = false;
  if (!sl.any) {
    const hit = sl.alts.find(a => ing.groups.has(a.term));
    if (!hit) {
      if (sl.alts.some(a => a.term === 'Meat Dish') && (ing.name === 'Meat' || ing.crit)) guess = true;
      else return { s: 'no', why: `${ing.name} counts as ${[...ing.groups].join(', ') || 'nothing we know of'}, and this slot needs ${sl.label}.` };
    }
  }
  if (sl.grade) {
    if (ing.grade < sl.grade) return { s: 'no', why: `Right kind of thing, wrong quality: this slot needs ${KQ[sl.grade]}, and ${ing.name} is ${kGradeWord(ing.grade)} quality${ing.gradeKnown ? '' : ' as far as the data shows'}.` };
    if (ing.grade > sl.grade) return { s: 'maybe', why: `${ing.name} is ${kGradeWord(ing.grade)}, higher than the ${KQ[sl.grade]} this slot asks for. The game data only confirms ${KQ[sl.grade]} here, so it may make a fancier dish instead.` };
  }
  if (guess) return { s: 'maybe', why: `"Meat Dish" is not spelled out in the game data. ${ing.name} is our best guess for it.` };
  if (ing.phantom) return { s: 'ok', why: `${ing.name} is named by the recipe itself.` };
  return { s: 'ok', why: `${ing.name} counts as ${sl.any ? 'an ingredient' : sl.alts.find(a => ing.groups.has(a.term)).term}${sl.grade ? ' and is ' + KQ[sl.grade] + ' quality' : ''}.` };
}
function kPerms(n) { const out = []; (function go(a, rest) { if (!rest.length) return out.push(a); rest.forEach((x, i) => go(a.concat(x), rest.filter((_, j) => j !== i))); })([], [...Array(n).keys()]); return out; }
// can these ingredients fill the dish's slots (each ingredient in a different slot)?  returns ok | maybe | null
function kMatch(d, ings) {
  if (ings.length > d.slots.length) return null;
  let best = null;
  for (const p of kPerms(d.slots.length)) {
    let st = 'ok';
    for (let i = 0; i < ings.length && st; i++) { const f = kFit(ings[i], d.slots[p[i]]).s; if (f === 'no') st = null; else if (f === 'maybe') st = 'maybe'; }
    if (st === 'ok') return 'ok'; if (st) best = st;
  }
  return best;
}
const kBadge = g => g > 1 ? `<span class="kq kq${g}">${KQ[g]}</span>` : '';
const kPic = ing => ing.phantom ? blobSVG(KG_EMO[ing.name] || '🥄', ing.name) : pic(ing.e);
function kIngCard(ing, attrs, cls, foot) {
  return `<div class="king ${cls || ''}" ${attrs || ''} title="${esc([...ing.groups].join(', '))}">${kPic(ing)}<div class="nm">${esc(ing.name)}</div>${kBadge(ing.grade)}${foot || ''}${ing.phantom ? '' : `<button class="kinfo" data-open="${esc(ing.id)}" title="Where to find it">i</button>`}</div>`;
}
function kSlotChips(d) {
  return d.slots.map(sl => sl.any ? `<span class="chip kany">${esc(sl.label)}</span>` : `<span class="kslotc">${sl.alts.map(a => `<span class="chip link" data-kgroup="${esc(a.term)}">${KG_EMO[a.term] || '🥄'} ${esc(a.term)}</span>`).join('<small>or</small>')}${kBadge(sl.grade)}</span>`).join('<b class="kplus">+</b>');
}
function kDishRow(d, extra) {
  return `<div class="kdish" data-kdish="${esc(d.id)}">${pic(d.e)}<div class="kd1"><div class="nm">${esc(d.name)}</div><div class="meta">${esc([d.ware, d.level ? 'Chef Lv ' + d.level : '', d.type].filter(Boolean).join(' · '))}${d.effect ? ' · ✨ ' + esc(d.effect) : ''}</div><div class="kslots">${kSlotChips(d)}</div></div>${extra || ''}</div>`;
}
const kWares = () => [...new Set(kModel().dishes.map(d => d.ware).filter(Boolean))].sort();
const kWareSel = id => `<select id="${id}"><option value="">Any cookware</option>${kWares().map(w => `<option${KS.ware === w ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select>`;

// ----- tab: dishes / checker -----
function kDishList() {
  const M = kModel(), q = KS.dq.toLowerCase();
  const a = M.dishes.filter(d => (!KS.ware || d.ware === KS.ware) && (!q || (d.name + ' ' + d.raw + ' ' + d.effect + ' ' + d.type).toLowerCase().includes(q)));
  return a.map(d => kDishRow(d, '<span class="btn sm pri">Check it</span>')).join('') || `<div class="empty">${mascotSVG('')}No dish matches that.</div>`;
}
function kPickGrid() {
  const M = kModel(), d = M.dishById.get(KS.dish), sl = d.slots[KS.pick], q = KS.q.toLowerCase();
  const rank = { ok: 0, maybe: 1, no: 2 };
  let a = M.ings.map(ing => ({ ing, f: kFit(ing, sl) })).filter(x => (!q || (x.ing.name + ' ' + [...x.ing.groups].join(' ')).toLowerCase().includes(q)) && (!KS.fitsOnly || x.f.s !== 'no'));
  a.sort((x, y) => rank[x.f.s] - rank[y.f.s] || x.ing.name.localeCompare(y.ing.name));
  const nOk = a.filter(x => x.f.s !== 'no').length;
  return `<div class="muted" style="margin:4px 0 8px">${nOk} of ${a.length} shown ingredients fit slot ${KS.pick + 1}. Green fits, red does not. Click one to put it in.</div><div class="kgrid">${a.map(x => kIngCard(x.ing, `data-kput="${esc(x.ing.id)}"`, 'k' + x.f.s, `<span class="kmark">${x.f.s === 'ok' ? '✓' : x.f.s === 'maybe' ? '?' : '✗'}</span>`)).join('')}</div>`;
}
function kChecker() {
  const M = kModel(), d = M.dishById.get(KS.dish); if (!d) { KS.dish = null; return kDishes(); }
  const chosen = d.slots.map((_, i) => M.byId.get(KS.slots[i]) || null), fits = chosen.map((ing, i) => ing ? kFit(ing, d.slots[i]) : null);
  const filled = chosen.filter(Boolean).length, bad = fits.filter(f => f && f.s === 'no').length, unsure = fits.filter(f => f && f.s === 'maybe').length;
  let verdict = `<div class="kverdict kwait">Fill ${d.slots.length - filled} more slot${d.slots.length - filled === 1 ? '' : 's'} and I'll tell you if it works.</div>`;
  if (bad) verdict = `<div class="kverdict kno"><b>✗ Not right yet.</b> ${fits.map((f, i) => f && f.s === 'no' ? `<div>Slot ${i + 1}: ${esc(f.why)}</div>` : '').join('')}</div>`;
  else if (filled === d.slots.length) {
    const others = M.dishes.filter(o => o !== d && o.ware === d.ware && o.slots.length === d.slots.length && o.spec < d.spec && kMatch(o, chosen));
    verdict = unsure ? `<div class="kverdict kmaybe"><b>? Probably, but not certain.</b> ${fits.map((f, i) => f.s === 'maybe' ? `<div>Slot ${i + 1}: ${esc(f.why)}</div>` : '').join('')}</div>`
      : `<div class="kverdict kok"><b>✓ Yes! That makes ${esc(d.name)}</b>${d.ware ? ' in the ' + esc(d.ware) : ''}${d.level ? ` (needs Chef Level ${d.level})` : ''}.</div>`;
    if (others.length) verdict += `<div class="kverdict kmaybe">Heads up: these exact ingredients also fit a more specific recipe, so the game may cook that instead: ${others.map(o => `<span class="chip link" data-kdish="${esc(o.id)}">${esc(o.name)}</span>`).join(' ')}</div>`;
  }
  return `<div class="bar"><button class="btn" data-kback="1">← All dishes</button><button class="btn sm" data-kclear="1">Empty the slots</button><button class="btn sm" data-open="${esc(d.id)}">Dish details</button></div>
  <div class="tile khero">${pic(d.e)}<div><h2 style="margin:0">${esc(d.name)}</h2><div class="meta">${esc([d.ware, d.level ? 'Chef Level ' + d.level : '', d.type].filter(Boolean).join(' · '))}${d.effect ? ' · ✨ ' + esc(d.effect) : ''}</div><div class="kslots" style="margin-top:8px">${kSlotChips(d)}</div></div></div>
  <div class="kslotrow">${d.slots.map((sl, i) => { const ing = chosen[i], f = fits[i]; return `<div class="kslot${KS.pick === i ? ' on' : ''} ${f ? 'k' + f.s : ''}" data-kslot="${i}"><div class="kneed">Slot ${i + 1} needs<br><b>${esc(sl.label)}</b></div>${ing ? `${kPic(ing)}<div class="nm">${esc(ing.name)} ${kBadge(ing.grade)}</div><div class="kwhy">${f.s === 'ok' ? '✓' : f.s === 'maybe' ? '?' : '✗'} ${esc(f.why)}</div>` : `<div class="kempty">＋<br><small>pick below</small></div>`}</div>`; }).join('')}</div>
  ${verdict}
  <h2>Pick for slot ${KS.pick + 1}: ${esc(d.slots[KS.pick].label)}</h2>
  <div class="bar"><input id="kq" type="search" placeholder="Filter ingredients… (name or group)" value="${esc(KS.q)}"><label class="chip"><input type="checkbox" id="kfits"${KS.fitsOnly ? ' checked' : ''}> only show ones that fit</label></div>
  <div id="kpick">${kPickGrid()}</div>`;
}
function kDishes() {
  if (KS.dish) return kChecker();
  return `<p class="sub">Pick a dish. You'll see exactly what each slot accepts, then you can drop ingredients in and get a right-or-wrong answer.</p>
  <div class="bar"><input id="kdq" type="search" placeholder="Find a dish… (name, ingredient, effect)" value="${esc(KS.dq)}">${kWareSel('kware')}</div><div id="kdlist">${kDishList()}</div>`;
}
// ----- tab: what can I cook? -----
function kPotResults() {
  const M = kModel(), ings = KS.pot.map(id => M.byId.get(id)).filter(Boolean);
  if (!ings.length) return `<div class="empty">${mascotSVG('')}Add up to four ingredients and I'll list every dish they make.</div>`;
  const full = [], part = [];
  for (const d of M.dishes) { if (KS.ware && d.ware !== KS.ware) continue; const m = kMatch(d, ings); if (!m) continue; (d.slots.length === ings.length ? full : part).push({ d, m }); }
  full.sort((a, b) => a.d.spec - b.d.spec); part.sort((a, b) => a.d.slots.length - b.d.slots.length || a.d.spec - b.d.spec);
  const tag = x => x.m === 'maybe' ? '<span class="chip">? not certain</span>' : '';
  return `<h2>These ${ings.length} ingredient${ings.length === 1 ? '' : 's'} make</h2>${full.length ? full.map((x, i) => kDishRow(x.d, (i === 0 && full.length > 1 ? '<span class="chip sell">most specific match</span>' : '') + tag(x))).join('') + (full.length > 1 ? '<p class="muted">More than one recipe fits. The game should pick the most specific one (listed first), but that order is our reading, not something the data states.</p>' : '') : '<p class="muted">No dish uses exactly these and nothing else.</p>'}
  ${part.length ? `<h2>Add more to make</h2>${part.slice(0, 40).map(x => kDishRow(x.d, `<span class="chip">needs ${x.d.slots.length - ings.length} more</span>` + tag(x))).join('')}` : ''}`;
}
function kPotGrid() {
  const M = kModel(), q = KS.pq.toLowerCase();
  return M.ings.filter(i => !q || (i.name + ' ' + [...i.groups].join(' ')).toLowerCase().includes(q)).map(i => kIngCard(i, `data-kadd="${esc(i.id)}"`)).join('');
}
function kPot() {
  const M = kModel();
  return `<p class="sub">Put in what you have. I'll tell you what it cooks into.</p>
  <div class="kslotrow">${[0, 1, 2, 3].map(i => { const ing = M.byId.get(KS.pot[i]); return `<div class="kslot ${ing ? 'kok' : ''}"${ing ? ` data-kdel="${i}" title="Click to take it out"` : ''}>${ing ? `${kPic(ing)}<div class="nm">${esc(ing.name)} ${kBadge(ing.grade)}</div><div class="kwhy">${esc([...ing.groups].join(' · '))}</div>` : '<div class="kempty">＋</div>'}</div>`; }).join('')}</div>
  <div class="bar">${kWareSel('kware')}<button class="btn sm" data-kpotclear="1">Empty the pot</button></div>
  <div id="kpotres">${kPotResults()}</div>
  <h2>Ingredients</h2><div class="bar"><input id="kpq" type="search" placeholder="Filter ingredients… try “shellfish” or “tomato”" value="${esc(KS.pq)}"></div><div class="kgrid" id="kpotgrid">${kPotGrid()}</div>`;
}
// ----- tab: what counts as what -----
function kGroups() {
  const M = kModel();
  if (KS.group && M.groups.has(KS.group)) {
    const g = M.groups.get(KS.group), name = KS.group, ds = [...(g.dishes || [])];
    const note = KG_NOTE[name] || (K_COLOUR.test(name) ? `Decided by the colour of the item itself, so one crop can land in different colour groups depending on its grade or crown colour.` : g.length === 1 && g[0].phantom ? `The recipes ask for ${name} by name, but the item is not in our database yet${g[0].src ? `. It most likely comes from ${g[0].src.name}` : ''}.` : `Any grade of ${name} counts.`);
    return `<div class="bar"><button class="btn" data-kgroup="">← All groups</button></div><div class="tile"><h2 style="margin:0">${KG_EMO[name] || '🥄'} ${esc(name)} <span class="muted">· ${g.length} ingredient${g.length === 1 ? '' : 's'}</span></h2><p>${esc(note)}</p>${g[0].phantom && g[0].src ? `<span class="chip link" data-open="${esc(g[0].src.id)}">Open ${esc(g[0].src.name)}</span>` : ''}</div>
    <h2>Everything that counts as ${esc(name)}</h2><div class="kgrid">${[...g].sort((a, b) => a.grade - b.grade || a.name.localeCompare(b.name)).map(i => kIngCard(i, i.phantom ? '' : `data-open="${esc(i.id)}"`)).join('')}</div>
    <h2>Dishes that ask for ${esc(name)} (${ds.length})</h2>${ds.map(d => kDishRow(d, '<span class="btn sm pri">Check it</span>')).join('') || '<p class="muted">None by name.</p>'}`;
  }
  const order = ['Seafood', 'Shellfish', 'Crab', 'Shrimp', 'Lobster', 'Sea Urchin', 'Fish', 'Freshwater Fish', 'Saltwater Fish', 'Vegetables', 'Fruit', 'Grains', 'Flower', 'Mushroom', 'Meat', 'Egg', 'Milk'];
  const names = [...M.groups.keys()], tile = n => { const g = M.groups.get(n); return `<div class="tile click kgt" data-kgroup="${esc(n)}"><h3><span class="temo">${KG_EMO[n] || '🥄'}</span>${esc(n)}</h3><div class="kgpics">${g.slice(0, 5).map(kPic).join('')}</div><p class="muted">${g.length} ingredient${g.length === 1 ? '' : 's'} · ${(g.dishes || new Set()).size} dishes</p></div>`; };
  const big = order.filter(n => M.groups.has(n)), colour = names.filter(n => K_COLOUR.test(n)).sort(), rest = names.filter(n => !big.includes(n) && !colour.includes(n)).sort();
  return `<p class="sub">Recipes ask for groups, not items. Click a group to see every single thing that counts as it.</p>
  <div class="kverdict kwait"><b>The ones that trip people up:</b> "Seafood" is only sea stars, sea squirts and similar oddities. Crabs, shrimp, lobsters, shellfish and sea urchins are each their own group, and none of them count as Seafood or as each other. There is no "crustacean" group.<br><b>Quality words:</b> "(Rare)" on a slot means a Strange or Plump crop, a hybrid flower, or a two-star catch. "(Stellar)" means a Dreamcrown or Crown crop, or a three-star catch.</div>
  <h2>Main groups</h2><div class="tiles">${big.map(tile).join('')}</div><h2>Colour groups</h2><div class="tiles">${colour.map(tile).join('')}</div><h2>Single ingredients</h2><div class="tiles">${rest.map(tile).join('')}</div>`;
}
function kBody() { return KS.tab === 'pot' ? kPot() : KS.tab === 'groups' ? kGroups() : kDishes(); }
function kRender(keepScroll) { const v = $('#view'), y = v.scrollTop; $('#kbody').innerHTML = kBody(); document.querySelectorAll('#ktabs button').forEach(b => b.classList.toggle('on', b.dataset.ktab === KS.tab)); v.scrollTop = keepScroll ? y : 0; }
VIEWS.kitchen = () => `<h1>Kitchen</h1><p class="sub">What every recipe really wants, and whether your ingredients are right</p>
  <div class="tabs" id="ktabs">${[['dishes', '🍲 Check a dish'], ['pot', '🥘 What can I cook?'], ['groups', '🔎 What counts as what?']].map(([k, l]) => `<button data-ktab="${k}"${KS.tab === k ? ' class="on"' : ''}>${l}</button>`).join('')}</div><div id="kbody">${kBody()}</div>`;
NAV_ICON.kitchen = '👩‍🍳';
NAV.find(s => s[0] === 'Know-how')[1].unshift(['kitchen', 'Kitchen']);
function kOpenDish(id) { const d = kModel().dishById.get(id); if (!d) return false; Object.assign(KS, { tab: 'dishes', dish: id, slots: [], pick: 0, q: '' }); return true; }
function kGo() { if (typeof closeDetail === 'function' && $('#drawer').classList.contains('open')) closeDetail(); if (routeKey !== 'kitchen') go('#/kitchen'); else kRender(); }

document.addEventListener('click', ev => {
  const t = ev.target, c = s => t.closest(s); let el;
  if (c('.kinfo') || c('[data-open]')) return;
  if ((el = c('[data-ktab]'))) { KS.tab = el.dataset.ktab; return kRender(); }
  if ((el = c('[data-kgroup]'))) { ev.stopPropagation(); KS.tab = 'groups'; KS.group = el.dataset.kgroup || null; return kGo(); }
  if ((el = c('[data-kdish]'))) { if (kOpenDish(el.dataset.kdish)) kGo(); return; }
  if (c('[data-kback]')) { KS.dish = null; return kRender(); }
  if (c('[data-kclear]')) { KS.slots = []; KS.pick = 0; return kRender(true); }
  if ((el = c('[data-kslot]'))) { KS.pick = +el.dataset.kslot; return kRender(true); }
  if ((el = c('[data-kput]'))) { const d = kModel().dishById.get(KS.dish); KS.slots[KS.pick] = el.dataset.kput; const nx = d.slots.findIndex((_, i) => !KS.slots[i]); if (nx >= 0) KS.pick = nx; return kRender(true); }
  if ((el = c('[data-kadd]'))) { if (KS.pot.length >= 4) return toast('The pot holds four ingredients'); KS.pot.push(el.dataset.kadd); return kRender(true); }
  if ((el = c('[data-kdel]'))) { KS.pot.splice(+el.dataset.kdel, 1); return kRender(true); }
  if (c('[data-kpotclear]')) { KS.pot = []; return kRender(true); }
}, true);
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'kdq') { KS.dq = t.value; $('#kdlist').innerHTML = kDishList(); }
  else if (t.id === 'kq') { KS.q = t.value; $('#kpick').innerHTML = kPickGrid(); }
  else if (t.id === 'kpq') { KS.pq = t.value; $('#kpotgrid').innerHTML = kPotGrid(); }
});
document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'kware') { KS.ware = t.value; if (KS.tab === 'pot') $('#kpotres').innerHTML = kPotResults(); else $('#kdlist').innerHTML = kDishList(); }
  else if (t.id === 'kfits') { KS.fitsOnly = t.checked; $('#kpick').innerHTML = kPickGrid(); }
});
// item and dish pop-outs get a Kitchen box
const kBaseDetail = detailHTML;
detailHTML = function (e) {
  let h = kBaseDetail(e), box = '';
  const M = kModel(), d = M.dishById.get(e.id), ing = M.byId.get(e.id);
  if (d) box = `<div class="kbox"><b>👩‍🍳 What it really needs</b><div class="kslots">${kSlotChips(d)}</div><button class="btn sm pri" data-kdish="${esc(d.id)}">Check my ingredients</button></div>`;
  else if (ing) box = `<div class="kbox"><b>👩‍🍳 In the kitchen this counts as</b><div class="kslots">${[...ing.groups].map(g => `<span class="chip link" data-kgroup="${esc(g)}">${KG_EMO[g] || '🥄'} ${esc(g)}</span>`).join(' ')} ${kBadge(ing.grade) || '<span class="chip">normal quality</span>'}</div></div>`;
  if (!box) return h;
  const i = h.indexOf('<div class="facts"'); return i >= 0 ? h.slice(0, i) + box + h.slice(i) : h + box;
};
