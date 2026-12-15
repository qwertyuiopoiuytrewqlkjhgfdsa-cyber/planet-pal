// Shared by the build script (Node) and the live "Sync" button (in the app).
// Turns the Miracle Parade API export + reference tables into one compact English database.
(function (root) {
  const LOCALES = new Set(['eng','chs','cht','fra','deu','spa','por','rus','jpn','kor','tha','vie','ind','tur','ita']);
  const FACT = new Set(['game','value','override']);

  function isLocaleMap(v) {
    const k = Object.keys(v);
    return k.length > 0 && k.every(x => LOCALES.has(x));
  }
  function isFact(v) {
    const k = Object.keys(v);
    return k.length > 0 && k.includes('value') && k.every(x => FACT.has(x));
  }
  function simp(v) {
    if (v === null || v === undefined) return null;
    if (Array.isArray(v)) return v.map(simp);
    if (typeof v === 'object') {
      const keys = Object.keys(v);
      if (keys.length === 0) return '';
      if (isLocaleMap(v)) return v.eng !== undefined ? v.eng : v[keys[0]];
      if (isFact(v)) return simp(v.value);
      const o = {};
      for (const k of keys) o[k] = simp(v[k]);
      return o;
    }
    return v;
  }

  const DROP = new Set(['visibility', 'gameId', 'createdAt', 'authors']);

  function normalize(exportJson, datasets, extras, meta) {
    const ents = [];
    for (const kind of Object.keys(exportJson)) {
      for (const raw of exportJson[kind]) {
        const e = simp(raw);
        for (const k of DROP) delete e[k];
        e.kind = kind;
        if (kind === 'guide') {
          // Guide text is kept separately so the catalog stays light.
          e.hasNotes = !!e.notes;
        }
        if (Array.isArray(e.extra)) {
          e.extra = e.extra.filter(x => x && x.label && x.value !== null && x.value !== '')
            .map(x => x.href ? { label: x.label, value: String(x.value), href: x.href } : { label: x.label, value: String(x.value) });
        }
        ents.push(e);
      }
    }
    const tables = [];
    for (const key of Object.keys(datasets || {})) {
      const d = datasets[key];
      if (!d || !Array.isArray(d.sections) || key === 'icons') continue;
      const t = {
        key,
        title: simp(d.title) || key,
        intro: simp(d.intro) || '',
        sections: d.sections.map(s => ({
          id: s.id || '',
          title: simp(s.title) || '',
          intro: simp(s.intro) || '',
          columns: (s.columns || []).map(c => ({ key: c.key, type: c.type || 'text', label: simp(c.label) || c.key })),
          rows: (s.rows || []).map(simp),
        })),
      };
      tables.push(t);
    }
    return {
      meta: Object.assign({ builtAt: new Date().toISOString() }, meta || {}),
      entities: ents,
      tables,
      calendar: datasets && datasets.__calendar ? simp(datasets.__calendar) : null,
      schedule: datasets && datasets.__schedule ? simp(datasets.__schedule) : null,
      extras: extras || [],
    };
  }

  const api = { normalize, simp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PPNormalize = api;
})(typeof window !== 'undefined' ? window : globalThis);
