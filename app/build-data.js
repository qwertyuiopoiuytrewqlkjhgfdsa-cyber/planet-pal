// Builds app/web/data.js from the research folder.
//   node build-data.js            use the files already downloaded
//   node build-data.js --fetch    download fresh copies from the Miracle Parade API first
const fs = require('fs');
const path = require('path');
const { normalize } = require('./web/normalize.js');

const R = path.join(__dirname, '..', 'research');
const API = 'https://api.miracleparade.com/v1';
const UA = { 'User-Agent': 'PetitPlanetCompanion/1.0 (personal fan tool)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(url + ' -> ' + r.status);
  return r.text();
}

async function main() {
  fs.mkdirSync(path.join(R, 'ds'), { recursive: true });
  if (process.argv.includes('--fetch')) {
    fs.writeFileSync(path.join(R, 'export.json'), await get(API + '/export'));
    const idx = JSON.parse(await get(API + '/datasets?langs=eng'));
    fs.writeFileSync(path.join(R, 'datasets_index.json'), JSON.stringify(idx));
    for (const d of idx) {
      fs.writeFileSync(path.join(R, 'ds', d.key + '.json'), await get(`${API}/datasets/${d.key}?langs=eng`));
      await sleep(350);
    }
    for (const k of ['calendar', 'starsea-call-schedule'])
      fs.writeFileSync(path.join(R, `ds_${k}.json`), await get(`${API}/datasets/${k}?langs=eng`));
  }
  const exp = JSON.parse(fs.readFileSync(path.join(R, 'export.json'), 'utf8'));
  const datasets = {};
  for (const f of fs.readdirSync(path.join(R, 'ds')).sort()) {
    if (f.endsWith('.json')) datasets[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(R, 'ds', f), 'utf8'));
  }
  const opt = f => fs.existsSync(path.join(R, f)) ? JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')) : null;
  datasets.__calendar = opt('ds_calendar.json');
  datasets.__schedule = opt('ds_starsea-call-schedule.json');

  const extras = [];
  const xdir = path.join(R, 'extra');
  if (fs.existsSync(xdir)) {
    for (const f of fs.readdirSync(xdir).sort()) {
      if (!f.endsWith('.json')) continue;
      try {
        const j = JSON.parse(fs.readFileSync(path.join(xdir, f), 'utf8'));
        j.key = f.replace(/\.json$/, '');
        extras.push(j);
      } catch (e) { console.warn('skip', f, e.message); }
    }
  }
  const db = normalize(exp, datasets, extras, { source: 'bundled' });
  // Guide bodies go to their own file so the main catalog loads fast.
  const guides = {};
  for (const e of db.entities) if (e.kind === 'guide') { guides[e.slug] = e.notes || ''; delete e.notes; }
  const out = path.join(__dirname, 'web');
  fs.writeFileSync(path.join(out, 'data.js'), 'window.PP_DATA=' + JSON.stringify(db) + ';');
  fs.writeFileSync(path.join(out, 'guides.js'), 'window.PP_GUIDES=' + JSON.stringify(guides) + ';');
  const counts = {};
  for (const e of db.entities) counts[e.kind] = (counts[e.kind] || 0) + 1;
  console.log(counts, 'tables', db.tables.length, 'extras', extras.length);
  console.log('data.js', (fs.statSync(path.join(out, 'data.js')).size / 1e6).toFixed(2), 'MB', 'guides.js', (fs.statSync(path.join(out, 'guides.js')).size / 1e6).toFixed(2), 'MB');
}
main().catch(e => { console.error(e); process.exit(1); });
