(() => {
'use strict';

const D = window.APP_DATA;
const VZ = window.VZ;
const KEY = 'palestra.v1';      // stessa chiave delle versioni precedenti: i dati si conservano
const VERSION = '3.3';

/* ---------- utilità ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => keyOf(new Date());
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const wdIndex = d => (d.getDay() + 6) % 7; // 0 = lunedì
const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const DAYS_FULL = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
const fmtLong = d => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = k => fromKey(k).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const fmtShortWd = k => fromKey(k).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
const num = v => {
  if (v === '' || v == null) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const fmtN = n => (Math.round(n * 100) / 100).toString().replace('.', ',');
const fmtInt = n => Math.round(n).toLocaleString('it-IT');
const uid = () => Math.random().toString(36).slice(2, 9);
const clone = o => JSON.parse(JSON.stringify(o));
const recText = s => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`);
const shortMeal = m => (m.name.startsWith('Spuntino') ? 'Spuntino' : m.name);
const groupName = id => (D.groups.find(g => g[0] === id) || D.groups[D.groups.length - 1])[1];
const kgText = v => (v == null ? 'corpo libero' : `${fmtN(v)} kg`);
/* esercizi a corpo libero: 'off' pesi normali, 'bw' solo peso corporeo, 'add' peso corporeo più zavorra */
const restFor = ex => (ex && ex.rest) || S.settings.rest;
const bwMode = ex => (ex && (ex.bw === 'bw' || ex.bw === 'add') ? ex.bw : 'off');
const flagsTxt = a => [a.slip ? `${a.slip} ${a.slip === 1 ? 'sgarro' : 'sgarri'}` : '', a.skip ? `${a.skip} ${a.skip === 1 ? 'saltato' : 'saltati'}` : ''].filter(Boolean).join(', ');

/* ---------- varianti e gruppi: struttura di un esercizio ----------
   Esercizio semplice:   { id, name, group, sets, reps, kg, note }
   Con varianti:         { id, name, group, note, variants: [{ id, name, sets, reps, kg }] }
   Le serie registrate stanno sotto una chiave: id dell'esercizio, oppure id~variante. */
const hasVars = ex => Array.isArray(ex.variants) && ex.variants.length > 0;
const skey = (ex, v) => (v ? `${ex.id}~${v.id}` : ex.id);
const plan = (ex, v) => (v ? { name: v.name, sets: v.sets, reps: v.reps, kg: v.kg, note: ex.note, bw: bwMode(ex) } : { name: ex.name, sets: ex.sets, reps: ex.reps, kg: ex.kg, note: ex.note, bw: bwMode(ex) });

/* sposta le serie già registrate di un esercizio sotto la chiave della sua prima variante */
function moveHistory(s, exId, toKey, name, group) {
  Object.values(s.days).forEach(d => {
    if (d.sets && d.sets[exId]) { d.sets[toKey] = d.sets[exId]; delete d.sets[exId]; }
    if (d.count && d.count[exId] != null) { d.count[toKey] = d.count[exId]; delete d.count[exId]; }
    if (d.names && d.sets && d.sets[toKey]) d.names[toKey] = name;
    if (d.grp && d.sets && d.sets[toKey]) d.grp[toKey] = group;
    if (d.sets && d.sets[toKey]) { d.variant ||= {}; d.variant[exId] = toKey.split('~')[1]; }
  });
}
function toVariants(s, ex, variants) {
  ex.variants = variants;
  delete ex.sets; delete ex.reps; delete ex.kg;
  moveHistory(s, ex.id, skey(ex, variants[0]), variants[0].name, ex.group);
}

/* ---------- stato salvato nel telefono ---------- */
const THEME_IDS = ['apple', 'dark', 'sport', 'oceano', 'forest'];
/* ---------- 3.0: dati di Alimentazione (definiti prima del primo caricamento) ---------- */
const UNITS = ['g', 'kg', 'ml', 'L', 'pezzi', 'confezioni'];
/* Tipologie di alimenti intercambiabili: nella lista contano insieme (es. 200 g di "carne bianca o pesce non grasso") */
const KINDS = [
  { id: 'bianca', label: 'Carne bianca e pesce non grasso', cat: 'carne', foods: ['pollo', 'tacchino', 'lonza', 'cosce', 'coniglio', 'merluzzo', 'spigola', 'orata', 'spada', 'tonnofresco', 'cernia', 'capone', 'dentice', 'calamari', 'polpo'] },
  { id: 'rossa', label: 'Carne rossa e hamburger', cat: 'carne', foods: ['manzo', 'hamburger'] },
  { id: 'riso', label: 'Riso', cat: 'dispensa', foods: ['basmati', 'integrale', 'riso'] }
];
const DIET0 = JSON.parse(JSON.stringify(D.diet));
let customFoodIds = [];
function cleanPantry(p) {
  const n = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };
  const q = n(p.qty);
  return {
    id: String(p.id), name: String(p.name || 'Prodotto').slice(0, 80), brand: String(p.brand || '').slice(0, 60),
    qty: q == null ? 0 : Math.max(0, q), unit: UNITS.includes(p.unit) ? p.unit : 'g',
    cat: D.cats.some(c => c[0] === p.cat) || p.cat === 'altro' ? p.cat : 'dispensa',
    exp: /^\d{4}-\d{2}-\d{2}$/.test(p.exp || '') ? p.exp : '', loc: String(p.loc || '').slice(0, 60), note: String(p.note || '').slice(0, 200),
    barcode: String(p.barcode || '').replace(/\D/g, '').slice(0, 14), fid: String(p.fid || ''),
    gper: n(p.gper) > 0 ? n(p.gper) : null
  };
}
function applyCustom(s) {
  customFoodIds.forEach(id => { delete D.food[id]; });
  customFoodIds = [];
  Object.keys(s.foodCustom).forEach(id => {
    const f = s.foodCustom[id];
    if (f && typeof f.name === 'string' && !D.food[id]) { D.food[id] = { name: f.name.slice(0, 60), cat: f.cat || 'dispensa' }; customFoodIds.push(id); }
  });
  if (!D.cats.some(c => c[0] === 'altro')) D.cats.push(['altro', 'Altro']);
  const dc = s.dietCustom;
  const ok = dc && ['train', 'rest'].every(t => dc[t] && Array.isArray(dc[t].meals) && dc[t].meals.every(m => m && Array.isArray(m.items) && m.items.every(it => it && (it.food ? D.food[it.food] : Array.isArray(it.choices) && it.choices.every(c => D.food[c])))));
  D.diet = ok ? dc : DIET0;
  if (!ok) s.dietCustom = null;
}

const WEEK_DEFAULT = ['rest', 'train', 'rest', 'train', 'rest', 'train', 'rest'];

function migrate(s) {
  s = (s && typeof s === 'object') ? s : {};
  s.settings = Object.assign({ rest: 90, theme: 'apple', sound: true }, s.settings);
  if (!THEME_IDS.includes(s.settings.theme)) s.settings.theme = 'apple';
  s.settings.look = Object.assign({ week: 'dots', dens: 'comoda', shape: 'tonde' }, s.settings.look);
  if (!['dots', 'barre', 'mese', 'anelli', 'minimal'].includes(s.settings.look.week)) s.settings.look.week = 'dots';
  if (!['comoda', 'compatta'].includes(s.settings.look.dens)) s.settings.look.dens = 'comoda';
  if (!['tonde', 'quadrate', 'piatte'].includes(s.settings.look.shape)) s.settings.look.shape = 'tonde';
  s.settings.goals = Object.assign({ sessions: 0, protein: 0 }, s.settings.goals);
  s.settings.goals.sessions = Math.max(0, Math.min(7, +s.settings.goals.sessions || 0));
  s.settings.goals.protein = Math.max(0, Math.min(400, +s.settings.goals.protein || 0));
  s.settings.weighDay = Number.isInteger(s.settings.weighDay) && s.settings.weighDay >= -1 && s.settings.weighDay <= 6 ? s.settings.weighDay : 5;
  s.settings.rem = Object.assign({ trainOn: true, train: '18:30', weighOn: true, weigh: '08:00', creaOn: false, crea: '09:00', mealsOn: false }, s.settings.rem);
  if (s.settings.autoPantry === undefined) s.settings.autoPantry = true;
  s.weekNotes = s.weekNotes && typeof s.weekNotes === 'object' ? s.weekNotes : {};
  s.foodCustom = s.foodCustom && typeof s.foodCustom === 'object' ? s.foodCustom : {};
  s.bcCache = s.bcCache && typeof s.bcCache === 'object' ? s.bcCache : {};
  s.pantry = Array.isArray(s.pantry) ? s.pantry.filter(p => p && typeof p === 'object' && p.id).map(cleanPantry) : [];
  s.cart = Array.isArray(s.cart) ? s.cart.filter(p => p && typeof p === 'object' && p.id).map(cleanPantry) : [];
  s.shopx = Object.assign({ from: '', to: '', checked: {}, skip: {}, qty: {}, manual: [], extra: [], only: false }, s.shopx);
  ['checked', 'skip', 'qty'].forEach(k => { if (!s.shopx[k] || typeof s.shopx[k] !== 'object') s.shopx[k] = {}; });
  s.shopx.manual = (Array.isArray(s.shopx.manual) ? s.shopx.manual : []).filter(m => m && m.id && m.name);
  s.shopx.extra = (Array.isArray(s.shopx.extra) ? s.shopx.extra : []).filter(e => e && e.id && typeof e.fid === 'string' && +e.g > 0).map(e => ({ id: String(e.id), fid: e.fid, g: +e.g }));
  s.shopx.only = !!s.shopx.only;
  s.settings.hide = Object.assign({ scheda: false, dieta: false, spesa: false, alim: false }, s.settings.hide && typeof s.settings.hide === 'object' ? s.settings.hide : {});
  Object.keys(s.settings.hide).forEach(k => { s.settings.hide[k] = !!s.settings.hide[k]; });
  applyCustom(s);
  s.shop = Object.assign({ bought: {}, have: {} }, s.shop);
  s.shop.bought ||= {}; s.shop.have ||= {};
  s.choices ||= {}; s.toppings ||= {}; s.days ||= {};
  s.week = Array.isArray(s.week) && s.week.length === 7 ? s.week : WEEK_DEFAULT.slice();
  s.weights = Array.isArray(s.weights) ? s.weights : [{ d: D.diet.start, kg: D.diet.startWeight }];
  if (s.settings.welcomed === undefined) s.settings.welcomed = true;
  s.workouts = Array.isArray(s.workouts) && s.workouts.length ? s.workouts : clone(D.workouts);
  s.measures = (Array.isArray(s.measures) ? s.measures : []).filter(m => m && /^\d{4}-\d{2}-\d{2}$/.test(m.d)).sort((a, b) => (a.d < b.d ? -1 : 1));

  // giorni registrati: la v1.1 teneva i pasti in due posti, qui li uniamo
  Object.values(s.days).forEach(d => {
    d.sets ||= {}; d.meals ||= {}; d.names ||= {}; d.count ||= {}; d.grp ||= {}; d.variant ||= {};
    d.flags ||= {}; d.slip ||= {}; d.exnote ||= {};
    const q = d.quick || {};
    ['colazione', 'pranzo', 'spuntino', 'cena'].forEach(m => { if (q[m]) d.meals[m] = true; });
    d.quick = { creatina: !!q.creatina };
    delete d.introDone;
  });

  // scheda: gruppo muscolare e varianti
  s.workouts.forEach(w => (w.exercises || []).forEach(ex => {
    if (!ex.group) ex.group = D.exGroup[ex.id] || 'altro';
    if (ex.id === 'addom' && ex.bw === undefined) ex.bw = 'bw';   // Addominali parte a peso corporeo; si cambia in Scheda
    const defs = D.variantDefs[ex.id];
    if (defs && !hasVars(ex)) {
      const split = defs[0].kg != null && ex.kg === defs[0].kg;
      const vs = defs.map(df => ({ id: df.id, name: df.name, sets: ex.sets, reps: ex.reps, kg: split ? df.kg : ex.kg }));
      if (ex.note === 'Carico indicato in scheda: 14/12') delete ex.note;
      toVariants(s, ex, vs);
      // la prima variante eredita le serie già registrate: il suo carico di scheda parte dal massimo usato
      const used = Object.values(s.days).flatMap(d => (d.sets?.[skey(ex, vs[0])] || []).filter(x => x && x.done && x.kg)).map(x => x.kg);
      if (used.length) vs[0].kg = Math.max(...used);
    }
  }));
  s.v = 4;
  return s;
}

const defaults = () => migrate(clone(D.seed));

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { /* dati non leggibili: si riparte dai dati di base */ }
  const fresh = defaults(); fresh.settings.welcomed = false; return fresh;
}

let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Salvataggio non riuscito'); }
}

const ui = {
  wel: null, tour: false, editK: null, exOpen: {},
  tab: 'oggi', view: 'home', dietView: 'train', stView: 'progressi', focus: null, calM: null, calSel: null, fLast: '',
  pg: { period: '30', key: null, metric: 'kg', mg: 'sets', ad: 'train' }
};

/* ---------- giorno corrente ---------- */
function dayRec(k) {
  const d = S.days[k] || (S.days[k] = {});
  d.sets ||= {}; d.meals ||= {}; d.names ||= {}; d.count ||= {}; d.grp ||= {}; d.variant ||= {}; d.quick ||= {};
  d.flags ||= {}; d.slip ||= {}; d.exnote ||= {};
  return d;
}
const getSets = (k, key) => S.days[k]?.sets?.[key] || [];
const doneSets = (rec, key) => ((rec && rec.sets && rec.sets[key]) || []).filter(s => s && s.done);
const hasDone = rec => Object.values(rec?.sets || {}).some(arr => arr.some(s => s && s.done));

function dayType(k) {
  const t = S.days[k]?.type;
  if (t === 'train' || t === 'rest') return t;
  return S.week[wdIndex(fromKey(k))] === 'train' ? 'train' : 'rest';
}

function suggestedWid(k) {
  const past = Object.keys(S.days).filter(d => d < k && S.days[d].wid && !S.days[d].fw && hasDone(S.days[d])).sort();
  if (!past.length) return S.workouts[0].id;
  const i = S.workouts.findIndex(w => w.id === S.days[past[past.length - 1]].wid);
  return S.workouts[(i + 1) % S.workouts.length].id;
}

const isFree = w => !!(w && typeof w.id === 'string' && w.id.startsWith('free-'));
function workoutFor(k) {
  const d = S.days[k];
  let w = d && d.fw && d.wid === d.fw.id ? d.fw : null;
  if (!w) w = S.workouts.find(x => x.id === (d && d.wid)) || S.workouts.find(x => x.id === suggestedWid(k)) || S.workouts[0];
  if (d && d.order && d.order.length) {
    const rank = id => { const i = d.order.indexOf(id); return i < 0 ? 1e6 : i; };
    w = Object.assign({}, w, { exercises: w.exercises.map((e, i) => [e, i]).sort((a, b) => rank(a[0].id) - rank(b[0].id) || a[1] - b[1]).map(x => x[0]) });
  }
  return w;
}
const wOf = rec => (rec && rec.fw) || S.workouts.find(x => x.id === (rec && rec.wid));
const findEx = id => workoutFor(todayKey()).exercises.find(e => e.id === id);

/* variante scelta per oggi: quella segnata, altrimenti l'ultima usata, altrimenti la prima */
function selVariant(k, ex) {
  if (!hasVars(ex)) return null;
  const hit = ex.variants.find(v => v.id === S.days[k]?.variant?.[ex.id]);
  if (hit) return hit;
  const days = Object.keys(S.days).filter(d => d <= k).sort().reverse();
  for (const d of days) {
    const v = ex.variants.find(x => doneSets(S.days[d], skey(ex, x)).length);
    if (v) return v;
  }
  return ex.variants[0];
}

const rowCount = (k, key, p) => S.days[k]?.count?.[key] ?? (p.sets || 3);

function ensureSet(k, ex, v, key, p, i) {
  const d = dayRec(k);
  d.wid = workoutFor(k).id;
  d.type = 'train';
  d.names[key] = p.name;
  d.grp[key] = ex.group || 'altro';
  if (v) d.variant[ex.id] = v.id;
  const arr = d.sets[key] || (d.sets[key] = []);
  if (!arr[i]) arr[i] = { kg: null, reps: null, done: false };
  return arr[i];
}

/* peso corporeo all'ultimo aggiornamento fino a quel giorno */
function bodyKg(k) {
  const ws = S.weights.slice().sort((a, b) => (a.d < b.d ? -1 : 1));
  const before = ws.filter(w => w.d <= k);
  if (!ws.length) return 0;
  return (before.length ? before[before.length - 1] : ws[0]).kg;
}
function lastAdd(key) {
  const h = history(key).pop();
  if (!h) return null;
  const a = h.sets.map(x => x.add).filter(x => x != null);
  return a.length ? Math.max(...a) : null;
}
/* legge il carico di una riga e lo salva: kg è sempre il carico totale, così record e volumi restano coerenti */
function applyLoad(r, raw, ex, k) {
  const m = bwMode(ex);
  if (m === 'off') { r.kg = num(raw); delete r.add; delete r.bw; return; }
  const bw = bodyKg(k);
  r.bw = bw;
  r.add = m === 'add' ? Math.max(0, num(raw) || 0) : 0;
  r.kg = Math.round((bw + r.add) * 100) / 100;
}
function lastExNote(key, k) {
  const days = Object.keys(S.days).filter(d => d < k && S.days[d].exnote && S.days[d].exnote[key]).sort();
  const d = days[days.length - 1];
  return d ? { d, t: S.days[d].exnote[key] } : null;
}

function workoutProgress(k, w) {
  let total = 0, done = 0;
  w.exercises.forEach(ex => {
    const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v);
    total += rowCount(k, key, p);
    done += getSets(k, key).filter(s => s && s.done).length;
  });
  return { total, done };
}

function metaText(pr, nx) {
  if (nx) return `Prossima serie: ${nx.name}, serie ${nx.i + 1}. Recupero ${recText(restFor(nx.ex))}.`;
  return pr.total ? 'Allenamento completato. Ottimo lavoro.' : `Recupero ${recText(S.settings.rest)}.`;
}

function history(key) {
  return Object.keys(S.days).sort()
    .map(d => ({ d, sets: doneSets(S.days[d], key) }))
    .filter(h => h.sets.length);
}
const lastTime = (key, k) => history(key).filter(h => h.d < k).pop();
function lastKg(key) {
  const h = history(key).pop();
  if (!h) return null;
  const m = Math.max(...h.sets.map(s => s.kg || 0));
  return m > 0 ? m : null;
}

function bestKg(key, k, skip) {
  // prev: massimo degli allenamenti precedenti; cur: massimo delle altre serie di oggi
  let prev = 0, cur = 0;
  for (const [d, rec] of Object.entries(S.days)) {
    (rec.sets?.[key] || []).forEach((s, j) => {
      if (!s || !s.done || !s.kg) return;
      if (d === k) { if (j !== skip && s.kg > cur) cur = s.kg; }
      else if (d < k && s.kg > prev) prev = s.kg;
    });
  }
  return { prev, cur };
}

function setsText(sets) {
  if (sets.length && sets.every(s => s.bw != null)) {
    const adds = new Set(sets.map(s => s.add || 0));
    const lab = a => (a > 0 ? `corpo + ${fmtN(a)} kg` : 'corpo libero');
    if (adds.size === 1) return `${lab(sets[0].add || 0)}, ${sets.map(s => s.reps ?? '?').join(' ')} rip`;
    return sets.map(s => `${(s.add || 0) > 0 ? '+' + fmtN(s.add) : 'corpo'}×${s.reps ?? '?'}`).join(', ');
  }
  const kgs = new Set(sets.map(s => s.kg));
  if (kgs.size === 1) {
    const kg = sets[0].kg;
    return `${kg != null ? fmtN(kg) + ' kg' : 'corpo libero'}, ${sets.map(s => s.reps ?? '?').join(' ')} rip`;
  }
  return sets.map(s => `${s.kg != null ? fmtN(s.kg) : '-'}×${s.reps ?? '?'}`).join(', ');
}

function targetText(p) {
  if (!(p.sets && p.reps)) return 'Da definire';
  if (p.bw === 'bw') return `${p.sets} serie da ${p.reps}, peso corporeo`;
  if (p.bw === 'add') return `${p.sets} serie da ${p.reps}, peso corporeo${p.kg ? ' + ' + fmtN(p.kg) + ' kg' : ''}`;
  return `${p.sets} serie da ${p.reps}, ${kgText(p.kg)}`;
}

/* ---------- dieta ---------- */
const itemFood = it => (it.choices
  ? (it.choices.includes(S.choices[it.id]) ? S.choices[it.id] : it.choices[0])
  : it.food);
const itemTopping = it => {
  if (!it.toppings) return null;
  return it.toppings.includes(S.toppings[it.id]) ? S.toppings[it.id] : it.toppings[0];
};

const FOOD_ICON = { albume: '🥚', banane: '🍌', verdure: '🥬', piselli: '🫛', avena: '🌾', basmati: '🍚', integrale: '🍚', riso: '🍚', olio: '🫒', passata: '🍅', tonno: '🐟', panino: '🥖', pollo: '🍗', tacchino: '🦃', fesa: '🦃', cosce: '🍗', manzo: '🥩', hamburger: '🍔', lonza: '🥩', coniglio: '🐇', calamari: '🦑', polpo: '🐙' };
const foodIcon = id => FOOD_ICON[id] || (D.food[id] && D.food[id].cat === 'pesce' ? '🐟' : D.food[id] && D.food[id].cat === 'carne' ? '🥩' : '🍽️');
function itemHtml(it) {
  const fid = itemFood(it);
  const main = it.choices
    ? `<select data-chg="choice" data-item="${it.id}" aria-label="Scelta dell'alimento">${it.choices.map(c =>
        `<option value="${c}"${c === fid ? ' selected' : ''}>${esc(D.food[c].name)}</option>`).join('')}</select>`
    : `<span>${esc(D.food[fid].name)}</span>`;
  let top = '';
  if (it.toppings) {
    const t = itemTopping(it);
    top = `<select class="sub2" data-chg="topping" data-item="${it.id}" aria-label="Condimento">${it.toppings.map(c =>
      `<option value="${c}"${c === t ? ' selected' : ''}>${esc(D.toppings[c].label)}</option>`).join('')}</select>`;
  }
  return `<li><span class="fi" aria-hidden="true">${foodIcon(fid)}</span><div class="food">${main}${top}</div><b class="g">${it.g} g</b></li>`;
}

function macrosHtml(t) {
  const d = D.diet[t];
  const cell = (label, val, unit, pct) =>
    `<div><dt>${label}${pct != null ? ', ' + fmtN(pct) + '%' : ''}</dt><dd>${val}<small> ${unit}</small></dd></div>`;
  return `<dl class="macros">${cell('Calorie', d.kcal, 'kcal')}${cell('Proteine', d.p, 'g', d.pct.p)}${cell('Carboidrati', d.c, 'g', d.pct.c)}${cell('Grassi', d.f, 'g', d.pct.f)}</dl>`;
}

function mealCard(m, date) {
  const rec = date ? S.days[date] : null;
  const done = !!(rec && rec.meals && rec.meals[m.id]);
  const fl = (rec && rec.flags && rec.flags[m.id]) || '';
  const check = date
    ? `<button class="check${done ? ' done' : ''}" data-act="meal" data-id="${m.id}" aria-pressed="${done}" aria-label="${esc(m.name)}: segna come fatto"></button>`
    : '';
  const flags = date
    ? `<div class="mflags" role="group" aria-label="${esc(m.name)}: com'è andata">
        <button class="mflag${fl === 'skip' ? ' on skip' : ''}" data-act="mflag" data-id="${m.id}" data-v="skip" aria-pressed="${fl === 'skip'}">Saltato</button>
        <button class="mflag${fl === 'slip' ? ' on slip' : ''}" data-act="mflag" data-id="${m.id}" data-v="slip" aria-pressed="${fl === 'slip'}">Sgarro</button>
      </div>${fl === 'slip' ? `<input class="slipin" data-inp="slipnote" data-id="${m.id}" value="${esc((rec.slip && rec.slip[m.id]) || '')}" placeholder="Cosa hai mangiato in più? (facoltativo)" aria-label="Nota sullo sgarro, ${esc(m.name)}">` : ''}`
    : '';
  return `<section class="meal-card${done ? ' done' : ''}${fl ? ' ' + fl : ''}">
    <div class="meal-head"><h3>${esc(m.name)}</h3><small>${m.time}</small>${check}</div>
    <ul class="items">${m.items.map(itemHtml).join('')}</ul>
    ${m.note ? `<p class="mnote">${esc(m.note)}</p>` : ''}
    ${flags}
  </section>`;
}

function checkInfo() {
  const s = fromKey(D.diet.start);
  const c = new Date(s.getFullYear(), s.getMonth(), s.getDate() + D.diet.weeks * 7);
  const days = Math.round((c - fromKey(todayKey())) / 86400000);
  const when = c.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  if (days > 1) return `Controllo il ${when}, tra ${days} giorni.`;
  if (days === 1) return `Controllo domani, ${when}.`;
  if (days === 0) return 'Controllo oggi.';
  return `Il controllo era previsto il ${when}.`;
}

function nextTrain() {
  const t = new Date();
  for (let i = 1; i <= 7; i++) {
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i);
    if (S.week[wdIndex(d)] === 'train') return i === 1 ? 'domani' : DAYS_FULL[wdIndex(d)];
  }
  return null;
}

/* ---------- schermata: Oggi ---------- */
const ICON = {
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 7c0-1.5 1.5-1.5 1.5-3M14 7c0-1.5 1.5-1.5 1.5-3"/>',
  go: '<path d="M9 6l6 6-6 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>'
};
const svg = (p, cls) => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;

function segDay(type) {
  const b = (v, label) => `<button class="${type === v ? 'on' : ''}" data-act="type" data-v="${v}" aria-pressed="${type === v}">${label}</button>`;
  return `<div class="seg" role="group" aria-label="Tipo di giorno">${b('train', 'Allenamento')}${b('rest', 'Riposo')}</div>`;
}

function streakDays() {
  let k = todayKey();
  if (!hasActivity(S.days[k])) k = addDays(k, -1);
  let n = 0;
  while (hasActivity(S.days[k]) && n < 3650) { n++; k = addDays(k, -1); }
  return n;
}
const EMPTY_ART = '<svg class="eart" viewBox="0 0 120 96" aria-hidden="true"><rect x="30" y="8" width="60" height="80" rx="10" class="e1"/><rect x="46" y="3" width="28" height="12" rx="6" class="e2"/><path d="M42 36h36M42 48h24M42 60h30" class="e3"/><g class="e4"><path d="M8 78v-14M14 74v-6M112 78v-14M106 74v-6M14 71h-6M106 71h6"/></g></svg>';
function renderHome() {
  const k = todayKey(), d = dayRec(k), type = dayType(k), train = type === 'train';
  const w = workoutFor(k), pr = workoutProgress(k, w);
  const meals = D.diet[type].meals;
  const mdone = meals.filter(m => d.meals[m.id]).length;
  const nextMeal = meals.find(m => !d.meals[m.id] && d.flags[m.id] !== 'skip');
  const nx = nextTrain();
  const wp = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
  const mp = Math.round(mdone / meals.length * 100);

  const work = `<button class="big-btn" data-act="open" data-v="workout"${train ? '' : ' aria-disabled="true" data-rest="1"'} aria-label="Allenamento">
      <div class="big-top"><span class="big-ico">${svg(ICON.dumbbell)}</span>${svg(ICON.go, 'big-go')}</div>
      <div><h2>Allenamento</h2>
        <p>${train ? (pr.total ? `${esc(w.name)}, ${pr.done} di ${pr.total} serie` : isFree(w) ? 'Allenamento libero: aggiungi gli esercizi' : `${esc(w.name)}: la scheda è vuota`) : `Oggi è riposo${nx ? `. Prossimo allenamento: ${nx}` : ''}`}</p>
        <div class="meter"><i style="--w:${train ? wp : 0}%"></i></div></div>
    </button>`;
  const diet = `<button class="big-btn" data-act="open" data-v="meals" aria-label="Dieta">
      <div class="big-top"><span class="big-ico">${svg(ICON.bowl)}</span>${svg(ICON.go, 'big-go')}</div>
      <div><h2>Dieta</h2>
        <p>${mdone} di ${meals.length} pasti${nextMeal ? `. Prossimo: ${esc(shortMeal(nextMeal))}, ${nextMeal.time}` : '. Tutto fatto per oggi'}</p>
        <div class="meter"><i style="--w:${mp}%"></i></div></div>
    </button>`;
  const emptyCard = (!w.exercises.length && !isFree(w) && !trainedDays().length && !S.demo)
    ? `<section class="emptycard">${EMPTY_ART}<h2>Crea la tua scheda</h2><p>Aggiungi gli esercizi che fai: poi qui compaiono la settimana, i progressi e la modalità serie.</p><button class="btn solid wide" data-act="tab" data-tab="scheda">Crea la scheda</button></section>` : '';
  const quick = `<section class="quick"><h3>Segna al volo<span class="qlinks">${weighDue() && !ui.weighHide ? '<button class="qlink due" data-act="weigh">Pesata</button>' : ''}<button class="qlink" data-act="sw">Cronometro</button></span></h3><div class="quick-row">
      <button class="mini-toggle${d.quick.creatina ? ' on' : ''}" data-act="creatina" aria-pressed="${!!d.quick.creatina}">Creatina</button>
      ${meals.map(m => `<button class="mini-toggle${d.meals[m.id] ? ' on' : ''}${d.flags[m.id] ? ' ' + d.flags[m.id] : ''}" data-act="meal" data-id="${m.id}" aria-pressed="${!!d.meals[m.id]}">${esc(shortMeal(m))}</button>`).join('')}
    </div></section>`;
  return `<div class="home">
    ${demoBanner()}
    <h1 class="date">${esc(fmtLong(new Date()))}</h1>
    ${segDay(type)}
    ${emptyCard}
    ${emptyCard ? '' : weekStrip()}
    <div class="home-grid">${work}${diet}</div>
    ${quick}
  </div>`;
}

const subhead = () => `<div class="subhead"><button class="back" data-act="home" aria-label="Torna a Oggi">${svg(ICON.back)}</button><h1 class="date">${esc(fmtLong(new Date()))}</h1></div>`;

function exHtml(k, ex) {
  const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v);
  const n = rowCount(k, key, p);
  const last = lastTime(key, k);
  const best = bestKg(key, k, -1).prev;
  const mode = bwMode(ex);
  const chips = hasVars(ex) && ex.variants.length > 1
    ? `<div class="var-row" role="group" aria-label="Scegli l'esercizio">${ex.variants.map(x => {
        const kg = lastKg(skey(ex, x)) ?? x.kg;
        return `<button class="var-chip${x.id === v.id ? ' on' : ''}" data-act="variant" data-ex="${esc(ex.id)}" data-v="${esc(x.id)}" aria-pressed="${x.id === v.id}"><span>${esc(x.name)}</span><small>${kg != null ? fmtN(kg) + ' kg' : 'da definire'}</small></button>`;
      }).join('')}</div>`
    : '';
  const rows = Array.from({ length: n }, (_, i) => {
    const r = getSets(k, key)[i];
    const reps = r?.reps ?? p.reps;
    const done = !!r?.done;
    let load;
    if (mode === 'bw') {
      load = `<div class="field fixed" role="text" aria-label="Peso corporeo ${fmtN(r?.bw ?? bodyKg(k))} chili, serie ${i + 1}"><b>${fmtN(r?.bw ?? bodyKg(k))}</b><span>corpo</span></div>`;
    } else if (mode === 'add') {
      const a = r?.add ?? lastAdd(key) ?? p.kg ?? 0;
      load = `<label class="field"><input class="kg" data-inp="set" inputmode="decimal" value="${a ? fmtN(a) : ''}" placeholder="0" aria-label="Zavorra in chili, serie ${i + 1}"><span>+ kg</span></label>`;
    } else {
      const kg = r?.kg ?? (v ? (lastKg(key) ?? p.kg) : p.kg);   // varianti: parte dall'ultimo peso usato con quell'esercizio
      load = `<label class="field"><input class="kg" data-inp="set" inputmode="decimal" value="${kg == null ? '' : fmtN(kg)}" aria-label="Chili, serie ${i + 1}"><span>kg</span></label>`;
    }
    return `<div class="set-row" data-i="${i}">
      <div class="n">${i + 1}</div>
      ${load}
      <label class="field"><input class="reps" data-inp="set" inputmode="numeric" value="${reps ?? ''}" aria-label="Ripetizioni, serie ${i + 1}"><span>rip</span></label>
      <button class="plate${done ? ' done' : ''}" data-act="plate" aria-pressed="${done}" aria-label="Serie ${i + 1} completata"></button>
    </div>`;
  }).join('');
  const info = [
    ex.rest ? `Recupero ${recText(ex.rest)}` : '',
    mode === 'bw' ? `Peso corporeo ${fmtN(bodyKg(k))} kg` : mode === 'add' ? `Peso corporeo ${fmtN(bodyKg(k))} kg più zavorra` : '',
    p.note ? esc(p.note) : '',
    last ? `Ultima volta, ${fmtShort(last.d)}: ${esc(setsText(last.sets))}` : '',
    best > 0 && mode === 'off' ? `Massimo: ${fmtN(best)} kg` : ''
  ].filter(Boolean).join(' · ');
  const ln = lastExNote(key, k);
  const myNote = (S.days[k] && S.days[k].exnote && S.days[k].exnote[key]) || '';
  return `<article class="exercise" data-ex="${esc(ex.id)}">
    ${chips}
    <div class="exercise-head"><h3>${esc(p.name)}</h3><small>${esc(targetText(p))}</small></div>
    ${info ? `<p class="last">${info}</p>` : ''}
    ${ln ? `<p class="last">Nota del ${esc(fmtShort(ln.d))}: ${esc(ln.t)}</p>` : ''}
    <div class="sets">${rows}</div>
    <input class="exnote" data-inp="exnote" value="${esc(myNote)}" placeholder="Nota su questo esercizio (facoltativa)" aria-label="Nota su ${esc(p.name)}">
    <div class="ex-actions"><button class="lnk" data-act="addset">Aggiungi serie</button><button class="lnk" data-act="rmset">Togli l'ultima</button></div>
  </article>`;
}

function renderWorkoutView() {
  const k = todayKey();
  const w = workoutFor(k), pr = workoutProgress(k, w), nx = nextSet(k, w);
  const dd = S.days[k], free = isFree(w);
  const chips = S.workouts.map(x =>
    `<button class="chip${x.id === w.id ? ' on' : ''}" data-act="wid" data-id="${esc(x.id)}" aria-pressed="${x.id === w.id}">${esc(x.name)}</button>`).join('')
    + (dd && dd.fw ? `<button class="chip${free ? ' on' : ''}" data-act="freestart" aria-pressed="${free}">Libero</button>` : `<button class="chip dashed" data-act="freestart">+ Libero</button>`);
  return `${demoBanner()}${subhead()}
    <section class="hero">
      <div class="hero-top">
        <div><span class="badge">${esc(DAYS_FULL[wdIndex(new Date())])}</span><h2>${esc(w.name)}</h2></div>
        <div class="score" data-score><strong>${pr.done}</strong><span>/${pr.total} serie</span></div>
      </div>
      <div class="chip-row" role="group" aria-label="Giorno di scheda">${chips}</div>
      <p class="meta" data-meta>${esc(metaText(pr, nx))}</p>
      ${pr.total ? `<div class="btns"><button class="btn solid wide" data-act="focus">${pr.done ? 'Continua in modalità serie' : 'Modalità serie'}</button></div>` : ''}
      ${w.exercises.length > 1 ? '<div class="btns"><button class="btn wide" data-act="ordopen">Cambia ordine degli esercizi</button></div>' : ''}
    </section>
    ${free ? `<section class="card freecard"><h2>Allenamento libero</h2><p class="sub tight">${w.exercises.length ? 'Aggiungi altri esercizi quando vuoi. Se ti piace come è venuto, puoi salvarlo come scheda.' : 'Scegli gli esercizi che fai oggi. Quelli che già conosci ritrovano i carichi dell\'ultima volta.'}</p>
      <div class="btns"><button class="btn solid" data-act="freeopen">Aggiungi esercizio</button>${w.exercises.length ? '<button class="btn" data-act="freesave">Salva come scheda</button>' : ''}</div></section>` : ''}
    ${w.exercises.length || free ? '' : '<section class="card"><h2>La scheda è vuota</h2><p class="sub tight">Aggiungi i tuoi esercizi dalla scheda.</p><div class="btns"><button class="btn solid" data-act="tab" data-tab="scheda">Vai alla Scheda</button></div></section>'}
    ${w.exercises.map(ex => exHtml(k, ex)).join('')}
    <label class="notes"><span>Note dell'allenamento</span><textarea data-inp="note" rows="2">${esc(S.days[k]?.note || '')}</textarea></label>
    ${pr.done ? '<div class="btns"><button class="btn wide" data-act="finish">Termina l\'allenamento</button></div>' : ''}`;
}

function renderMealsView() {
  const k = todayKey(), d = dayRec(k), type = dayType(k);
  const meals = D.diet[type].meals;
  const done = meals.filter(m => d.meals[m.id]).length;
  return `${subhead()}
    <section class="hero">
      <div class="hero-top">
        <div><span class="badge">${type === 'train' ? 'Giorno di allenamento' : 'Giorno di riposo'}</span><h2>Dieta</h2></div>
        <div class="score"><strong>${done}</strong><span>/${meals.length} pasti</span></div>
      </div>
      <p class="meta">${esc(nutritionText(d, type))} (stima). Tocca la spunta quando hai mangiato.</p>
    </section>
    ${meals.map(m => mealCard(m, k)).join('')}
    ${macrosHtml(type)}`;
}

function renderOggi() {
  if (ui.view === 'workout' && dayType(todayKey()) !== 'train') { ui.view = 'home'; ui.focus = null; }
  if (ui.focus && ui.view === 'workout') {
    const k = todayKey(), w = workoutFor(k), pr = workoutProgress(k, w), nx = nextSet(k, w);
    if (ui.focus === 'summary' || !nx) { ui.focus = 'summary'; return renderSummary(k, w, pr); }
    return ui.focus === 'rest' && timer ? renderRest(k, w, pr, nx) : (ui.focus = 'set', renderSetFocus(k, w, pr, nx));
  }
  return ui.view === 'workout' ? renderWorkoutView() : ui.view === 'meals' ? renderMealsView() : renderHome();
}

/* ---------- schermata: Scheda (modifica) ---------- */
function exSummary(ex) {
  const v = hasVars(ex) ? ex.variants[0] : ex, m = bwMode(ex);
  const load = m === 'bw' ? 'peso corporeo' : m === 'add' ? `corpo + ${fmtN(v.kg || 0)} kg` : (v.kg != null ? `${fmtN(v.kg)} kg` : 'corpo libero');
  return `${v.sets ?? '—'}×${v.reps ?? '—'} · ${load}${hasVars(ex) ? ` · ${ex.variants.length} varianti` : ''}`;
}
function renderSchedaBase() {
  const groupOpts = cur => D.groups.map(g => `<option value="${g[0]}"${g[0] === cur ? ' selected' : ''}>${g[1]}</option>`).join('');
  const nums = (kind, o, mode) => `<div class="nums">
      <label><span>Serie</span><input data-chg="${kind}" data-f="sets" inputmode="numeric" value="${o.sets ?? ''}"></label>
      <label><span>Rip</span><input data-chg="${kind}" data-f="reps" inputmode="numeric" value="${o.reps ?? ''}"></label>
      ${mode === 'bw' ? '' : `<label><span>${mode === 'add' ? 'Zavorra' : 'Kg'}</span><input data-chg="${kind}" data-f="kg" inputmode="decimal" value="${o.kg == null ? '' : fmtN(o.kg)}"></label>`}
    </div>`;
  const restOpts = cur => {
    const vals = [30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300];
    if (cur && !vals.includes(cur)) vals.push(cur), vals.sort((a, b) => a - b);
    return `<option value="">Come nelle preferenze (${recText(S.settings.rest)})</option>` + vals.map(v => `<option value="${v}"${v === cur ? ' selected' : ''}>${recText(v)}</option>`).join('');
  };
  const loadOpts = cur => [['off', 'Pesi'], ['bw', 'Peso corporeo'], ['add', 'Peso corporeo + zavorra']].map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('');
  return `<header class="top"><h1>Scheda</h1><p class="sub">Cambia esercizi, serie, ripetizioni e carichi. Gli esercizi con più varianti hanno pesi separati per ciascuna. Gli allenamenti già registrati restano com'erano.</p></header>`
    + S.workouts.map((w, wi) => `<section class="card"><h2>${esc(w.name)}</h2>
      ${w.exercises.map((ex, ei) => `<details class="erow" data-w="${wi}" data-e="${ei}" data-id="${esc(ex.id)}"${ui.exOpen[ex.id] ? ' open' : ''}>
        <summary><span class="esum"><b>${esc(ex.name)}</b><small>${esc(exSummary(ex))}</small></span>
          <span class="emv"><button class="mv" data-act="exmove" data-d="-1" aria-label="Sposta su ${esc(ex.name)}"${ei === 0 ? ' disabled' : ''}>${svg('<path d="M6 14l6-6 6 6"/>')}</button><button class="mv" data-act="exmove" data-d="1" aria-label="Sposta giù ${esc(ex.name)}"${ei === w.exercises.length - 1 ? ' disabled' : ''}>${svg('<path d="M6 10l6 6 6-6"/>')}</button></span></summary>
        <input data-chg="ex" data-f="name" value="${esc(ex.name)}" aria-label="Nome dell'esercizio">
        <label class="sel"><span>Gruppo muscolare</span><select data-chg="ex" data-f="group">${groupOpts(ex.group)}</select></label>
        ${hasVars(ex)
          ? ex.variants.map((v, vi) => `<div class="vrow" data-vi="${vi}">
              <input data-chg="var" data-f="name" value="${esc(v.name)}" aria-label="Nome della variante">
              ${nums('var', v, bwMode(ex))}
              ${ex.variants.length > 1 ? `<button class="lnk danger" data-act="delvar">Elimina questa variante</button>` : ''}
            </div>`).join('')
          : nums('ex', ex, bwMode(ex))}
        <label class="sel"><span>Recupero tra le serie</span><select data-chg="ex" data-f="rest" aria-label="Recupero tra le serie">${restOpts(ex.rest)}</select></label>
        ${ei < w.exercises.length - 1 ? `<label class="sel"><span>Superset con il successivo</span><select data-chg="ex" data-f="ss" aria-label="Superset con il successivo"><option value="0"${ex.ss ? '' : ' selected'}>No</option><option value="1"${ex.ss ? ' selected' : ''}>Sì, alterna le serie</option></select></label>` : ''}
        <label class="sel"><span>Carico</span><select data-chg="ex" data-f="bw" aria-label="Tipo di carico">${loadOpts(bwMode(ex))}</select></label>
        <input data-chg="ex" data-f="note" value="${esc(ex.note || '')}" placeholder="Nota (facoltativa)" aria-label="Nota">
        <button class="lnk" data-act="addvar">Aggiungi una variante</button>
        <button class="lnk danger" data-act="delex" aria-label="Elimina ${esc(ex.name)}">Elimina esercizio</button>
      </details>`).join('')}
      <div class="btns"><button class="btn" data-act="addex" data-w="${wi}">Aggiungi esercizio</button><button class="btn" data-act="wshare" data-w="${wi}">Condividi</button></div>
    </section>`).join('');
}

/* ---------- schermata: Dieta ---------- */
function renderDieta() {
  if (ui.dietEdit) return renderDietEdit();
  const t = ui.dietView;
  const segBtn = (v, label) => `<button class="${t === v ? 'on' : ''}" data-act="dview" data-v="${v}" aria-pressed="${t === v}">${label}</button>`;
  return `<header class="top"><h1>Dieta</h1><p class="sub">${checkInfo()}</p></header>
    <div class="seg" role="group" aria-label="Tipo di giorno">${segBtn('train', 'Allenamento')}${segBtn('rest', 'Riposo')}</div>
    <p class="sub tight">Obiettivo: massa muscolare con meno grasso possibile, con pasti puliti e pochi grassi. Dove vedi una freccia puoi cambiare alimento.</p>
    ${D.diet[t].meals.map(m => mealCard(m, null)).join('')}
    ${macrosHtml(t)}
    <div class="btns"><button class="btn" data-act="deedit">Modifica la dieta</button></div>`;
}

/* ---------- schermata: Spesa ---------- */
function shoppingTotals() {
  const tot = {};
  const add = (fid, g, pz, qb) => {
    const t = tot[fid] || (tot[fid] = { g: 0, pz: 0, qb: false });
    t.g += g || 0; t.pz += pz || 0; if (qb) t.qb = true;
  };
  S.week.forEach(ty => {
    if (ty !== 'train' && ty !== 'rest') return;
    D.diet[ty].meals.forEach(m => m.items.forEach(it => {
      add(itemFood(it), it.g);
      const tp = itemTopping(it);
      const ex = tp && D.toppings[tp].extra;
      if (ex) add(ex.food, 0, ex.pz, ex.qb);
    }));
  });
  return tot;
}

function qtyText(t) {
  const parts = [];
  if (t.g) parts.push(t.g >= 1000 ? `${fmtN(t.g / 1000)} kg` : `${t.g} g`);
  if (t.pz) parts.push(`${t.pz} ${t.pz > 1 ? 'scatolette' : 'scatoletta'}`);
  return parts.length ? parts.join(' + ') : 'q.b.';
}

function shoppingRows() {
  const tot = shoppingTotals();
  return D.cats.map(([cid, label]) => ({
    cid, label,
    items: Object.keys(tot).filter(fid => D.food[fid].cat === cid)
      .sort((a, b) => D.food[a].name.localeCompare(D.food[b].name, 'it'))
      .map(fid => ({ fid, name: D.food[fid].name, t: tot[fid] }))
  })).filter(c => c.items.length);
}

function renderSpesa() {
  const groups = shoppingRows();
  const nTrain = S.week.filter(x => x === 'train').length;
  const nRest = S.week.filter(x => x === 'rest').length;
  const label = { train: 'allenamento', rest: 'riposo', off: 'escluso' };
  const sym = { train: 'A', rest: 'R', off: '–' };
  const week = S.week.map((t, i) =>
    `<button class="wd t-${t}" data-act="wk" data-i="${i}" aria-label="${DAYS_FULL[i]}: ${label[t] || 'escluso'}"><span class="dn">${DAYS[i]}</span><span class="st">${sym[t] || '–'}</span></button>`).join('');
  const row = (g, inHave) => {
    const bought = !!S.shop.bought[g.fid];
    return `<li class="${bought ? 'got' : ''}${inHave ? ' nobox' : ''}">
      ${inHave ? '' : `<button class="box" data-act="bought" data-id="${g.fid}" aria-pressed="${bought}" aria-label="Preso: ${esc(g.name)}"></button>`}
      <span class="nm">${esc(g.name)}</span><b class="q">${qtyText(g.t)}</b>
      <button class="lnk" data-act="have" data-id="${g.fid}">${inHave ? 'Rimetti in lista' : 'Ho già'}</button>
    </li>`;
  };
  const toBuy = groups.map(c => ({ ...c, items: c.items.filter(i => !S.shop.have[i.fid]) })).filter(c => c.items.length);
  const have = groups.flatMap(c => c.items).filter(i => S.shop.have[i.fid]);
  return `<header class="top"><h1>Lista della spesa</h1>
      <p class="sub">${nTrain} ${nTrain === 1 ? 'giorno' : 'giorni'} di allenamento e ${nRest} di riposo nella settimana.</p></header>
    <div class="week" role="group" aria-label="Settimana">${week}</div>
    <p class="legend">Tocca un giorno per cambiarlo: A allenamento, R riposo, il trattino lo esclude dalla spesa.</p>
    <section class="card"><p class="sub tight">Questa è la lista semplice: non conosce la dispensa. Per comprare solo quello che manca e usare il carrello con la scansione dei prodotti, apri la lista intelligente.</p><div class="btns"><button class="btn solid" data-act="openlista">Apri la lista intelligente</button></div></section>
    ${toBuy.map(c => `<section class="shop"><h2>${c.label}</h2><ul class="list">${c.items.map(g => row(g, false)).join('')}</ul></section>`).join('')}
    ${have.length ? `<section class="shop"><h2>Già in casa</h2><ul class="list">${have.map(g => row(g, true)).join('')}</ul></section>` : ''}
    <div class="btns"><button class="btn solid" data-act="copy">Copia la lista</button><button class="btn" data-act="clearbought">Azzera le spunte</button></div>
    <p class="sub tight">Le quantità cambiano con le scelte fatte nella dieta, come tipo di carne, pesce, riso e condimento.</p>`;
}

/* ---------- statistiche per i progressi ---------- */
function trackables() {
  const list = [], seen = new Set();
  const push = (key, name, group) => { if (!seen.has(key)) { seen.add(key); list.push({ key, name, group: group || 'altro' }); } };
  S.workouts.forEach(w => w.exercises.forEach(ex => {
    if (hasVars(ex)) ex.variants.forEach(v => push(skey(ex, v), v.name, ex.group));
    else push(ex.id, ex.name, ex.group);
  }));
  Object.keys(S.days).sort().forEach(k => {
    const d = S.days[k];
    Object.keys(d.sets || {}).forEach(key => { if (doneSets(d, key).length) push(key, d.names?.[key] || key, d.grp?.[key]); });
  });
  return list;
}

function stats(sets) {
  let maxKg = 0, vol = 0, reps = 0, e1 = 0;
  sets.forEach(s => {
    const kg = s.kg || 0, r = s.reps || 0;
    if (kg > maxKg) maxKg = kg;
    vol += kg * r; reps += r;
    if (kg > 0 && r > 0) { const e = r === 1 ? kg : kg * (1 + r / 30); if (e > e1) e1 = e; }
  });
  return { maxKg, vol, reps, sets: sets.length, e1 };
}

function inPeriod(k) {
  if (ui.pg.period === 'all') return true;
  const cut = new Date(); cut.setDate(cut.getDate() - (+ui.pg.period - 1));
  return k >= keyOf(cut);
}
const periodText = () => (ui.pg.period === 'all' ? 'in tutto lo storico' : `negli ultimi ${ui.pg.period} giorni`);
const trainedDays = () => Object.keys(S.days).sort().filter(k => hasDone(S.days[k]));

const METRICS = {
  kg: { label: 'Carico massimo', unit: 'kg', integer: false },
  e1rm: { label: '1RM stimato', unit: 'kg', integer: false },
  vol: { label: 'Volume', unit: 'kg', integer: false },
  reps: { label: 'Ripetizioni', unit: 'rip', integer: true },
  sets: { label: 'Serie', unit: 'serie', integer: true }
};

function metricValue(m, st) {
  return { kg: st.maxKg, e1rm: Math.round(st.e1 * 10) / 10, vol: Math.round(st.vol), reps: st.reps, sets: st.sets }[m];
}

function periodTotals() {
  let days = 0, sets = 0, vol = 0;
  trainedDays().filter(inPeriod).forEach(k => {
    days++;
    Object.keys(S.days[k].sets).forEach(key => { const st = stats(doneSets(S.days[k], key)); sets += st.sets; vol += st.vol; });
  });
  return { days, sets, vol };
}

/* ---------- date del programma, aderenza e record ---------- */
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 86400000);
const longDate = k => fromKey(k).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const itDate = k => { const [y, m, d] = k.split('-'); return `${d}/${m}/${y}`; };
function fmtRange(a, b) {
  const x = fromKey(a), y = fromKey(b);
  const mo = d => d.toLocaleDateString('it-IT', { month: 'short' });
  return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${mo(y)}` : `${x.getDate()} ${mo(x)} – ${y.getDate()} ${mo(y)}`;
}
const progStart = () => D.diet.start;
const progEnd = () => addDays(D.diet.start, D.diet.weeks * 7);
const hasActivity = rec => !!rec && (hasDone(rec) || Object.values(rec.meals || {}).some(Boolean) || Object.keys(rec.flags || {}).length > 0 || !!(rec.quick && rec.quick.creatina));
const signed = (n, unit) => `${n > 0 ? '+' : ''}${fmtN(Math.round(n * 100) / 100)}${unit ? ' ' + unit : ''}`;

/* primo giorno da cui si misura l'aderenza: il primo con qualcosa di registrato, mai prima dell'inizio del programma */
function trackStart() {
  const first = Object.keys(S.days).filter(k => hasActivity(S.days[k])).sort()[0];
  if (!first) return todayKey();
  return first > progStart() ? first : progStart();
}

/* aderenza tra due giorni (inclusi). Sedute: fatte su previste dalla settimana tipo.
   Pasti: spuntati su previsti, solo per i giorni già conclusi. */
function adherenceFor(from, to) {
  const t = todayKey();
  const r = { plannedT: 0, doneT: 0, mealsExp: 0, mealsDone: 0, skip: 0, slip: 0, cre: 0, days: 0, sets: 0, vol: 0 };
  for (let k = from, n = 0; k <= to && n < 800; k = addDays(k, 1), n++) {
    const rec = S.days[k];
    const done = hasDone(rec);
    if (done) r.doneT++;
    if (S.week[wdIndex(fromKey(k))] === 'train' && (k < t || done)) r.plannedT++;
    if (rec && rec.sets) Object.keys(rec.sets).forEach(key => { const st = stats(doneSets(rec, key)); r.sets += st.sets; r.vol += st.vol; });
    if (k < t) {
      const ml = D.diet[dayType(k)].meals;
      r.mealsExp += ml.length;
      ml.forEach(m => {
        const on = !!(rec && rec.meals && rec.meals[m.id]), fl = rec && rec.flags && rec.flags[m.id];
        if (fl === 'skip') r.skip++;
        else if (fl === 'slip' && on) r.slip++;
        if (on && fl !== 'slip') r.mealsDone++;
      });
      r.days++;
      if (rec && rec.quick && rec.quick.creatina) r.cre++;
    }
  }
  r.trainPct = r.plannedT ? Math.min(100, Math.round(r.doneT / r.plannedT * 100)) : null;
  r.mealsPct = r.mealsExp ? Math.round(r.mealsDone / r.mealsExp * 100) : null;
  return r;
}

/* blocchi di 7 giorni dall'inizio del programma, da quando si registra fino a oggi */
/* sgarri registrati tra due giorni, con la nota */
function slipList(from, to) {
  const out = [];
  for (let k = from, n = 0; k <= to && n < 800; k = addDays(k, 1), n++) {
    const rec = S.days[k];
    if (!rec || !rec.flags) continue;
    const ml = D.diet[dayType(k)].meals;
    Object.keys(rec.flags).forEach(id => {
      if (rec.flags[id] !== 'slip') return;
      const m = ml.find(x => x.id === id);
      out.push({ d: k, meal: m ? shortMeal(m) : id, note: ((rec.slip && rec.slip[id]) || '').trim() });
    });
  }
  return out;
}

function weekBlocks() {
  const t = todayKey(), ts = trackStart(), out = [];
  for (let s = progStart(), i = 1; s <= t && i < 400; s = addDays(s, 7), i++) {
    const e = addDays(s, 6);
    if (e >= ts) out.push({ i, s, e, a: adherenceFor(s < ts ? ts : s, e > t ? t : e) });
  }
  return out;
}

/* record personali: il miglior set di ogni esercizio (prima il peso, a parità le ripetizioni) */
function records() {
  const week = addDays(todayKey(), -6);
  const out = [];
  trackables().forEach(t => {
    let best = null;
    history(t.key).forEach((x, idx) => x.sets.forEach(s => {
      const kg = s.kg || 0, reps = s.reps || 0;
      if (!kg && !reps) return;
      if (!best || kg > best.kg || (kg === best.kg && reps > best.reps)) best = { kg, reps, d: x.d, before: idx > 0 };
    }));
    if (!best) return;
    const text = best.kg ? (best.reps ? `${fmtN(best.kg)} kg × ${best.reps}` : `${fmtN(best.kg)} kg`) : `${best.reps} rip`;
    out.push({ key: t.key, name: t.name, group: t.group, kg: best.kg, reps: best.reps, d: best.d, text, fresh: best.before && best.d >= week });
  });
  return out;
}

/* misure del corpo, inserite a mano */
const MEASURES = [['petto', 'Petto'], ['vita', 'Vita'], ['fianchi', 'Fianchi'], ['braccio', 'Braccio'], ['coscia', 'Coscia']];
function measureTrend() {
  return MEASURES.map(([id, label]) => {
    const es = S.measures.filter(m => m[id] != null);
    if (!es.length) return null;
    const a = es[0], b = es[es.length - 1];
    return { id, label, a: a[id], ad: a.d, b: b[id], bd: b.d, n: es.length };
  }).filter(Boolean);
}

function weightsSorted() { return S.weights.slice().sort((a, b) => (a.d < b.d ? -1 : 1)); }

/* tendenza: media dei pesi degli ultimi 7 giorni (finestra che finisce in quel giorno) */
function avgAt(d, ws) {
  const from = addDays(d, -6), v = ws.filter(w => w.d >= from && w.d <= d).map(w => w.kg);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
function trendFor(points) {
  const ws = weightsSorted();
  if (ws.length < 2) return [];
  return points.map(p => ({ d: p.d, y: Math.round(avgAt(p.d, ws) * 100) / 100 })).filter(p => Number.isFinite(p.y));
}
function trendText() {
  const ws = weightsSorted();
  if (ws.length < 2) return '';
  const last = ws[ws.length - 1].d, now = avgAt(last, ws);
  const prevAt = addDays(last, -7), prev = ws.some(w => w.d <= prevAt) ? avgAt(prevAt, ws) : null;
  let t = `Tendenza, media degli ultimi 7 giorni: ${(Math.round(now * 10) / 10).toFixed(1).replace('.', ',')} kg`;
  if (prev != null) t += ` (${signed(Math.round((now - prev) * 100) / 100, 'kg')} in una settimana)`;
  return t + '.';
}

function controlloTesto() {
  const t = todayKey(), tot = adherenceFor(trackStart(), t);
  const L = [`Controllo del ${longDate(progEnd())}`, `Programma dal ${longDate(progStart())}, ${D.diet.weeks} settimane`];
  const ws = weightsSorted();
  const first = ws.find(w => w.d >= progStart()) || ws[0], cur = ws[ws.length - 1];
  if (first && cur) {
    L.push(first === cur
      ? `Peso: ${fmtN(cur.kg)} kg (${fmtShort(cur.d)})`
      : `Peso: ${fmtN(first.kg)} kg (${fmtShort(first.d)}) → ${fmtN(cur.kg)} kg (${fmtShort(cur.d)}), ${signed(cur.kg - first.kg, 'kg')}`);
  }
  if (tot.plannedT) L.push(`Sedute: ${Math.min(tot.doneT, tot.plannedT)} su ${tot.plannedT} previste, ${tot.sets} serie, ${fmtInt(tot.vol)} kg sollevati`);
  else if (tot.doneT) L.push(`Sedute: ${tot.doneT}, ${tot.sets} serie, ${fmtInt(tot.vol)} kg sollevati`);
  if (tot.mealsPct != null) L.push(`Pasti: ${tot.mealsPct}% (${tot.mealsDone} su ${tot.mealsExp})${flagsTxt(tot) ? ', ' + flagsTxt(tot) : ''}`);
  if (tot.days) L.push(`Creatina: ${tot.cre} giorni su ${tot.days}`);
  const sl = slipList(trackStart(), t);
  if (sl.length) { L.push('Sgarri:'); sl.forEach(x => L.push(`- ${fmtShort(x.d)}, ${x.meal}${x.note ? ': ' + x.note : ''}`)); }
  const tr = measureTrend();
  if (tr.length) {
    L.push('Misure:');
    tr.forEach(m => L.push(`- ${m.label}: ${fmtN(m.a)} cm${m.n > 1 ? ` → ${fmtN(m.b)} cm (${signed(m.b - m.a, 'cm')})` : ''}`));
  }
  const rc = records();
  if (rc.length) {
    L.push('Carichi massimi:');
    rc.forEach(r => L.push(`- ${r.name}: ${r.text}`));
  }
  return L.join('\n');
}

/* ---------- esportazione in CSV (per Excel: separatore punto e virgola, decimali con la virgola) ---------- */
const csvCell = v => {
  if (v == null) return '';
  const s = typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvOut = (head, rows) => ({ rows: rows.length, text: '﻿' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n') + '\r\n' });

function csvSets() {
  const exById = {};
  S.workouts.forEach(w => w.exercises.forEach(e => { exById[e.id] = e; }));
  const rows = [];
  Object.keys(S.days).sort().forEach(k => {
    const rec = S.days[k], w = wOf(rec);
    Object.keys(rec.sets || {}).forEach(key => {
      const [exId, vId] = key.split('~');
      const ex = exById[exId];
      const vr = ex && vId && ex.variants ? ex.variants.find(v => v.id === vId) : null;
      const logged = (rec.names && rec.names[key]) || (vr ? vr.name : ex ? ex.name : key);
      const grp = groupName((rec.grp && rec.grp[key]) || (ex && ex.group) || 'altro');
      (rec.sets[key] || []).forEach((s, i) => {
        if (!s || !s.done) return;
        rows.push([itDate(k), w ? w.name : '', grp, ex ? ex.name : logged, vId ? (vr ? vr.name : logged) : '', i + 1, s.kg, s.reps, (s.kg || 0) * (s.reps || 0), s.bw != null ? s.add || 0 : null, (rec.exnote && rec.exnote[key]) || '']);
      });
    });
  });
  return csvOut(['Data', 'Giorno di scheda', 'Gruppo muscolare', 'Esercizio', 'Variante', 'Serie', 'Kg', 'Ripetizioni', 'Volume (kg)', 'Zavorra (kg)', 'Nota'], rows);
}

function csvBody() {
  const dates = [...new Set([...S.weights.map(w => w.d), ...S.measures.map(m => m.d)])].sort();
  const rows = dates.map(d => {
    const w = S.weights.find(x => x.d === d), m = S.measures.find(x => x.d === d) || {};
    return [itDate(d), w ? w.kg : null, ...MEASURES.map(([id]) => (m[id] != null ? m[id] : null))];
  });
  return csvOut(['Data', 'Peso (kg)', ...MEASURES.map(([, l]) => `${l} (cm)`)], rows);
}

function csvMeals() {
  const ids = [['colazione', 'Colazione'], ['pranzo', 'Pranzo'], ['spuntino', 'Spuntino'], ['cena', 'Cena']];
  const rows = Object.keys(S.days).sort().filter(k => hasActivity(S.days[k])).map(k => {
    const rec = S.days[k], type = dayType(k), ml = D.diet[type].meals;
    return [itDate(k), type === 'train' ? 'Allenamento' : 'Riposo',
      ...ids.map(([id]) => {
        if (!ml.some(m => m.id === id)) return '';
        const fl = rec.flags && rec.flags[id];
        return fl === 'skip' ? 'Saltato' : fl === 'slip' ? 'Sgarro' : (rec.meals && rec.meals[id] ? 'Sì' : 'No');
      }),
      rec.quick && rec.quick.creatina ? 'Sì' : 'No',
      ids.filter(([id]) => rec.flags && rec.flags[id] === 'slip' && rec.slip && rec.slip[id]).map(([id, l]) => `${l}: ${rec.slip[id]}`).join(' / ')];
  });
  return csvOut(['Data', 'Tipo di giorno', ...ids.map(([, l]) => l), 'Creatina', 'Note sugli sgarri'], rows);
}

/* promemoria backup: dopo 7 giorni senza salvataggio (dal primo giorno di uso se non c'è mai stato) */
function backupDue() {
  const t = todayKey(), sn = S.settings.backupSnooze;
  if (sn && sn > t) return null;
  const first = Object.keys(S.days).filter(k => hasActivity(S.days[k])).sort()[0];
  if (!first) return null;
  const n = daysBetween(S.settings.lastBackup || first, t);
  return n >= 7 ? n : null;
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function copyText(text, okMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast(okMsg), () => toast('Copia non riuscita'));
  else toast('Copia non disponibile su questo browser');
}

/* ---------- elementi comuni ---------- */
const tileHtml = (label, val, unit) => `<div class="tile"><span>${label}</span><b>${val}${unit ? `<small> ${unit}</small>` : ''}</b></div>`;
function weightChart(list) {
  const points = list.map(w => ({ d: w.d, y: w.kg }));
  const tr = trendFor(points), tt = trendText();
  return VZ.line({ label: 'Peso corporeo', unit: 'kg', points, trend: tr.length > 1 ? tr : null, band: { from: progStart(), to: progEnd(), label: 'Programma' } })
    + (tr.length > 1 && tt ? `<p class="sub tight trend-note"><i class="trend-key"></i>${esc(tt)}</p>`
      : (S.weights.length < 2 ? `<p class="sub tight">La linea di tendenza compare dal secondo peso registrato.</p>` : ''));
}
const weightForm = cur => `<div class="inline"><label class="field"><input id="w-in" inputmode="decimal" placeholder="${cur.none ? 'es. 70,5' : fmtN(cur.kg)}" aria-label="Peso di oggi in chili"><span>kg</span></label><button class="btn solid" data-act="wsave">Salva il peso</button></div>`;

/* ---------- schermata: Anteprima stili ---------- */
const THEMES = [
  { id: 'apple', name: 'Azzurro', desc: 'Chiaro, con azzurro e card bianche, come nell\'anteprima della home.' },
  { id: 'dark', name: 'Notte', desc: 'Sfondo scuro con il verde in evidenza, comodo la sera.' },
  { id: 'sport', name: 'Sport', desc: 'Toni caldi, con arancio e rosso.' },
  { id: 'oceano', name: 'Oceano', desc: 'Azzurro petrolio, fresco e pulito.' },
  { id: 'forest', name: 'Forest', desc: 'Verdi naturali, riposante.' }
];

function previewHtml(id) {
  return `<div class="pv theme-${id}" aria-hidden="true">
    <b class="pv-date">Martedì 13</b>
    <div class="pv-seg"><i class="on">Allenamento</i><i>Riposo</i></div>
    <div class="pv-card"><span class="pv-ico"></span><div><b>Allenamento</b><em>Giorno 1, 12 di 22 serie</em><u style="--w:55%"></u></div></div>
    <div class="pv-card"><span class="pv-ico"></span><div><b>Dieta</b><em>2 di 3 pasti</em><u style="--w:66%"></u></div></div>
    <div class="pv-chips"><i>Creatina</i><i class="on">Colazione</i><i>Pranzo</i></div>
    <div class="pv-nav"><i class="on"></i><i></i><i></i><i></i><i></i></div>
  </div>`;
}

function renderStili() {
  return `<div class="subhead"><button class="back" data-act="stview" data-v="dati" aria-label="Torna a Dati">${svg(ICON.back)}</button><h1 class="date">Anteprima stili</h1></div>
    <p class="sub tight">Così appare la home con ogni stile. Tocca "Usa questo stile" per applicarlo a tutta la app: puoi cambiarlo quando vuoi.</p>
    ${THEMES.map(t => {
      const cur = S.settings.theme === t.id;
      return `<section class="card style-row${cur ? ' cur' : ''}">
        ${previewHtml(t.id)}
        <div class="style-info"><h2>${t.name}</h2><p class="sub">${esc(t.desc)}</p>
          <button class="btn${cur ? '' : ' solid'}" data-act="settheme" data-v="${t.id}"${cur ? ' disabled' : ''}>${cur ? 'In uso' : 'Usa questo stile'}</button></div>
      </section>`;
    }).join('')}`;
}

/* ---------- schermata: Controllo delle settimane ---------- */
function renderControllo() {
  const t = todayKey(), total = D.diet.weeks * 7, ts = trackStart();
  const n = Math.max(0, Math.min(total, daysBetween(progStart(), t) + 1));
  const tot = adherenceFor(ts, t);

  const hero = `<section class="hero">
    <div class="hero-top"><div><span class="badge">Controllo</span><h2>${esc(fromKey(progEnd()).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }))}</h2></div>
      <div class="score"><strong>${n}</strong><span>/${total} giorni</span></div></div>
    <div class="meter"><i style="--w:${Math.round(n / total * 100)}%"></i></div>
    <p class="meta">${esc(checkInfo())}</p>
  </section>`;

  /* peso */
  const ws = weightsSorted();
  const wp = ws.filter(w => w.d >= progStart());
  const first = wp[0] || ws[0], cur = ws[ws.length - 1] || { d: t, kg: 0, none: true };
  const wDiff = cur.none ? 'Nessun peso registrato' : first === cur ? 'Una sola rilevazione finora' : `${signed(cur.kg - first.kg, 'kg')} dal ${fmtShort(first.d)}`;

  const tiles = `<div class="tiles">${tileHtml('Peso', cur.none ? '—' : fmtN(cur.kg), cur.none ? '' : 'kg')}${tileHtml('Sedute', tot.plannedT ? `${Math.min(tot.doneT, tot.plannedT)}/${tot.plannedT}` : (tot.doneT || '—'))}${tileHtml('Pasti', tot.mealsPct == null ? '—' : `${tot.mealsPct}%`)}</div>`;

  const weightCard = `<section class="card"><h2>Peso</h2>
    <p class="sub tight">${esc(wDiff)}</p>
    ${weightChart(wp.length ? wp : ws.slice(-1))}
    ${weightForm(cur)}
  </section>`;

  /* settimane */
  const blocks = weekBlocks().slice(-8);
  const cell = (a, k) => (k === 'tr'
    ? (a.plannedT ? `${Math.min(a.doneT, a.plannedT)}/${a.plannedT}` : (a.doneT ? String(a.doneT) : '—'))
    : (a.mealsPct == null ? '—' : `${a.mealsPct}%`));
  const weeksCard = `<section class="card"><h2>Settimane</h2>
    ${blocks.length
      ? `<table class="mt"><thead><tr><th>Settimana</th><th>Sedute</th><th>Pasti</th><th>Serie</th></tr></thead><tbody>${blocks.map(b =>
          `<tr><th scope="row">Sett. ${b.i}<small>${esc(fmtRange(b.s, b.e))}</small></th><td>${cell(b.a, 'tr')}</td><td>${cell(b.a, 'm')}</td><td>${b.a.sets || '—'}</td></tr>`).join('')}</tbody></table>
         <p class="sub tight">Sedute: fatte su previste dalla tua settimana tipo. Pasti: spuntati su previsti, nei giorni già conclusi.</p>`
      : '<p class="empty">Il programma non è ancora iniziato.</p>'}
    ${tot.days ? `<p class="sub tight">Creatina: ${tot.cre} giorni su ${tot.days}.</p>` : ''}
    ${(tot.slip || tot.skip) ? `<p class="sub tight">Fuori piano: ${esc(flagsTxt(tot))}.</p>` : ''}
  </section>`;

  /* misure */
  const tr = measureTrend();
  const trend = tr.length
    ? `<table class="mt"><thead><tr><th>Misura</th><th>Inizio</th><th>Ora</th><th>Variazione</th></tr></thead><tbody>${tr.map(m =>
        `<tr><th scope="row">${m.label}</th><td>${fmtN(m.a)} cm</td><td>${m.n > 1 ? `${fmtN(m.b)} cm` : '—'}</td><td>${m.n > 1 ? signed(m.b - m.a, 'cm') : '—'}</td></tr>`).join('')}</tbody></table>`
    : '<p class="empty">Inserisci le prime misure: serviranno come punto di partenza per il controllo.</p>';
  const fields = MEASURES.map(([id, label]) =>
    `<label class="mfield"><span>${label}</span><div class="field"><input id="m-${id}" inputmode="decimal" aria-label="${label} in centimetri"><span>cm</span></div></label>`).join('');
  const hist = S.measures.length
    ? `<details class="vz-data"><summary>Misure inserite</summary><ul class="mlist">${S.measures.slice().reverse().map(m =>
        `<li><b>${esc(fmtShort(m.d))}</b><span>${MEASURES.filter(([id]) => m[id] != null).map(([id, l]) => `${l} ${fmtN(m[id])}`).join(', ')}</span><button class="lnk danger" data-act="mdel" data-d="${esc(m.d)}" aria-label="Elimina le misure del ${esc(fmtShort(m.d))}">Elimina</button></li>`).join('')}</ul></details>`
    : '';
  const measuresCard = `<section class="card"><h2>Misure</h2>
    ${trend}
    <div class="mform">
      <label class="mfield wide"><span>Data</span><input type="date" id="m-date" class="dateinput" value="${t}" max="${t}" aria-label="Data delle misure"></label>
      ${fields}
    </div>
    <div class="btns"><button class="btn solid" data-act="msave">Salva le misure</button></div>
    <p class="sub tight">Misure in centimetri, nello stesso punto e alla stessa ora. Puoi riempire solo alcuni campi.</p>
    ${hist}
  </section>`;

  /* riepilogo */
  const summaryCard = `<section class="card"><h2>Riepilogo per il controllo</h2>
    <pre class="summary">${esc(controlloTesto())}</pre>
    <div class="btns"><button class="btn solid" data-act="copysummary">Copia il riepilogo</button></div>
  </section>`;

  return `${hero}${tiles}${weightCard}${weeksCard}${measuresCard}${summaryCard}`;
}

/* ---------- Progressi: record e aderenza ---------- */
function recordsCard() {
  const recs = records();
  const fresh = recs.filter(r => r.fresh).length;
  const body = recs.length
    ? D.groups.map(g => {
        const items = recs.filter(r => r.group === g[0]);
        return items.length
          ? `<h3 class="rec-g">${g[1]}</h3><ul class="rec">${items.map(r =>
              `<li><span class="rn">${esc(r.name)}${r.fresh ? ' <span class="tag">Nuovo</span>' : ''}</span><b>${esc(r.text)}</b><small>${esc(fmtShort(r.d))}</small></li>`).join('')}</ul>`
          : '';
      }).join('')
    : '<p class="empty">Compaiono dopo il primo allenamento.</p>';
  return `<section class="card"><h2>Record personali</h2>
    ${recs.length ? `<p class="sub tight">${fresh ? `${fresh} ${fresh === 1 ? 'nuovo record' : 'nuovi record'} negli ultimi 7 giorni.` : 'Il miglior set di ogni esercizio: prima il peso, poi le ripetizioni.'}</p>` : ''}
    ${body}
  </section>`;
}

function adherenceCard() {
  const blocks = weekBlocks().slice(-8);
  const mode = ui.pg.ad;
  const seg = (v, label) => `<button class="${mode === v ? 'on' : ''}" data-act="admetric" data-v="${v}" aria-pressed="${mode === v}">${label}</button>`;
  const items = blocks.map(b => {
    const a = b.a, pct = mode === 'train' ? a.trainPct : a.mealsPct;
    if (pct == null) return null;
    const tip = mode === 'train'
      ? `${Math.min(a.doneT, a.plannedT)} di ${a.plannedT} sedute, ${fmtRange(b.s, b.e)}`
      : `${a.mealsDone} di ${a.mealsExp} pasti seguiti${flagsTxt(a) ? ', ' + flagsTxt(a) : ''}, ${fmtRange(b.s, b.e)}`;
    return { label: `Sett. ${b.i}`, value: pct, f: `${pct}%`, tip };
  }).filter(Boolean);
  const tot = adherenceFor(trackStart(), todayKey());
  const totTxt = mode === 'train'
    ? (tot.plannedT ? `Sedute fatte: ${Math.min(tot.doneT, tot.plannedT)} su ${tot.plannedT} previste (${tot.trainPct}%).` : '')
    : (tot.mealsExp ? `Pasti seguiti: ${tot.mealsDone} su ${tot.mealsExp} (${tot.mealsPct}%)${flagsTxt(tot) ? ', ' + flagsTxt(tot) : ''}.` : '');
  return `<section class="card"><h2>Aderenza</h2>
    <div class="seg small" role="group" aria-label="Cosa misurare">${seg('train', 'Allenamenti')}${seg('meals', 'Pasti')}</div>
    ${items.length
      ? VZ.bars({ label: mode === 'train' ? 'Sedute fatte (%)' : 'Pasti seguiti (%)', max: 100, summary: `${totTxt} Tocca una barra per il dettaglio.`.trim(), items })
      : '<p class="empty">Compare dopo i primi giorni registrati.</p>'}
    <p class="sub tight">${mode === 'train' ? 'Sedute fatte rispetto ai giorni di allenamento della tua settimana tipo.' : 'Pasti seguiti (mangiati e senza sgarri) rispetto a quelli previsti dal piano, nei giorni già conclusi. I pasti saltati e gli sgarri non contano.'} Si conta dal primo giorno registrato.</p>
  </section>`;
}

/* ---------- modalità serie: schermate a tutto schermo ---------- */
const RING = 2 * Math.PI * 102;

function setDefaults(k, ex, v, key, p, i) {
  const r = getSets(k, key)[i], mode = bwMode(ex);
  const reps = r?.reps ?? p.reps;
  if (mode === 'bw') return { kg: null, reps };
  if (mode === 'add') return { kg: r?.add ?? lastAdd(key) ?? p.kg ?? 0, reps };
  return { kg: r?.kg ?? (v ? (lastKg(key) ?? p.kg) : p.kg), reps };
}

function fTop(w, nx, pr) {
  const idx = w.exercises.findIndex(e => e.id === nx.ex.id) + 1;
  return `<div class="ftop">
      <button class="back" data-act="fclose" aria-label="Torna alla lista">${svg(ICON.back)}</button>
      <div class="ft"><small>${esc(w.name)} · esercizio ${idx} di ${w.exercises.length}</small><h1>${esc(nx.name)}</h1></div>
      <div class="fcount" aria-label="${pr.done} serie su ${pr.total}">${pr.done}<small>/${pr.total}</small></div>
    </div>`;
}

function fSegs(k, nx) {
  const n = rowCount(k, nx.key, nx.p), arr = getSets(k, nx.key);
  return `<div class="fsegs" role="img" aria-label="Serie ${nx.i + 1} di ${n}">${Array.from({ length: n }, (_, i) =>
    `<i class="${arr[i] && arr[i].done ? 'd' : i === nx.i ? 'c' : ''}"></i>`).join('')}</div>`;
}

function renderSetFocus(k, w, pr, nx) {
  const mode = bwMode(nx.ex), df = setDefaults(k, nx.ex, nx.v, nx.key, nx.p, nx.i);
  const n = rowCount(k, nx.key, nx.p);
  const last = lastTime(nx.key, k), ln = lastExNote(nx.key, k);
  const myNote = (S.days[k] && S.days[k].exnote && S.days[k].exnote[nx.key]) || '';
  const stepper = (id, label, val, unit, t, aria) => `<div class="fgrp"><span class="flab">${label}</span>
      <div class="fstep">
        <button data-act="fstep" data-t="${t}" data-d="-1" aria-label="Meno ${aria}">−</button>
        <label class="fval"><input id="${id}" data-inp="fset" inputmode="decimal" value="${val == null ? '' : fmtN(val)}" aria-label="${label}"><span>${unit}</span></label>
        <button data-act="fstep" data-t="${t}" data-d="1" aria-label="Più ${aria}">+</button>
      </div></div>`;
  const load = mode === 'bw'
    ? `<div class="fgrp"><span class="flab">Carico</span><div class="fbw">Peso corporeo <b>${fmtN(bodyKg(k))} kg</b></div></div>`
    : stepper('f-kg', mode === 'add' ? 'Zavorra' : 'Peso', df.kg, mode === 'add' ? '+ kg' : 'kg', 'kg', mode === 'add' ? 'un chilo' : 'due chili e mezzo');
  return `<div class="focus">
    ${fTop(w, nx, pr)}
    ${fSegs(k, nx)}
    <section class="fcard">
      <div class="frow"><h2>Serie ${nx.i + 1} <small>di ${n}</small></h2><span class="fgoal">${esc(targetText(nx.p))}</span></div>
      ${load}
      ${stepper('f-reps', 'Ripetizioni', df.reps, 'rip', 'reps', 'una ripetizione')}
    </section>
    <section class="finfo">
      ${last ? `<p>Ultima volta, ${esc(fmtShort(last.d))}: ${esc(setsText(last.sets))}</p>` : ''}
      ${ln ? `<p>Nota del ${esc(fmtShort(ln.d))}: ${esc(ln.t)}</p>` : ''}
      ${nx.ex.rest ? `<p>Recupero di questo esercizio: ${esc(recText(nx.ex.rest))}</p>` : ''}
      <input class="exnote" data-inp="fnote" value="${esc(myNote)}" placeholder="Nota su questo esercizio (facoltativa)" aria-label="Nota su ${esc(nx.name)}">
    </section>
    <div class="fgrow"></div>
    <button class="fdone" data-act="fdone">${svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'fck')}Serie fatta</button>
    <div class="flinks"><button class="lnk" data-act="fclose">Vai alla lista</button>${w.exercises.length > 1 ? '<button class="lnk" data-act="ordopen">Ordine</button>' : ''}<button class="lnk" data-act="finish">Termina l'allenamento</button></div>
  </div>`;
}

function renderRest(k, w, pr, nx) {
  const total = timer ? timer.total : restFor(nx.ex);
  const df = setDefaults(k, nx.ex, nx.v, nx.key, nx.p, nx.i);
  const mode = bwMode(nx.ex);
  const loadTxt = mode === 'bw' ? 'peso corporeo' : mode === 'add' ? `corpo + ${fmtN(df.kg || 0)} kg` : (df.kg != null ? `${fmtN(df.kg)} kg` : 'corpo libero');
  const prev = ui.fLast;
  return `<div class="focus">
    ${fTop(w, nx, pr)}
    <div class="ringwrap">
      <div class="ring">
        <svg viewBox="0 0 240 240" role="img" aria-label="Recupero" style="transform:rotate(-90deg)"><circle cx="120" cy="120" r="102" class="rg-bg"/><circle id="f-ring" cx="120" cy="120" r="102" class="rg-fg" style="stroke-dasharray:${RING.toFixed(1)};stroke-dashoffset:0"/></svg>
        <div class="rg-in"><b id="f-num">0:00</b><span id="f-lab">su ${recText(total)}</span></div>
      </div>
    </div>
    <div class="frest-btns"><button class="btn" data-act="tadd">+15 s</button><button class="btn" id="f-skip" data-act="fskip">Salta il recupero</button></div>
    <section class="fcard">
      <span class="flab">Dopo il recupero</span>
      <h2>Serie ${nx.i + 1} di ${rowCount(k, nx.key, nx.p)}, ${esc(nx.name)}</h2>
      <p class="sub tight">${esc(loadTxt)} × ${df.reps ?? '—'} rip</p>
    </section>
    ${prev ? `<section class="finfo fjust"><p>Serie appena fatta: ${esc(prev)}</p></section>` : ''}
    <div class="fgrow"></div>
    <div class="flinks"><button class="lnk" data-act="fclose">Vai alla lista</button>${w.exercises.length > 1 ? '<button class="lnk" data-act="ordopen">Ordine</button>' : ''}<button class="lnk" data-act="finish">Termina l'allenamento</button></div>
  </div>`;
}

/* aggiorna l'anello del recupero senza ridisegnare la pagina */
function drawFocusRest(msLeft, left) {
  const num = $('#f-num');
  if (!num) return;
  const shown = Math.max(left, 0), total = timer.total;
  num.textContent = `${Math.floor(shown / 60)}:${pad(shown % 60)}`;
  const ring = $('#f-ring');
  if (ring) ring.classList.toggle('low', left > 0 && left <= 10);
  if (ring) ring.classList.toggle('end', left <= 0);
  if (ring) ring.style.strokeDashoffset = String((RING * (1 - Math.max(0, Math.min(1, msLeft / (total * 1000))))).toFixed(1));
  const lab = $('#f-lab'), sk = $('#f-skip');
  if (lab) lab.textContent = left <= 0 ? 'Pronto per la prossima serie' : `su ${recText(total)}`;
  if (sk) sk.textContent = left <= 0 ? 'Prossima serie' : 'Salta il recupero';
}

/* ---------- riepilogo di fine allenamento ---------- */
function sessionVolume(rec) {
  let vol = 0, sets = 0;
  Object.keys((rec && rec.sets) || {}).forEach(key => { const st = stats(doneSets(rec, key)); vol += st.vol; sets += st.sets; });
  return { vol, sets };
}

function sessionRecords(k) {
  const rec = S.days[k], out = [];
  const modeOf = key => { const id = key.split('~')[0]; let m = 'off'; S.workouts.forEach(w => w.exercises.forEach(e => { if (e.id === id) m = bwMode(e); })); return m; };
  Object.keys((rec && rec.sets) || {}).forEach(key => {
    const ds = doneSets(rec, key);
    if (!ds.length || modeOf(key) === 'bw') return;
    let best = null;
    ds.forEach(s => { const kg = s.kg || 0, reps = s.reps || 0; if (!best || kg > best.kg || (kg === best.kg && reps > best.reps)) best = { kg, reps }; });
    let pb = null;
    history(key).filter(h => h.d < k).forEach(h => h.sets.forEach(s => { const kg = s.kg || 0, reps = s.reps || 0; if (!pb || kg > pb.kg || (kg === pb.kg && reps > pb.reps)) pb = { kg, reps }; }));
    if (!pb || !best || !(best.kg || best.reps)) return;
    if (best.kg > pb.kg || (best.kg === pb.kg && best.reps > pb.reps)) {
      out.push({ name: (rec.names && rec.names[key]) || key, text: best.kg ? `${fmtN(best.kg)} kg × ${best.reps}` : `${best.reps} rip` });
    }
  });
  return out;
}

function renderSummary(k, w, pr) {
  const d = S.days[k] || {};
  const cur = sessionVolume(d);
  const dur = d.t0 && d.t1 ? Math.max(0, Math.round((d.t1 - d.t0) / 60000)) : null;
  const prevK = Object.keys(S.days).filter(x => x < k && S.days[x].wid === d.wid && hasDone(S.days[x])).sort().pop();
  const pv = prevK ? sessionVolume(S.days[prevK]).vol : 0;
  const cmp = prevK && pv > 0 && cur.vol > 0
    ? `<section class="fcard"><span class="flab">Rispetto all'ultima volta</span>
        <p class="fbig ${cur.vol >= pv ? 'up' : ''}">${signed(Math.round((cur.vol / pv - 1) * 100), '%')}<small> di volume, ${fmtInt(pv)} kg il ${esc(fmtShort(prevK))}</small></p></section>`
    : '';
  const recs = sessionRecords(k);
  const feel = (v, label) => `<button class="${d.feel === v ? 'on' : ''}" data-act="feel" data-v="${v}" aria-pressed="${d.feel === v}">${label}</button>`;
  const left = pr.total - pr.done;
  return `<div class="focus">
    <div class="ftop"><div class="ft"><small>${esc(fmtLong(new Date()))} · ${esc(w.name)}</small><h1>Allenamento finito</h1></div></div>
    <div class="tiles">${tileHtml('Durata', dur == null ? '—' : dur, dur == null ? '' : 'min')}${tileHtml('Serie', `${pr.done}/${pr.total}`)}${tileHtml('Volume', fmtInt(cur.vol), 'kg')}</div>
    ${left > 0 ? `<p class="sub tight">${left} ${left === 1 ? 'serie non fatta' : 'serie non fatte'}.</p>` : ''}
    ${cmp}
    <section class="fcard"><span class="flab">Nuovi record</span>
      ${recs.length ? `<ul class="rec">${recs.map(r => `<li><span class="rn">${esc(r.name)} <span class="tag">Nuovo</span></span><b>${esc(r.text)}</b></li>`).join('')}</ul>` : '<p class="empty">Oggi nessun record: conta anche la costanza.</p>'}
    </section>
    <section class="fcard"><span class="flab">Com'è andata?</span>
      <div class="seg three small" role="group" aria-label="Com'è andata">${feel('leggero', 'Leggero')}${feel('giusto', 'Giusto')}${feel('pesante', 'Pesante')}</div>
      <label class="notes"><span>Note dell'allenamento</span><textarea data-inp="note" rows="2">${esc(d.note || '')}</textarea></label>
    </section>
    <div class="fgrow"></div>
    <button class="btn solid wide" data-act="fsave">Salva e chiudi</button>
    ${left > 0 ? '<div class="flinks"><button class="lnk" data-act="fclose">Continua ad allenarmi</button></div>' : ''}
  </div>`;
}

/* ---------- Diario: calendario del mese e sedute ---------- */
function mealDot(k) {
  const rec = S.days[k];
  if (!rec) return '';
  const ml = D.diet[dayType(k)].meals, fl = rec.flags || {};
  const any = Object.values(rec.meals || {}).some(Boolean) || Object.keys(fl).length;
  if (!any) return '';
  if (ml.some(m => fl[m.id] === 'skip')) return 'skip';
  if (ml.some(m => fl[m.id] === 'slip')) return 'slip';
  return ml.every(m => rec.meals && rec.meals[m.id]) ? 'ok' : 'part';
}

function renderCalendario() {
  const t = todayKey();
  const ym = ui.calM || t.slice(0, 7);
  const [Y, M] = ym.split('-').map(Number);
  const first = `${ym}-01`, nDays = new Date(Y, M, 0).getDate(), lead = wdIndex(fromKey(first));
  const title = fromKey(first).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  const dotName = { ok: 'pasti seguiti', slip: 'sgarro', skip: 'pasto saltato', part: 'pasti incompleti' };
  const cells = [];
  for (let i = 0; i < Math.ceil((lead + nDays) / 7) * 7; i++) {
    const day = i - lead + 1;
    if (day < 1 || day > nDays) { cells.push('<span class="cc empty"></span>'); continue; }
    const k = `${ym}-${pad(day)}`, rec = S.days[k];
    const done = hasDone(rec), planned = !done && dayType(k) === 'train' && S.week[wdIndex(fromKey(k))] === 'train' && k >= progStart();
    const dot = k <= t ? mealDot(k) : '';
    const cls = ['cc', done ? 'tr' : '', planned ? 'pl' : '', k === t ? 'today' : '', k < progStart() ? 'off' : '', ui.calSel === k ? 'sel' : ''].filter(Boolean).join(' ');
    const aria = `${fromKey(k).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}${done ? ', allenamento fatto' : planned ? ', allenamento previsto' : ''}${dot ? ', ' + dotName[dot] : ''}`;
    cells.push(`<button class="${cls}" data-act="calday" data-k="${k}" aria-label="${esc(aria)}" aria-pressed="${ui.calSel === k}"><span>${day}</span><i class="dt ${dot}"></i></button>`);
  }
  const monthEnd = `${ym}-${pad(nDays)}`;
  const ad = adherenceFor(first < progStart() ? progStart() : first, monthEnd > t ? t : monthEnd);
  const trainDays = Object.keys(S.days).filter(k => k.startsWith(ym) && hasDone(S.days[k])).length;
  const nextOk = ym < t.slice(0, 7);
  const sel = ui.calSel && ui.calSel.startsWith(ym) ? ui.calSel : (t.startsWith(ym) ? t : null);
  let detail = '<p class="empty">Tocca un giorno per vedere cosa hai fatto.</p>';
  if (sel) {
    const rec = S.days[sel], lines = [];
    if (hasDone(rec)) {
      const w = wOf(rec), sv = sessionVolume(rec);
      lines.push(`<p class="cd-main">${esc(w ? w.name : 'Allenamento')}, ${sv.sets} serie, ${fmtInt(sv.vol)} kg</p>`);
    } else lines.push(`<p class="cd-main">${dayType(sel) === 'train' ? 'Giorno di allenamento' : 'Giorno di riposo'}${sel >= t && dayType(sel) === 'train' ? ', previsto' : ''}</p>`);
    if (rec) {
      const ml = D.diet[dayType(sel)].meals, fl = rec.flags || {};
      const nDone = ml.filter(m => rec.meals && rec.meals[m.id]).length;
      if (nDone || Object.keys(fl).length) lines.push(`<p>Pasti ${nDone} di ${ml.length}${rec.quick && rec.quick.creatina ? ' · Creatina fatta' : ''}</p>`);
      else if (rec.quick && rec.quick.creatina) lines.push('<p>Creatina fatta</p>');
      ml.forEach(m => {
        if (fl[m.id] === 'slip') lines.push(`<p class="cd-slip">Sgarro a ${esc(shortMeal(m).toLowerCase())}${rec.slip && rec.slip[m.id] ? ': ' + esc(rec.slip[m.id]) : ''}</p>`);
        if (fl[m.id] === 'skip') lines.push(`<p class="cd-skip">${esc(shortMeal(m))} saltato</p>`);
      });
      if (nDone) lines.push(`<p>${esc(nutritionText(rec, dayType(sel)))} (stima)</p>`);
      if (rec.feel) lines.push(`<p>Allenamento ${esc(rec.feel)}</p>`);
      if (rec.note) lines.push(`<p>${esc(rec.note)}</p>`);
    }
    const wt = S.weights.find(x => x.d === sel);
    if (wt) lines.push(`<p>Peso ${fmtN(wt.kg)} kg</p>`);
    if (hasDone(rec)) lines.push(`<div class="btns"><button class="btn" data-act="edit" data-k="${sel}">Modifica la seduta</button></div>`);
    lines.push(calMealsHtml(sel, t));
    detail = lines.join('');
  }
  return `<section class="card">
    <div class="calhead">
      <button class="calnav" data-act="calnav" data-d="-1" aria-label="Mese precedente">${svg(ICON.back)}</button>
      <h2>${esc(title)}</h2>
      <button class="calnav" data-act="calnav" data-d="1" aria-label="Mese successivo"${nextOk ? '' : ' disabled'}>${svg(ICON.go)}</button>
    </div>
    <div class="calwd" aria-hidden="true">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}</div>
    <div class="calgrid">${cells.join('')}</div>
    <div class="callegend">
      <span><i class="lg tr"></i>Allenamento fatto</span><span><i class="lg pl"></i>Allenamento previsto</span>
      <span><i class="dt ok"></i>Pasti seguiti</span><span><i class="dt slip"></i>Sgarro</span>
      <span><i class="dt skip"></i>Pasto saltato</span><span><i class="dt part"></i>Pasti incompleti</span>
    </div>
  </section>
  <section class="card"><h2>${sel ? esc(fromKey(sel).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })) : 'Giorno'}</h2><div class="calday">${detail}</div></section>
  <div class="tiles">${tileHtml('Sedute', trainDays)}${tileHtml('Pasti seguiti', ad.mealsPct == null ? '—' : ad.mealsPct + '%')}${tileHtml('Sgarri', ad.slip)}</div>`;
}


/* ---------- schermata: Storico ---------- */
function renderStorico() {
  if (ui.stView === 'stili') return renderStili();
  if (ui.stView === 'editday') return renderEditDay();
  const seg = (v, label) => `<button class="${ui.stView === v ? 'on' : ''}" data-act="stview" data-v="${v}" aria-pressed="${ui.stView === v}">${label}</button>`;
  const body = ui.stView === 'controllo' ? renderControllo() : ui.stView === 'allenamenti' ? renderDiario() : ui.stView === 'dati' ? renderDati() : renderProgressi();
  return `<header class="top"><h1>Storico</h1></header>
    <div class="seg four" role="group" aria-label="Sezioni dello storico">${seg('progressi', 'Progressi')}${seg('controllo', 'Controllo')}${seg('allenamenti', 'Diario')}${seg('dati', 'Dati')}</div>
    ${body}`;
}

function renderProgressi() {
  const per = (v, label) => `<button class="chip${ui.pg.period === v ? ' on' : ''}" data-act="period" data-v="${v}" aria-pressed="${ui.pg.period === v}">${label}</button>`;
  const tot = periodTotals();
  const tile = tileHtml;

  /* peso corporeo */
  const ws = S.weights.slice().sort((a, b) => (a.d < b.d ? -1 : 1));
  let wp = ws.filter(w => inPeriod(w.d));
  if (!wp.length) wp = ws.slice(-1);
  const cur = ws[ws.length - 1] || { d: todayKey(), kg: 0, none: true }, firstP = wp[0] || cur;
  const diff = cur.kg - firstP.kg;
  const wDiff = cur.none ? 'Nessun peso registrato' : wp.length < 2 ? 'Prima rilevazione del periodo' : `${diff > 0 ? '+' : ''}${fmtN(diff)} kg dal ${fmtShort(firstP.d)}`;
  const weightCard = `<section class="card"><h2>Peso corporeo</h2>
      <p class="big">${cur.none ? '—' : fmtN(cur.kg)}<small>${cur.none ? '' : ' kg'}</small></p>
      <p class="sub tight">${wDiff}</p>
      ${weightChart(wp)}
      ${weightForm(cur)}
    </section>`;

  /* esercizio */
  const tr = trackables();
  if (!tr.some(t => t.key === ui.pg.key)) {
    const days = trainedDays();
    let pick = null;
    if (days.length) { const rec = S.days[days[days.length - 1]]; pick = Object.keys(rec.sets).find(key => doneSets(rec, key).length); }
    ui.pg.key = pick || (tr[0] && tr[0].key) || null;
  }
  let exCard = '';
  if (ui.pg.key) {
    const hist = history(ui.pg.key).filter(h => inPeriod(h.d));
    const allHist = history(ui.pg.key);
    const hasKg = allHist.some(h => h.sets.some(s => s.kg));
    const metric = (!hasKg && ['kg', 'e1rm', 'vol'].includes(ui.pg.metric)) ? 'reps' : ui.pg.metric;
    const M = METRICS[metric];
    const pts = hist.map(h => ({ d: h.d, y: metricValue(metric, stats(h.sets)), tip: setsText(h.sets) }))
      .filter(p => (['kg', 'e1rm', 'vol'].includes(metric) ? p.y > 0 : true));
    const opts = D.groups.map(g => {
      const items = tr.filter(t => t.group === g[0]);
      return items.length ? `<optgroup label="${esc(g[1])}">${items.map(t => `<option value="${esc(t.key)}"${t.key === ui.pg.key ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>` : '';
    }).join('');
    const mchips = Object.keys(METRICS).map(m => `<button class="chip${m === metric ? ' on' : ''}" data-act="metric" data-v="${m}" aria-pressed="${m === metric}">${METRICS[m].label}</button>`).join('');
    const fv = v => `${VZ.fmt(v)} ${M.unit}`;
    let tiles = '';
    if (pts.length) {
      const best = Math.max(...pts.map(p => p.y)), last = pts[pts.length - 1].y;
      const delta = pts.length > 1 ? last - pts[0].y : null;
      tiles = `<div class="tiles">${tile('Migliore', VZ.fmt(best), M.unit)}${tile('Ultimo', VZ.fmt(last), M.unit)}${tile('Variazione', delta == null ? '—' : `${delta > 0 ? '+' : ''}${VZ.fmt(Math.round(delta * 100) / 100)}`, delta == null ? '' : M.unit)}</div>`;
    }
    exCard = `<section class="card"><h2>Esercizio</h2>
      <select class="pick" data-chg="pgkey" aria-label="Esercizio">${opts}</select>
      <div class="metrics" role="group" aria-label="Cosa mostrare">${mchips}</div>
      ${pts.length
        ? `${tiles}${VZ.line({ label: M.label, unit: M.unit, integer: M.integer, fmtV: fv, points: pts, mark: 'max' })}
           ${pts.length < 2 ? '<p class="sub tight">Dopo il prossimo allenamento compare l\'andamento.</p>' : ''}`
        : `<p class="empty">Nessuna serie completata per questo esercizio ${periodText()}.</p>`}
    </section>`;
  }

  /* gruppi muscolari */
  const gmap = {};
  tr.forEach(t => { (gmap[t.group] ||= { sets: 0, vol: 0, keys: new Set(), has: true }); });
  trainedDays().filter(inPeriod).forEach(k => {
    const rec = S.days[k];
    Object.keys(rec.sets).forEach(key => {
      const t = tr.find(x => x.key === key);
      const g = t ? t.group : (rec.grp?.[key] || 'altro');
      const st = stats(doneSets(rec, key));
      if (!st.sets) return;
      const o = (gmap[g] ||= { sets: 0, vol: 0, keys: new Set() });
      o.sets += st.sets; o.vol += st.vol; o.keys.add(key);
    });
  });
  const mgMetric = ui.pg.mg;
  const items = D.groups.map(g => ({ id: g[0], label: g[1], o: gmap[g[0]] })).filter(x => x.o && (x.o.sets > 0 || x.id !== 'altro'))
    .map(x => {
      const value = mgMetric === 'vol' ? Math.round(x.o.vol) : x.o.sets;
      const f = mgMetric === 'vol' ? `${fmtInt(x.o.vol)} kg` : String(x.o.sets);
      const tip = mgMetric === 'vol'
        ? `${x.o.sets} serie, ${x.o.keys.size} ${x.o.keys.size === 1 ? 'esercizio' : 'esercizi'}`
        : `${fmtInt(x.o.vol)} kg sollevati, ${x.o.keys.size} ${x.o.keys.size === 1 ? 'esercizio' : 'esercizi'}`;
      return { label: x.label, value, f, tip };
    })
    .sort((a, b) => b.value - a.value);
  const totalMg = items.reduce((a, i) => a + i.value, 0);
  const mgSeg = (v, label) => `<button class="${mgMetric === v ? 'on' : ''}" data-act="mgmetric" data-v="${v}" aria-pressed="${mgMetric === v}">${label}</button>`;
  const muscleCard = `<section class="card"><h2>Gruppi muscolari</h2>
      <div class="seg small" role="group" aria-label="Cosa contare">${mgSeg('sets', 'Serie')}${mgSeg('vol', 'Volume')}</div>
      ${totalMg
        ? VZ.bars({ label: mgMetric === 'vol' ? 'Volume (kg)' : 'Serie', summary: `Totale ${mgMetric === 'vol' ? fmtInt(totalMg) + ' kg' : totalMg + ' serie'} ${periodText()}. Tocca una barra per il dettaglio.`, items })
        : `<p class="empty">Nessuna serie completata ${periodText()}.</p>`}
      <p class="sub tight">Ogni esercizio conta per il suo gruppo principale, che puoi cambiare in Scheda.</p>
    </section>`;

  /* volume per allenamento */
  const sessDays = trainedDays().filter(inPeriod);
  const volPts = sessDays.map(k => {
    const rec = S.days[k];
    let vol = 0, sets = 0;
    Object.keys(rec.sets).forEach(key => { const st = stats(doneSets(rec, key)); vol += st.vol; sets += st.sets; });
    const w = wOf(rec);
    return { d: k, vol, sets, tip: `${w ? w.name : 'Allenamento'}, ${sets} serie` };
  });
  const useVol = volPts.some(p => p.vol > 0);
  const volCard = `<section class="card"><h2>${useVol ? 'Volume per allenamento' : 'Serie per allenamento'}</h2>
      ${volPts.length
        ? VZ.line({ label: useVol ? 'Volume' : 'Serie', unit: useVol ? 'kg' : 'serie', integer: !useVol, points: volPts.map(p => ({ d: p.d, y: useVol ? Math.round(p.vol) : p.sets, tip: p.tip })) })
        : `<p class="empty">Nessun allenamento ${periodText()}.</p>`}
      ${useVol ? '<p class="sub tight">Chili sollevati in totale: serie × ripetizioni × kg.</p>' : ''}
    </section>`;

  return `<div class="filters" role="group" aria-label="Periodo">${per('7', '7 giorni')}${per('30', '30 giorni')}${per('all', 'Sempre')}</div>
    <div class="tiles">${tile('Allenamenti', tot.days)}${tile('Serie', tot.sets)}${tile('Volume', fmtInt(tot.vol), 'kg')}</div>
    ${weightCard}${exCard}${recordsCard()}${muscleCard}${volCard}${adherenceCard()}`;
}

function renderRegistro() {
  const days = trainedDays().reverse().slice(0, 40);
  if (!days.length) return '<p class="empty">Quando completi delle serie compaiono qui.</p>';
  return `<section class="card" style="padding-top:4px">${days.map(k => {
    const rec = S.days[k];
    const w = wOf(rec);
    let sets = 0, vol = 0;
    const lines = Object.keys(rec.sets).map(key => {
      const ds = doneSets(rec, key);
      if (!ds.length) return '';
      const st = stats(ds); sets += st.sets; vol += st.vol;
      return `<li>${esc(rec.names?.[key] || key)}<span>${esc(setsText(ds))}</span>${rec.exnote && rec.exnote[key] ? `<small class="exn">Nota: ${esc(rec.exnote[key])}</small>` : ''}</li>`;
    }).join('');
    return `<details class="sess"><summary><b>${esc(fmtShortWd(k))}</b><span>${esc(w ? w.name : 'Allenamento')}</span><span class="r">${sets} serie, ${fmtInt(vol)} kg</span></summary><ul>${lines}</ul>${rec.note ? `<p class="note">${esc(rec.note)}</p>` : ''}</details>`;
  }).join('')}</section>`;
}


/* ---------- disegno ---------- */
const screens = { oggi: renderOggi, scheda: renderScheda, dieta: renderDieta, spesa: renderSpesa, storico: renderStorico };
let renderedDay = todayKey();

function render(keep) {
  const y = window.scrollY || 0;
  const boot = $('#boot');
  if (boot) { boot.classList.add('gone'); setTimeout(() => boot.remove(), 400); }
  renderedDay = todayKey();
  document.body.className = document.body.className.replace(/\b(theme|dens|shape)-\S+/g, '').trim();
  document.body.classList.add(`theme-${S.settings.theme}`, `dens-${S.settings.look.dens}`, `shape-${S.settings.look.shape}`);
  if (!S.settings.welcomed || ui.tour) {
    $('#app').innerHTML = renderWelcome();
    document.body.dataset.view = 'welcome';
    try { window.scrollTo(0, 0); } catch (e) { /* niente */ }
    return;
  }
  $('#app').innerHTML = screens[ui.tab]();
  document.body.dataset.view = ui.tab === 'oggi' ? (ui.focus && ui.view === 'workout' ? 'focus' : ui.view) : ui.tab;
  $$('.tabbar button').forEach(b => { b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'); b.hidden = !!S.settings.hide[b.dataset.tab] && b.dataset.tab !== ui.tab; });
  const nt = $$('.tabbar button').filter(b => !b.hidden).length; $('.tabbar').style.gridTemplateColumns = `repeat(${nt}, minmax(0, 1fr))`;
  try { window.scrollTo(0, keep ? y : 0); } catch (e) { /* ambienti senza scroll */ }
  keepAwake(ui.tab === 'oggi' && ui.view === 'workout');
}

function updateProgress() {
  const k = todayKey(), w = workoutFor(k), pr = workoutProgress(k, w);
  const sc = $('[data-score]');
  if (sc) sc.innerHTML = `<strong>${pr.done}</strong><span>/${pr.total} serie</span>`;
  const mt = $('[data-meta]');
  if (mt) mt.textContent = metaText(pr, nextSet(k, w));
}

function go(view) {
  if (view !== 'home' && ui.view === 'home') { try { history.pushState({ v: view }, ''); } catch (e) { /* non disponibile */ } }
  ui.view = view;
  render(false);
}
window.addEventListener('popstate', () => { if (ui.tab === 'oggi' && ui.view !== 'home') { ui.view = 'home'; ui.focus = null; render(false); } });

let toastTimer;
function toast(msg, action) {
  const t = $('#toast');
  t.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tact'; b.textContent = action; b.dataset.act = 'undo';
    t.appendChild(b);
  }
  t.classList.toggle('act', !!action);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 6500 : 2600);
}

/* ---------- timer di recupero ---------- */
let timer = null;
function startTimer(sec) { timer = { end: Date.now() + sec * 1000, total: sec, buzzed: false, doneAt: 0 }; drawTimer(); }
function drawTimer() {
  const el = $('#timer');
  if (!timer) {
    el.hidden = true;
    if (ui.focus === 'rest' && ui.tab === 'oggi') { ui.focus = 'set'; render(false); }
    return;
  }
  const msLeft = timer.end - Date.now();
  const left = Math.ceil(msLeft / 1000);
  if (left <= 0) {
    if (!timer.buzzed) { timer.buzzed = true; timer.doneAt = Date.now(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); if (S.settings.sound) beep(); }
    if (Date.now() - timer.doneAt > 5000 && ui.focus !== 'rest') { timer = null; el.hidden = true; return; }
  }
  const shown = Math.max(left, 0);
  el.hidden = !(ui.tab === 'oggi' && ui.view === 'workout' && !ui.focus);   // il timer si vede solo durante l'allenamento
  $('.t-num', el).textContent = `${Math.floor(shown / 60)}:${pad(shown % 60)}`;
  $('.t-lab', el).textContent = left <= 0 ? 'Prossima serie' : 'Recupero';
  $('.bar', el).style.width = `${Math.max(0, Math.min(100, msLeft / (timer.total * 1000) * 100))}%`;
  if (ui.focus === 'rest') drawFocusRest(msLeft, left);
}
setInterval(drawTimer, 250);

/* ---------- suono di fine recupero (Web Audio, nessun file) ---------- */
let actx = null;
function audioCtx() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!actx) actx = new AC();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  } catch (e) { return null; }
}
function beep() {
  const c = audioCtx();
  if (!c) return;
  const t0 = c.currentTime + 0.02;
  [[880, 0], [880, 0.28], [1175, 0.56]].forEach(([f, at]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.22);
    o.connect(g); g.connect(c.destination);
    o.start(t0 + at); o.stop(t0 + at + 0.25);
  });
}
/* i browser permettono l'audio solo dopo un tocco: lo sblocco al primo */
document.addEventListener('pointerdown', () => { if (S.settings.sound) audioCtx(); }, { once: true, capture: true });

/* ---------- schermo acceso durante l'allenamento ---------- */
let wake = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) {
      if (!wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
    } else if (wake) { await wake.release(); wake = null; }
  } catch (e) { /* non supportato */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (todayKey() !== renderedDay) { render(false); askDay(); askBackup(); }
  else keepAwake(ui.tab === 'oggi' && ui.view === 'workout');
});

/* ---------- azioni (click) ---------- */
const A = {
  tab(el) {
    const t = el.dataset.tab;
    ui.focus = null;
    if (t === 'oggi' && ui.tab === 'oggi') ui.view = 'home';
    ui.tab = t;
    render(false);
  },
  home() {
    ui.view = 'home'; ui.focus = null;
    render(false);
    try { if (history.state && history.state.v) history.back(); } catch (e) { /* niente */ }
  },
  open(el) { if (el.dataset.rest) return toast('Oggi è riposo. Per allenarti scegli "Allenamento" qui sopra.'); go(el.dataset.v); },
  type(el) { const d = dayRec(todayKey()); d.type = el.dataset.v; save(); render(true); },
  wid(el) { dayRec(todayKey()).wid = el.dataset.id; save(); render(true); },
  variant(el) { dayRec(todayKey()).variant[el.dataset.ex] = el.dataset.v; save(); render(true); },
  dview(el) { ui.dietView = el.dataset.v; render(true); },

  plate(el) {
    const k = todayKey(), row = el.closest('.set-row'), ex = findEx(el.closest('.exercise').dataset.ex), i = +row.dataset.i;
    const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v);
    const r = ensureSet(k, ex, v, key, p, i);
    applyLoad(r, $('.kg', row) ? $('.kg', row).value : '', ex, k);
    r.reps = num($('.reps', row).value);
    r.done = !r.done;
    el.classList.toggle('done', r.done);
    el.setAttribute('aria-pressed', String(r.done));
    if (r.done) {
      const dd = dayRec(k), now = Date.now();
      if (!dd.t0) dd.t0 = now;
      dd.t1 = now;
      startTimer(restFor(ex));
      const best = bestKg(key, k, i);
      if (bwMode(ex) !== 'bw' && r.kg && best.prev > 0 && r.kg > best.prev && r.kg > best.cur) toast(`Nuovo massimo: ${fmtN(r.kg)} kg su ${p.name}`);
    }
    save();
    updateProgress();
  },
  addset(el) {
    const k = todayKey(), ex = findEx(el.closest('.exercise').dataset.ex);
    const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v);
    const d = dayRec(k); d.wid = workoutFor(k).id; d.type = 'train';
    d.count[key] = rowCount(k, key, p) + 1;
    save(); render(true);
  },
  rmset(el) {
    const k = todayKey(), ex = findEx(el.closest('.exercise').dataset.ex);
    const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v);
    snapUndo();
    const d = dayRec(k); d.wid = workoutFor(k).id; d.type = 'train';
    const n = Math.max(1, rowCount(k, key, p) - 1);
    d.count[key] = n;
    if (d.sets[key]) d.sets[key].length = Math.min(d.sets[key].length, n);
    save(); render(true); toast('Serie tolta', 'Annulla');
  },
  meal(el) {
    const d = dayRec(todayKey()), id = el.dataset.id;
    d.meals[id] = !d.meals[id];
    if (d.meals[id] && d.flags[id] === 'skip') delete d.flags[id];
    if (!d.meals[id] && d.flags[id] === 'slip') { delete d.flags[id]; delete d.slip[id]; }
    save(); render(true);
  },
  mflag(el) {
    const d = dayRec(todayKey()), id = el.dataset.id, v = el.dataset.v === 'slip' ? 'slip' : 'skip';
    if (d.flags[id] === v) { delete d.flags[id]; delete d.slip[id]; }
    else {
      d.flags[id] = v;
      if (v === 'skip') { d.meals[id] = false; delete d.slip[id]; } else d.meals[id] = true;
    }
    save(); render(true);
  },
  creatina() { const d = dayRec(todayKey()); d.quick.creatina = !d.quick.creatina; save(); render(true); },

  wk(el) {
    const i = +el.dataset.i, order = ['train', 'rest', 'off'];
    S.week[i] = order[(order.indexOf(S.week[i]) + 1) % 3];
    save(); render(true);
  },
  bought(el) { S.shop.bought[el.dataset.id] = !S.shop.bought[el.dataset.id]; save(); render(true); },
  have(el) { S.shop.have[el.dataset.id] = !S.shop.have[el.dataset.id]; save(); render(true); },
  clearbought() { S.shop.bought = {}; save(); render(true); },
  settheme(el) { S.settings.theme = THEME_IDS.includes(el.dataset.v) ? el.dataset.v : 'apple'; save(); render(true); },
  focus() { ui.focus = timer ? 'rest' : 'set'; render(false); },
  fclose() { ui.focus = null; render(true); },
  finish() { ui.focus = 'summary'; render(false); },
  fsave() { ui.focus = null; ui.view = 'home'; render(false); },
  feel(el) { const d = dayRec(todayKey()); d.feel = d.feel === el.dataset.v ? null : el.dataset.v; save(); render(true); },
  fstep(el) {
    const t = el.dataset.t, inp = $(t === 'kg' ? '#f-kg' : '#f-reps');
    if (!inp) return;
    const k = todayKey(), nx = nextSet(k, workoutFor(k));
    const step = t === 'reps' ? 1 : (nx && bwMode(nx.ex) === 'add' ? 1 : 2.5);
    const cur = num(inp.value) ?? 0;
    inp.value = fmtN(Math.max(0, Math.round((cur + step * +el.dataset.d) * 100) / 100));
    I.fset();
  },
  fdone() {
    const k = todayKey(), w = workoutFor(k), nx = nextSet(k, w);
    if (!nx) { ui.focus = 'summary'; return render(false); }
    const r = ensureSet(k, nx.ex, nx.v, nx.key, nx.p, nx.i);
    applyLoad(r, $('#f-kg') ? $('#f-kg').value : '', nx.ex, k);
    r.reps = num($('#f-reps').value);
    r.done = true;
    const dd = dayRec(k), now = Date.now();
    if (!dd.t0) dd.t0 = now;
    dd.t1 = now;
    const best = bestKg(nx.key, k, nx.i);
    if (bwMode(nx.ex) !== 'bw' && r.kg && best.prev > 0 && r.kg > best.prev && r.kg > best.cur) toast(`Nuovo massimo: ${fmtN(r.kg)} kg su ${nx.name}`);
    ui.fLast = setsText([r]);
    save();
    const nx2 = nextSet(k, w);
    if (nx2 && ssMid(w, nx.ex, nx2.ex)) { timer = null; ui.focus = 'set'; }
    else if (nx2) { startTimer(restFor(nx.ex)); ui.focus = 'rest'; } else { timer = null; ui.focus = 'summary'; }
    render(false);
  },
  fskip() { timer = null; ui.focus = 'set'; render(false); },
  calnav(el) {
    const [Y, M] = (ui.calM || todayKey().slice(0, 7)).split('-').map(Number);
    const d = new Date(Y, M - 1 + +el.dataset.d, 1);
    const ym = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    if (ym > todayKey().slice(0, 7)) return;
    ui.calM = ym; ui.calSel = null; render(true);
  },
  calday(el) { ui.calSel = el.dataset.k; render(true); },
  beeptest() { beep(); toast('Se non senti nulla, controlla il volume e il tasto silenzioso'); },
  admetric(el) { ui.pg.ad = el.dataset.v; render(true); },
  copysummary() { copyText(controlloTesto(), 'Riepilogo copiato'); },
  msave() {
    const d0 = $('#m-date').value;
    const d = /^\d{4}-\d{2}-\d{2}$/.test(d0) ? d0 : todayKey();
    const vals = {};
    for (const [id] of MEASURES) {
      const v = num($('#m-' + id).value);
      if (v == null) continue;
      if (v < 10 || v > 250) return toast('Controlla i valori: sono in centimetri');
      vals[id] = v;
    }
    if (!Object.keys(vals).length) return toast('Inserisci almeno una misura');
    let e = S.measures.find(m => m.d === d);
    if (!e) { e = { d }; S.measures.push(e); }
    Object.assign(e, vals);
    S.measures.sort((a, b) => (a.d < b.d ? -1 : 1));
    save(); render(true); toast('Misure salvate');
  },
  mdel(el) {
    if (!confirm('Eliminare le misure di questa data?')) return;
    S.measures = S.measures.filter(m => m.d !== el.dataset.d);
    save(); render(true);
  },
  csv(el) {
    const files = { serie: ['palestra-serie', csvSets], corpo: ['palestra-peso-misure', csvBody], pasti: ['palestra-pasti', csvMeals], dispensa: ['palestra-dispensa', csvPantry] };
    const f = files[el.dataset.v];
    if (!f) return;
    const out = f[1]();
    if (!out.rows) return toast("Non c'è ancora nulla da esportare");
    download(`${f[0]}-${todayKey()}.csv`, out.text, 'text/csv;charset=utf-8');
  },
  copy() {
    const lines = ['Lista della spesa'];
    shoppingRows().forEach(c => {
      const items = c.items.filter(i => !S.shop.have[i.fid]);
      if (!items.length) return;
      lines.push('', c.label);
      items.forEach(i => lines.push(`- ${i.name}: ${qtyText(i.t)}`));
    });
    copyText(lines.join('\n'), 'Lista copiata');
  },

  stview(el) { ui.stView = el.dataset.v; render(false); },
  period(el) { ui.pg.period = el.dataset.v; render(true); },
  metric(el) { ui.pg.metric = el.dataset.v; render(true); },
  mgmetric(el) { ui.pg.mg = el.dataset.v; render(true); },
  wsave() {
    const v = num($('#w-in').value);
    if (v == null || v < 20 || v > 300) return toast('Inserisci un peso valido');
    const d = todayKey(), e = S.weights.find(x => x.d === d);
    if (e) e.kg = v; else S.weights.push({ d, kg: v });
    S.weights.sort((a, b) => (a.d < b.d ? -1 : 1));
    save(); render(true); toast('Peso salvato');
  },
  export() {
    if (S.demo) { toast('Esci prima dalla prova guidata'); return; }
    const name = `palestra-backup-${todayKey()}.json`, oldB = [S.settings.lastBackup, S.settings.backupSnooze];
    S.settings.lastBackup = todayKey(); S.settings.backupSnooze = null;
    const text = JSON.stringify(S, null, 1);
    const done = () => { save(); if (ui.tab === 'oggi' || ui.tab === 'storico') render(true); };
    const undone = () => { [S.settings.lastBackup, S.settings.backupSnooze] = oldB; };
    try {
      const f = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f], title: 'Backup Palestra' }).then(() => { done(); toast('Backup salvato'); }).catch(e => { if (!e || e.name !== 'AbortError') { download(name, text, 'application/json'); done(); } else undone(); });
        return;
      }
    } catch (e) { /* si scarica il file */ }
    download(name, text, 'application/json'); done();
  },
  backupnow() { closeAsk(); A.export(); },
  backuplater() { S.settings.backupSnooze = addDays(todayKey(), 3); save(); closeAsk(); },
  dayset(el) {
    const d = dayRec(todayKey());
    d.type = el.dataset.v === 'train' ? 'train' : 'rest';
    S.settings.dayAsked = todayKey(); save(); closeAsk(); render(false);
  },
  dayclose() { S.settings.dayAsked = todayKey(); save(); closeAsk(); },
  reset() {
    if (!confirm('Tornare ai dati di base (scheda, dieta e allenamento del 13/10)? Anche le misure inserite verranno eliminate. Gli altri allenamenti e i pesi registrati verranno eliminati. Non si può annullare.')) return;
    snapUndo(); S = defaults(); S.settings.welcomed = true; save(); render(false); toast('Dati di base ripristinati', 'Annulla');
  },

  addex(el) {
    S.workouts[+el.dataset.w].exercises.push({ id: uid(), name: 'Nuovo esercizio', group: 'altro', sets: 3, reps: 10, kg: null });
    save(); render(true);
  },
  delex(el) {
    const row = el.closest('.erow');
    snapUndo();
    S.workouts[+row.dataset.w].exercises.splice(+row.dataset.e, 1);
    save(); render(true); toast('Esercizio eliminato', 'Annulla');
  },
  addvar(el) {
    const row = el.closest('.erow'), ex = S.workouts[+row.dataset.w].exercises[+row.dataset.e];
    if (!hasVars(ex)) {
      toVariants(S, ex, [{ id: 'v' + uid(), name: ex.name, sets: ex.sets, reps: ex.reps, kg: ex.kg }]);
    }
    const f = ex.variants[0];
    ex.variants.push({ id: 'v' + uid(), name: 'Nuova variante', sets: f.sets, reps: f.reps, kg: f.kg });
    save(); render(true);
  },
  delvar(el) {
    const row = el.closest('.erow'), ex = S.workouts[+row.dataset.w].exercises[+row.dataset.e];
    if (ex.variants.length < 2) return;
    snapUndo();
    ex.variants.splice(+el.closest('.vrow').dataset.vi, 1);
    save(); render(true); toast('Variante eliminata', 'Annulla');
  },

  tadd() { if (timer) { timer.end += 15000; timer.total += 15; timer.buzzed = false; } drawTimer(); },
  tstop() { timer = null; drawTimer(); }
};

/* ---------- azioni (cambio valore) ---------- */
const intOrNull = v => (v === '' ? null : (Math.max(0, parseInt(v, 10) || 0) || null));
const C = {
  choice(el) { S.choices[el.dataset.item] = el.value; save(); render(true); },
  topping(el) { S.toppings[el.dataset.item] = el.value; save(); render(true); },
  pgkey(el) { ui.pg.key = el.value; render(true); },
  rest(el) { S.settings.rest = +el.value; save(); },
  sound(el) { S.settings.sound = el.value === '1'; save(); if (S.settings.sound) beep(); },
  theme(el) {
    S.settings.theme = THEME_IDS.includes(el.value) ? el.value : 'apple';
    save(); render(true);
  },
  ex(el) {
    const row = el.closest('.erow'), ex = S.workouts[+row.dataset.w].exercises[+row.dataset.e];
    const f = el.dataset.f, v = el.value.trim();
    if (f === 'name') ex.name = v || 'Esercizio';
    else if (f === 'note') ex.note = v;
    else if (f === 'group') ex.group = v;
    else if (f === 'ss') { ex.ss = v === '1'; save(); render(true); return; }
    else if (f === 'rest') ex.rest = v ? +v : null;
    else if (f === 'bw') { ex.bw = v === 'bw' || v === 'add' ? v : 'off'; save(); render(true); return; }
    else if (f === 'kg') ex.kg = num(v);
    else ex[f] = intOrNull(v);
    save();
  },
  var(el) {
    const row = el.closest('.erow'), ex = S.workouts[+row.dataset.w].exercises[+row.dataset.e];
    const vr = ex.variants[+el.closest('.vrow').dataset.vi];
    const f = el.dataset.f, v = el.value.trim();
    if (f === 'name') vr.name = v || 'Variante';
    else if (f === 'kg') vr.kg = num(v);
    else vr[f] = intOrNull(v);
    save();
  },
  import(el) {
    const file = el.files && el.files[0];
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const data = JSON.parse(fr.result);
        if (!data || !Array.isArray(data.workouts) || typeof data.days !== 'object') throw new Error('formato');
        snapUndo();
        S = migrate(data); delete S.demo;
        save(); ui.wel = null; render(false); toast('Backup importato', 'Annulla');
      } catch (e) { toast('File non valido'); }
    };
    fr.readAsText(file);
  }
};

/* ---------- azioni (digitazione) ---------- */
const I = {
  set(el) {
    const k = todayKey(), row = el.closest('.set-row'), ex = findEx(el.closest('.exercise').dataset.ex);
    const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v);
    const r = ensureSet(k, ex, v, key, p, +row.dataset.i);
    applyLoad(r, $('.kg', row) ? $('.kg', row).value : '', ex, k);
    r.reps = num($('.reps', row).value);
    save();
  },
  fset() {
    const k = todayKey(), nx = nextSet(k, workoutFor(k));
    if (!nx) return;
    const r = ensureSet(k, nx.ex, nx.v, nx.key, nx.p, nx.i);
    applyLoad(r, $('#f-kg') ? $('#f-kg').value : '', nx.ex, k);
    r.reps = num($('#f-reps').value);
    save();
  },
  fnote(el) {
    const k = todayKey(), nx = nextSet(k, workoutFor(k));
    if (!nx) return;
    const d = dayRec(k);
    if (el.value.trim()) d.exnote[nx.key] = el.value; else delete d.exnote[nx.key];
    save();
  },
  slipnote(el) { dayRec(todayKey()).slip[el.dataset.id] = el.value; save(); },
  exnote(el) {
    const k = todayKey(), ex = findEx(el.closest('.exercise').dataset.ex);
    const key = skey(ex, selVariant(k, ex)), d = dayRec(k);
    if (el.value.trim()) d.exnote[key] = el.value; else delete d.exnote[key];
    save();
  },
  note(el) { dayRec(todayKey()).note = el.value; save(); }
};

document.addEventListener('toggle', e => { const d = e.target; if (d && d.classList && d.classList.contains('erow')) { if (d.open) ui.exOpen[d.dataset.id] = true; else delete ui.exOpen[d.dataset.id]; } }, true);
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && A[el.dataset.act]) A[el.dataset.act](el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (el && C[el.dataset.chg]) C[el.dataset.chg](el, e); });
document.addEventListener('input', e => { const el = e.target.closest('[data-inp]'); if (el && I[el.dataset.inp]) I[el.dataset.inp](el, e); });

/* ---------- finestre all'apertura: tipo di giorno e promemoria del backup ---------- */
let askEl = null, askPrev = null, askKind = null;
function closeAsk() {
  const was = askKind;
  if (was === 'scan') stopScan();
  if (askEl) { askEl.remove(); askEl = null; }
  askKind = null;
  if (askPrev && askPrev.focus) { try { askPrev.focus(); } catch (e) { /* niente */ } }
  askPrev = null;
  if (was === 'day') askBackup();
}
function openAsk(kind, html) {
  askPrev = document.activeElement;
  askKind = kind;
  askEl = document.createElement('div');
  askEl.id = kind === 'day' ? 'dayask' : kind === 'backup' ? 'bkask' : kind + 'ask';
  askEl.className = 'sheet-wrap';
  askEl.innerHTML = html;
  document.body.appendChild(askEl);
  const first = $('.sheet-btns .btn.solid', askEl) || $('.sheet-btns .btn', askEl);
  if (first) first.focus();
}
function askDay() {
  const k = todayKey(), rec = S.days[k];
  if (askEl || !S.settings.welcomed || S.demo || S.settings.dayAsked === k || (rec && (rec.type || hasActivity(rec)))) return;
  const planned = dayType(k);
  const wd = DAYS_FULL[wdIndex(new Date())];
  const btn = (v, label) => `<button class="btn${planned === v ? ' solid' : ''}" data-act="dayset" data-v="${v}">${label}${planned === v ? '<small>previsto</small>' : ''}</button>`;
  openAsk('day', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="dayask-t">
    <h2 id="dayask-t">Oggi è ${esc(wd)}</h2>
    <p class="sub">Nella tua settimana tipo è ${planned === 'train' ? 'un giorno di allenamento' : 'un giorno di riposo'}. Com'è oggi?</p>
    <div class="sheet-btns">${btn('train', 'Allenamento')}${btn('rest', 'Riposo')}</div>
    <button class="lnk" data-act="dayclose">Decido dopo</button>
  </div>`);
}
function askBackup() {
  const due = backupDue();
  if (askEl || !due || !S.settings.welcomed || S.demo) return;
  openAsk('backup', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="bkask-t">
    <h2 id="bkask-t">Salva un backup</h2>
    <p class="sub">${S.settings.lastBackup ? `Non salvi un backup da ${due} giorni.` : `Non hai ancora salvato un backup, e usi la app da ${due} giorni.`} I dati stanno solo su questo telefono.</p>
    <div class="sheet-btns"><button class="btn solid" data-act="backupnow">Salva il backup</button><button class="btn" data-act="backuplater">Più tardi</button></div>
  </div>`);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && askEl) (askKind === 'backup' ? A.backuplater() : askKind === 'day' ? A.dayclose() : closeAsk()); });

/* ================= 1.9 ================= */

/* ---------- annulla ---------- */
let undoSnap = null;
function snapUndo() { try { undoSnap = JSON.stringify(S); } catch (e) { undoSnap = null; } }

/* ---------- calorie e proteine (stima) ---------- */
/* valori medi per 100 g di alimento crudo; servono solo per dividere le calorie e le proteine del giorno tra i pasti */
const NUTR = {
  albume: [48, 10.9], fesa: [100, 22], banane: [89, 1.1], verdure: [20, 2], piselli: [80, 5], avena: [375, 13],
  basmati: [350, 8], integrale: [350, 7.5], riso: [350, 7], olio: [884, 0], passata: [30, 1.5], tonno: [110, 25],
  panino: [280, 9], pollo: [110, 23], tacchino: [105, 23.5], lonza: [135, 21], cosce: [115, 20], coniglio: [135, 21],
  manzo: [130, 21], hamburger: [200, 17], merluzzo: [80, 18], spigola: [97, 18], orata: [100, 19], spada: [120, 19],
  tonnofresco: [145, 24], cernia: [90, 19], capone: [90, 18], dentice: [100, 19], calamari: [90, 16], polpo: [82, 15]
};
function mealNutrition(type) {
  const dd = D.diet[type], raw = {};
  let tk = 0, tp = 0;
  dd.meals.forEach(m => {
    let k = 0, p = 0;
    m.items.forEach(it => { const n = NUTR[itemFood(it)] || [0, 0]; k += n[0] * it.g / 100; p += n[1] * it.g / 100; });
    raw[m.id] = { k, p }; tk += k; tp += p;
  });
  const goalP = parseFloat(String(dd.p)) || 0;
  const fk = tk ? dd.kcal / tk : 0, fp = tp ? goalP / tp : 0;
  const out = {};
  Object.keys(raw).forEach(id => { out[id] = { kcal: raw[id].k * fk, p: raw[id].p * fp }; });
  return { meals: out, kcal: dd.kcal, p: goalP };
}
function eatenNutrition(rec, type) {
  const n = mealNutrition(type);
  let kcal = 0, p = 0;
  Object.keys(n.meals).forEach(id => { if (rec && rec.meals && rec.meals[id]) { kcal += n.meals[id].kcal; p += n.meals[id].p; } });
  return { kcal, p, goalK: n.kcal, goalP: n.p };
}
function nutritionText(rec, type) {
  const e = eatenNutrition(rec, type);
  return `${fmtInt(e.kcal)} di ${fmtInt(e.goalK)} kcal, ${fmtInt(e.p)} di ${fmtInt(e.goalP)} g di proteine`;
}

/* ---------- stato vuoto e benvenuto ---------- */
const EXAMPLE_WORKOUTS = () => [{
  id: 'w' + uid(), name: 'Giorno 1',
  exercises: [
    { id: uid(), name: 'Panca piana', group: 'petto', sets: 4, reps: 10, kg: 20 },
    { id: uid(), name: 'Lat machine', group: 'dorso', sets: 3, reps: 12, kg: 35 },
    { id: uid(), name: 'Squat', group: 'gambe', sets: 3, reps: 10, kg: 30 }
  ]
}];
function blankState() {
  return migrate({
    settings: { welcomed: true, theme: S.settings.theme, sound: S.settings.sound, rest: S.settings.rest },
    workouts: [{ id: 'w' + uid(), name: 'Giorno 1', exercises: [] }],
    weights: [], days: {}, measures: []
  });
}
const welNew = () => ({ step: 0, kg: '', h: '', days: WEEK_DEFAULT.map((t, i) => (t === 'train' ? i : -1)).filter(i => i >= 0), plan: 'blank', tour: false });
function welDots(n) { return `<div class="wdots" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`; }
function renderWelcome() {
  const w = ui.wel || (ui.wel = welNew());
  const days = ['L', 'M', 'M', 'G', 'V', 'S', 'D'], dn = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
  const st = w.step;
  let body = '';
  if (st === 0) {
    body = `<h1>Palestra</h1><p class="sub">Scheda, dieta e progressi, tutto sul tuo telefono. Come vuoi iniziare?</p>
      <div class="wopts">
        <button class="wopt main" data-act="welnew"><b>Sono nuovo</b><span>Ti guido in 4 passi, ci vuole un minuto</span></button>
        <button class="wopt" data-act="welimp"><b>Ho già usato l'app</b><span>Importa il file di backup e riparti da dove eri</span></button>
        <button class="wopt" data-act="welskip"><b>Salta</b><span>Parti da zero: nessun dato, nessun esempio</span></button>
      </div><p class="sub wnote">I dati restano su questo telefono.</p>`;
  } else if (st === 'import') {
    body = `<h2>Importa il backup</h2><p class="sub">Scegli il file .json che avevi esportato da Storico, Dati. Viene letto sul telefono, non viene caricato online.</p>
      <label class="btn solid wide wfile">Scegli il file di backup<input type="file" accept="application/json,.json" data-chg="import" hidden></label>
      <button class="lnk" data-act="welback">Indietro</button>`;
  } else if (st === 1) {
    body = `${welDots(1)}<h2>Due dati per iniziare</h2><p class="sub">Servono per il peso corporeo e gli esercizi a corpo libero. Si cambiano quando vuoi.</p>
      <section class="card wform"><label class="wlab">Peso corporeo (kg)<input data-inp="welkg" inputmode="decimal" placeholder="es. 70,5" value="${esc(w.kg)}"></label>
      <label class="wlab">Altezza (cm), facoltativa<input data-inp="welh" inputmode="numeric" placeholder="es. 178" value="${esc(w.h)}"></label></section>
      <div class="wgrow"></div><button class="btn solid wide" data-act="welnext">Avanti</button><button class="lnk" data-act="welnext">Salta questo passo</button>`;
  } else if (st === 2) {
    body = `${welDots(2)}<h2>Quando ti alleni?</h2><p class="sub">La dieta cambia nei giorni di allenamento e in quelli di riposo.</p>
      <section class="card"><div class="wdays" role="group" aria-label="Giorni di allenamento">${days.map((d, i) => `<button class="${w.days.includes(i) ? 'on' : ''}" data-act="weldays" data-i="${i}" aria-pressed="${w.days.includes(i)}" aria-label="${dn[i]}">${d}</button>`).join('')}</div>
      <p class="sub tight">Ogni mattina l'app ti chiede se oggi ti alleni davvero.</p></section>
      <section class="card"><label class="wlab">Scheda di partenza<select data-chg="welplan"><option value="blank"${w.plan === 'blank' ? ' selected' : ''}>Vuota, la creo io</option><option value="example"${w.plan === 'example' ? ' selected' : ''}>Esempio da modificare</option></select></label></section>
      <div class="wgrow"></div><button class="btn solid wide" data-act="welnext">Avanti</button><button class="lnk" data-act="welback">Indietro</button>`;
  } else if (st === 3) {
    body = `${welDots(3)}<h2>Allenarsi, serie per serie</h2><p class="sub">Tocca "Modalità serie": vedi un esercizio alla volta, regoli peso e ripetizioni con − e +, poi "Serie fatta". Il recupero parte da solo.</p>
      <section class="card wdemo"><b>Serie 1 di 4</b><div class="wbig">20 <small>kg</small></div><div class="wbig">10 <small>rip</small></div></section>
      <div class="wgrow"></div><button class="btn solid wide" data-act="welnext">Avanti</button><button class="lnk" data-act="welback">Indietro</button>`;
  } else {
    body = `${welDots(4)}<h2>Dieta e Diario</h2><p class="sub">Nella Dieta spunti i pasti e segni sgarri o pasti saltati. La lista della spesa si crea da sola. Nel Diario vedi il calendario del mese e come sei andato.</p>
      <section class="card"><p>Pasto seguito, sgarro o saltato</p><p>Spesa generata dalla dieta</p><p>Calendario e riepilogo di ogni seduta</p></section>
      <div class="wgrow"></div>
      ${w.tour ? '<button class="btn solid wide" data-act="weldone">Chiudi il tutorial</button>'
      : '<button class="btn solid wide" data-act="weldone">Inizia</button><button class="btn wide" data-act="weldemo">Prova subito con dati di esempio</button><p class="sub wnote">La prova non finisce nello storico: un tocco e torni com\'eri.</p>'}`;
  }
  return `<div class="welcome">${body}</div>`;
}
function welApply() {
  const w = ui.wel || welNew();
  S = blankState();
  S.week = [0, 1, 2, 3, 4, 5, 6].map(i => (w.days.includes(i) ? 'train' : 'rest'));
  const kg = num(w.kg);
  if (kg != null && kg >= 20 && kg <= 300) S.weights.push({ d: todayKey(), kg });
  const h = num(w.h);
  if (h != null && h >= 100 && h <= 250) S.settings.height = h;
  if (w.plan === 'example') S.workouts = EXAMPLE_WORKOUTS();
  S.settings.dayAsked = todayKey();
  S.settings.welcomed = true;
  S = migrate(S);
}
function demoStart() {
  const snap = JSON.stringify(S);
  const t = todayKey(), prev = addDays(t, -3);
  S.workouts = EXAMPLE_WORKOUTS();
  const w = S.workouts[0];
  S.weights = [{ d: addDays(t, -10), kg: 70.5 }, { d: t, kg: 70.2 }];
  S.days = {};
  const rec = dayRec(prev);
  rec.type = 'train'; rec.wid = w.id;
  w.exercises.forEach(ex => {
    rec.names[ex.id] = ex.name; rec.grp[ex.id] = ex.group;
    rec.sets[ex.id] = Array.from({ length: ex.sets }, () => ({ kg: ex.kg, reps: ex.reps, done: true }));
  });
  dayRec(t).type = 'train';
  S.settings.dayAsked = t;
  S.settings.welcomed = true;
  S.demo = { snap };
}
function demoBanner() {
  return S.demo ? `<div class="demo"><span>Prova guidata: questi dati di esempio non restano nello storico.</span><button data-act="demoexit">Esci dalla prova</button></div>` : '';
}

/* ---------- modifica dei giorni passati ---------- */
function nameForKey(rec, key) {
  if (rec.names && rec.names[key]) return rec.names[key];
  const [id, vid] = key.split('~');
  for (const w of S.workouts) for (const ex of w.exercises) if (ex.id === id) {
    const v = (ex.variants || []).find(x => x.id === vid);
    return v ? v.name : ex.name;
  }
  return key;
}
function renderEditDay() {
  const k = ui.editK, rec = S.days[k];
  const title = fromKey(k).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const back = `<button class="back" data-act="stview" data-v="allenamenti" aria-label="Torna al Diario">${svg(ICON.back)}</button>`;
  if (!rec) return `<div class="subhead">${back}<h1 class="date">${esc(title)}</h1></div><p class="sub">Nessun dato per questo giorno.</p>`;
  const keys = Object.keys(rec.sets || {}).filter(key => (rec.sets[key] || []).some(Boolean));
  const blocks = keys.map(key => {
    const arr = rec.sets[key];
    const rows = arr.map((r, i) => {
      if (!r) return '';
      const bw = r.bw != null;
      const val = bw ? r.add : r.kg;
      return `<div class="edrow" data-key="${esc(key)}" data-i="${i}">
        <span class="edn">Serie ${i + 1}</span>
        <label><span>${bw ? 'Zavorra' : 'Kg'}</span><input data-inp="edset" data-f="${bw ? 'add' : 'kg'}" inputmode="decimal" value="${val == null ? '' : fmtN(val)}"></label>
        <label><span>Rip</span><input data-inp="edset" data-f="reps" inputmode="numeric" value="${r.reps == null ? '' : r.reps}"></label>
        <button class="mini-toggle${r.done ? ' on' : ''}" data-act="eddone" aria-pressed="${!!r.done}" aria-label="Serie ${i + 1} fatta">Fatta</button>
        <button class="lnk danger" data-act="edrm" aria-label="Elimina la serie ${i + 1}">Elimina</button>
      </div>`;
    }).join('');
    return `<section class="card"><h2>${esc(nameForKey(rec, key))}</h2>${rows}
      <button class="btn" data-act="edadd" data-key="${esc(key)}">Aggiungi serie</button></section>`;
  }).join('');
  const meals = D.diet[dayType(k)].meals;
  return `<div class="subhead">${back}<h1 class="date">${esc(title)}</h1></div>
    <p class="sub">Correggi pesi e ripetizioni di questa seduta. Le modifiche si salvano da sole.</p>
    ${blocks || '<p class="sub">Questa seduta non ha serie registrate.</p>'}
    <div class="btns"><button class="btn danger wide" data-act="eddel">Elimina questa seduta</button></div>`;
}
const MEAL_CYCLE = ['', 'done', 'skip', 'slip'];
function setMealState(rec, id, st) {
  rec.flags ||= {}; rec.meals ||= {}; rec.slip ||= {};
  delete rec.flags[id];
  if (st === 'done') rec.meals[id] = true;
  else if (st === 'skip') { rec.flags[id] = 'skip'; rec.meals[id] = false; }
  else if (st === 'slip') { rec.flags[id] = 'slip'; rec.meals[id] = true; }
  else { rec.meals[id] = false; }
  if (st !== 'slip') delete rec.slip[id];
}
function mealState(rec, id) {
  const fl = rec && rec.flags && rec.flags[id];
  if (fl === 'skip' || fl === 'slip') return fl;
  return rec && rec.meals && rec.meals[id] ? 'done' : '';
}
function calMealsHtml(sel, t) {
  if (sel > t) return '';
  const rec = S.days[sel], ml = D.diet[dayType(sel)].meals;
  const lab = { '': 'Non fatto', done: 'Fatto', skip: 'Saltato', slip: 'Sgarro' };
  return `<div class="calmeals" role="group" aria-label="Pasti del giorno">${ml.map(m => {
    const s = mealState(rec, m.id);
    return `<button class="cm ${s}" data-act="calmeal" data-k="${sel}" data-id="${m.id}" aria-label="${esc(shortMeal(m))}: ${lab[s]}. Tocca per cambiare"><span>${esc(shortMeal(m))}</span><small>${lab[s]}</small></button>`;
  }).join('')}</div>`;
}

/* ---------- avviso di nuova versione ---------- */
let swWaiting = null;
function showUpdate() {
  if ($('#upd')) return;
  const d = document.createElement('div');
  d.id = 'upd'; d.setAttribute('role', 'status');
  d.innerHTML = '<span>Nuova versione disponibile</span><button data-act="updnow">Aggiorna</button><button class="x" data-act="updlater" aria-label="Più tardi">×</button>';
  document.body.appendChild(d);
}
function watchUpdates(reg) {
  const check = w => { if (w && navigator.serviceWorker.controller) { swWaiting = w; showUpdate(); } };
  if (reg.waiting) check(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' || w.state === 'activated') check(w); });
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || !updating) return; reloaded = true; location.reload(); });
}
let updating = false;

/* ---------- spazio usato ---------- */
function dataSizeText() {
  let b = 0;
  try { b = (localStorage.getItem(KEY) || '').length * 2; } catch (e) { /* niente */ }
  const kb = Math.round(b / 1024);
  return { kb, warn: b > 3.5 * 1024 * 1024, text: kb >= 1024 ? `${(kb / 1024).toFixed(1).replace('.', ',')} MB` : `${kb} KB` };
}

/* ---------- azioni 1.9 ---------- */
Object.assign(A, {
  welnew() { ui.wel = welNew(); ui.wel.step = 1; render(false); },
  welimp() { ui.wel = ui.wel || welNew(); ui.wel.step = 'import'; render(false); },
  welback() { const w = ui.wel; w.step = w.step === 'import' || w.step === 1 ? 0 : w.step - 1; render(false); },
  welnext() { ui.wel.step++; render(false); },
  weldays(el) { const w = ui.wel, i = +el.dataset.i; w.days = w.days.includes(i) ? w.days.filter(x => x !== i) : [...w.days, i].sort(); render(true); },
  welskip() { S = blankState(); S.settings.dayAsked = todayKey(); save(); ui.wel = null; render(false); },
  weldone() {
    if (ui.wel && ui.wel.tour) { ui.tour = false; ui.wel = null; render(false); return; }
    welApply(); save(); ui.wel = null; ui.tab = 'oggi'; ui.view = 'home'; render(false);
  },
  weldemo() { welApply(); demoStart(); save(); ui.wel = null; ui.tab = 'oggi'; ui.view = 'home'; render(false); },
  demoexit() {
    if (!S.demo) return;
    try { S = migrate(JSON.parse(S.demo.snap)); } catch (e) { S = blankState(); }
    delete S.demo; S.settings.welcomed = true; save(); ui.tab = 'oggi'; ui.view = 'home'; ui.focus = null; render(false); toast('Prova terminata');
  },
  forceupd() {
    toast('Aggiorno…');
    const go = () => { location.replace(location.pathname + '?v=' + Date.now()); };
    const regs = navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))) : Promise.resolve();
    Promise.all([regs, window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : null]).then(go, go);
  },
  wkday(el) {
    const k = el.dataset.k;
    ui.tab = 'storico'; ui.stView = 'allenamenti'; ui.calM = k.slice(0, 7); ui.calSel = k; ui.focus = null;
    render(false);
  },
  exmove(el, e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const row = el.closest('.erow'), arr = S.workouts[+row.dataset.w].exercises, i = +row.dataset.e, j = i + (+el.dataset.d);
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    save(); render(true);
  },
  tutor() { ui.tour = true; ui.wel = welNew(); ui.wel.step = 3; ui.wel.tour = true; render(false); },

  undo() {
    if (!undoSnap) return;
    try { S = migrate(JSON.parse(undoSnap)); } catch (e) { return; }
    undoSnap = null; save(); render(true); toast('Annullato');
  },

  edit(el) { ui.editK = el.dataset.k; ui.stView = 'editday'; render(false); },
  eddone(el) {
    const row = el.closest('.edrow'), r = S.days[ui.editK].sets[row.dataset.key][+row.dataset.i];
    if (r) { r.done = !r.done; save(); render(true); }
  },
  edrm(el) {
    const row = el.closest('.edrow'), rec = S.days[ui.editK], key = row.dataset.key;
    snapUndo();
    rec.sets[key].splice(+row.dataset.i, 1);
    if (!rec.sets[key].length) delete rec.sets[key];
    save(); render(true); toast('Serie eliminata', 'Annulla');
  },
  edadd(el) {
    const rec = S.days[ui.editK], key = el.dataset.key, arr = rec.sets[key];
    const last = arr.filter(Boolean).pop() || {};
    arr.push({ kg: last.kg ?? null, reps: last.reps ?? null, done: false, ...(last.bw != null ? { bw: last.bw, add: last.add || 0 } : {}) });
    save(); render(true);
  },
  eddel() {
    snapUndo();
    const rec = S.days[ui.editK];
    rec.sets = {}; rec.count = {}; delete rec.t0; delete rec.t1; delete rec.feel;
    save(); ui.stView = 'allenamenti'; render(false); toast('Seduta eliminata', 'Annulla');
  },
  calmeal(el) {
    const k = el.dataset.k, rec = dayRec(k), id = el.dataset.id;
    const cur = mealState(rec, id), next = MEAL_CYCLE[(MEAL_CYCLE.indexOf(cur) + 1) % MEAL_CYCLE.length];
    setMealState(rec, id, next);
    save(); render(true);
  },

  updnow() {
    if (!swWaiting) { location.reload(); return; }
    updating = true; swWaiting.postMessage('skip');
    setTimeout(() => location.reload(), 1500);
  },
  updlater() { const u = $('#upd'); if (u) u.remove(); }
});
Object.assign(I, {
  welkg(el) { ui.wel.kg = el.value; },
  welh(el) { ui.wel.h = el.value; },
  edset(el) {
    const row = el.closest('.edrow'), rec = S.days[ui.editK], r = rec.sets[row.dataset.key][+row.dataset.i];
    if (!r) return;
    const f = el.dataset.f, v = num(el.value);
    if (f === 'reps') r.reps = v == null ? null : Math.max(0, Math.round(v));
    else if (f === 'add') { r.add = Math.max(0, v || 0); r.kg = Math.round(((r.bw || 0) + r.add) * 100) / 100; }
    else r.kg = v;
    save();
  }
});
Object.assign(C, { welplan(el) { ui.wel.plan = el.value; } });


/* ================= 2.1: ordine degli esercizi e allenamento libero ================= */
function orderSheetHtml() {
  const k = todayKey(), w = workoutFor(k), free = isFree(w);
  const rows = w.exercises.map((ex, i) => {
    const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v);
    const n = rowCount(k, key, p), dn = getSets(k, key).filter(x => x && x.done).length;
    return `<li class="ordrow${dn >= n ? ' fin' : ''}" data-id="${esc(ex.id)}">
      <span class="ordn"><b>${esc(ex.name)}</b><small>${dn} di ${n} serie${dn >= n ? ', fatto' : ''}</small></span>
      <button class="mv" data-act="ordmove" data-d="-1" aria-label="Sposta su ${esc(ex.name)}"${i === 0 ? ' disabled' : ''}>${svg('<path d="M6 14l6-6 6 6"/>')}</button>
      <button class="mv" data-act="ordmove" data-d="1" aria-label="Sposta giù ${esc(ex.name)}"${i === w.exercises.length - 1 ? ' disabled' : ''}>${svg('<path d="M6 10l6 6 6-6"/>')}</button>
      <button class="mv txt" data-act="ordlast" aria-label="Rimanda ${esc(ex.name)} in fondo"${i === w.exercises.length - 1 ? ' disabled' : ''}>In fondo</button>
      ${free && dn === 0 ? `<button class="mv txt danger" data-act="freerm" aria-label="Togli ${esc(ex.name)}">Togli</button>` : ''}
    </li>`;
  }).join('');
  return `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="ord-t">
    <h2 id="ord-t">Ordine degli esercizi</h2>
    <p class="sub">Vale per l'allenamento di oggi. Il prossimo da fare è il primo con serie ancora da completare.</p>
    <ol class="ordlist">${rows}</ol>
    <div class="sheet-btns"><button class="btn solid" data-act="ordclose">Fatto</button></div>
    ${free ? '' : '<button class="lnk" data-act="ordsave">Salva questo ordine nella Scheda</button>'}
  </div>`;
}
function refreshOrder() { if (askEl && askKind === 'order') { askEl.innerHTML = orderSheetHtml(); } render(true); }
function setOrder(ids) { const d = dayRec(todayKey()); d.order = ids; save(); }

function knownExercises(skip) {
  const seen = new Map();
  const add = ex => { const n = String(ex.name || '').trim().toLowerCase(); if (n && !seen.has(n) && !skip.has(ex.id)) seen.set(n, ex); };
  S.workouts.forEach(w => w.exercises.forEach(add));
  Object.values(S.days).forEach(r => { if (r.fw) r.fw.exercises.forEach(add); });
  return [...seen.values()];
}
function freeResultsHtml(q) {
  const d = S.days[todayKey()], have = new Set((d && d.fw ? d.fw.exercises : []).map(e => e.id));
  const ql = (q || '').trim().toLowerCase();
  const list = knownExercises(have).filter(e => !ql || e.name.toLowerCase().includes(ql)).slice(0, 30);
  if (!list.length) return `<p class="sub tight">${ql ? 'Nessun esercizio con questo nome: puoi crearlo qui sotto.' : 'Hai già aggiunto tutti gli esercizi che conosco.'}</p>`;
  return list.map(e => `<button class="fr" data-act="freepick" data-id="${esc(e.id)}"><b>${esc(e.name)}</b><small>${esc(groupName(e.group || 'altro'))}</small></button>`).join('');
}
function freeSheetHtml() {
  const groupOpts = D.groups.map(g => `<option value="${g[0]}"${g[0] === 'altro' ? ' selected' : ''}>${g[1]}</option>`).join('');
  return `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="free-t">
    <h2 id="free-t">Aggiungi un esercizio</h2>
    <input id="free-q" data-inp="freeq" placeholder="Cerca o scrivi il nome" autocomplete="off" autocapitalize="sentences" aria-label="Nome dell'esercizio">
    <div class="fres" id="free-res">${freeResultsHtml('')}</div>
    <label class="wlab">Gruppo muscolare, per gli esercizi nuovi<select id="free-g">${groupOpts}</select></label>
    <div class="sheet-btns"><button class="btn solid" data-act="freenew">Crea esercizio nuovo</button><button class="btn" data-act="freeclose">Fatto</button></div>
  </div>`;
}
function freeAdd(ex) {
  const k = todayKey(), d = dayRec(k);
  if (!d.fw) return;
  if (d.fw.exercises.some(e => e.id === ex.id)) return;
  d.fw.exercises.push(ex);
  save();
}

Object.assign(A, {
  /* ordine */
  ordopen() { openAsk('order', orderSheetHtml()); },
  ordclose() { closeAsk(); },
  ordmove(el) {
    const id = el.closest('.ordrow').dataset.id, ids = workoutFor(todayKey()).exercises.map(e => e.id), i = ids.indexOf(id), j = i + (+el.dataset.d);
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setOrder(ids); refreshOrder();
  },
  ordlast(el) {
    const id = el.closest('.ordrow').dataset.id, ids = workoutFor(todayKey()).exercises.map(e => e.id).filter(x => x !== id);
    ids.push(id); setOrder(ids); refreshOrder();
  },
  ordsave() {
    const k = todayKey(), d = dayRec(k), ids = workoutFor(k).exercises.map(e => e.id);
    const w = S.workouts.find(x => x.id === d.wid) || S.workouts.find(x => x.id === workoutFor(k).id);
    if (!w) return;
    snapUndo();
    w.exercises = ids.map(id => w.exercises.find(e => e.id === id)).filter(Boolean).concat(w.exercises.filter(e => !ids.includes(e.id)));
    save(); closeAsk(); toast('Ordine salvato nella Scheda', 'Annulla');
  },
  /* allenamento libero */
  freestart() {
    const k = todayKey(), d = dayRec(k);
    if (!d.fw) d.fw = { id: 'free-' + k, name: 'Allenamento libero', exercises: [] };
    d.wid = d.fw.id; d.type = 'train';
    ui.view = 'workout'; ui.focus = null; save(); render(true);
    if (!d.fw.exercises.length) A.freeopen();
  },
  freeopen() { openAsk('free', freeSheetHtml()); const q = $('#free-q'); if (q) q.focus(); },
  freeclose() { closeAsk(); },
  freepick(el) {
    const id = el.dataset.id, d = dayRec(todayKey());
    const src = knownExercises(new Set()).find(e => e.id === id);
    if (!src || !d.fw) return;
    const copy = JSON.parse(JSON.stringify(src));
    freeAdd(copy);
    const r = $('#free-res'); if (r) r.innerHTML = freeResultsHtml(($('#free-q') || {}).value);
    render(true); toast('Aggiunto: ' + copy.name);
  },
  freenew() {
    const q = $('#free-q'), name = q ? q.value.trim() : '';
    if (!name) { toast('Scrivi il nome dell\'esercizio'); if (q) q.focus(); return; }
    const g = $('#free-g');
    freeAdd({ id: uid(), name, group: g ? g.value : 'altro', sets: 3, reps: 10, kg: null });
    if (q) q.value = '';
    const r = $('#free-res'); if (r) r.innerHTML = freeResultsHtml('');
    render(true); toast('Aggiunto: ' + name);
  },
  freerm(el) {
    const id = el.closest('.ordrow').dataset.id, d = dayRec(todayKey());
    if (!d.fw) return;
    snapUndo();
    d.fw.exercises = d.fw.exercises.filter(e => e.id !== id);
    if (d.order) d.order = d.order.filter(x => x !== id);
    save(); refreshOrder(); toast('Esercizio tolto', 'Annulla');
  },
  freesave() {
    const k = todayKey(), w = workoutFor(k);
    if (!isFree(w) || !w.exercises.length) return;
    const def = 'Allenamento del ' + fromKey(k).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
    const name = (typeof prompt === 'function' ? prompt('Come vuoi chiamare questa scheda?', def) : def);
    if (name === null || !String(name).trim()) return;
    snapUndo();
    S.workouts.push({ id: 'w' + uid(), name: String(name).trim(), exercises: JSON.parse(JSON.stringify(w.exercises)) });
    save(); toast('Scheda salvata, la trovi in Scheda', 'Annulla');
  }
});
Object.assign(I, {
  freeq(el) { const r = $('#free-res'); if (r) r.innerHTML = freeResultsHtml(el.value); }
});

/* ================= 2.2: aspetto, obiettivi, riepilogo, ricerca, cronometro, pesata, superset, condivisione, promemoria ================= */
const WEEK_LABELS = { dots: 'Pallini', barre: 'Barre', mese: 'Mese', anelli: 'Anelli', minimal: 'Minimale' };
const DENS_LABELS = { comoda: 'Comoda', compatta: 'Compatta' };
const SHAPE_LABELS = { tonde: 'Tonde', quadrate: 'Quadrate', piatte: 'Piatte' };


function weekData() {
  const t = todayKey(), mon = addDays(t, -wdIndex(fromKey(t)));
  const days = ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((l, i) => {
    const k = addDays(mon, i), train = dayType(k) === 'train', dn = hasDone(S.days[k]);
    const st = dn ? 'done' : train ? (k >= t ? 'plan' : 'miss') : 'rest';
    return { k, l, st, train, dn, vol: dn ? sessionVolume(S.days[k]).vol : 0 };
  });
  return { t, mon, days, planned: days.filter(d => d.train).length, done: days.filter(d => d.dn).length };
}
function stDesc(d) {
  const name = { done: 'allenamento fatto', plan: 'allenamento previsto', miss: 'allenamento non fatto', rest: 'riposo' }[d.st];
  return `${fromKey(d.k).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}: ${name}`;
}
function weekBits(wd) {
  const ws = weightsSorted(), cur = ws[ws.length - 1], sn = streakDays(), g = S.settings.goals;
  const tgt = g.sessions || wd.planned;
  const e = eatenNutrition(S.days[wd.t], dayType(wd.t));
  const gs = goalStreakWeeks();
  return [
    cur ? `<span><b>${fmtN(cur.kg)}</b> kg</span>` : '',
    `<span><b>${sn}</b> ${sn === 1 ? 'giorno' : 'giorni'} di fila</span>`,
    tgt ? `<span><b>${wd.done}</b>/${tgt} sedute</span>` : '',
    g.protein ? `<span><b>${fmtInt(e.p)}</b>/${g.protein} g prot.</span>` : '',
    gs > 1 ? `<span><b>${gs}</b> settimane obiettivo</span>` : ''
  ].filter(Boolean).join('');
}
function goalStreakWeeks() {
  const g = S.settings.goals.sessions;
  if (!g) return 0;
  const t = todayKey();
  let mon = addDays(t, -wdIndex(fromKey(t))), n = 0;
  const cnt = m => { let c = 0; for (let i = 0; i < 7; i++) if (hasDone(S.days[addDays(m, i)])) c++; return c; };
  if (cnt(mon) >= g) n++;
  mon = addDays(mon, -7);
  while (n < 520 && cnt(mon) >= g) { n++; mon = addDays(mon, -7); }
  return n;
}
function wkBtn(d, t, inner, cls) {
  return `<button class="${cls} ${d.st}${d.k === t ? ' today' : ''}" data-act="wkday" data-k="${d.k}" aria-label="${esc(stDesc(d))}">${inner}</button>`;
}
function weekDots() {
  const wd = weekData();
  const cells = wd.days.map(d => wkBtn(d, wd.t, `<span class="wl">${d.l}</span><i class="wkd">${d.st === 'done' ? svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>') : ''}</i>`, 'wk')).join('');
  return `<section class="weekcard wk-dots" aria-label="Questa settimana"><div class="wkrow">${cells}</div><div class="wkstats">${weekBits(wd)}</div></section>`;
}
function weekBars() {
  const wd = weekData(), mx = Math.max(1, ...wd.days.map(d => d.vol)), tot = wd.days.reduce((a, d) => a + d.vol, 0);
  const cells = wd.days.map(d => {
    const h = d.dn ? Math.max(14, Math.round(d.vol / mx * 100)) : 8;
    return wkBtn(d, wd.t, `<i class="wbar" style="height:${h}%"></i><span class="wl">${d.l}</span>`, 'wk wkb');
  }).join('');
  return `<section class="weekcard wk-bars" aria-label="Questa settimana, volume per giorno"><div class="wkrow">${cells}</div><div class="wkstats"><span>Volume della settimana <b>${fmtInt(tot)}</b> kg</span></div></section>`;
}
function weekMonth() {
  const t = todayKey(), ym = t.slice(0, 7), [Y, M] = ym.split('-').map(Number), n = new Date(Y, M, 0).getDate(), lead = wdIndex(fromKey(ym + '-01'));
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<b class="z"></b>');
  for (let d = 1; d <= n; d++) {
    const k = `${ym}-${pad(d)}`, dn = hasDone(S.days[k]), dot = k <= t && mealDot(k) === 'ok';
    cells.push(`<button class="wmc${dn ? ' d' : ''}${k === t ? ' t' : ''}${dot ? ' s' : ''}" data-act="wkday" data-k="${k}" aria-label="${esc(stDesc({ k, st: dn ? 'done' : dayType(k) === 'train' ? (k >= t ? 'plan' : 'miss') : 'rest' }))}">${d}</button>`);
  }
  const title = fromKey(ym + '-01').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  return `<section class="weekcard wk-month" aria-label="Il mese"><div class="mhead"><span>${esc(title)}</span><button class="qlink" data-act="wkday" data-k="${t}">Apri</button></div><div class="mon">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(l => `<span>${l}</span>`).join('')}${cells.join('')}</div></section>`;
}
function weekRings() {
  const wd = weekData(), g = S.settings.goals, tgt = g.sessions || wd.planned || 1;
  const t = wd.t, type = dayType(t), meals = D.diet[type].meals, rec = S.days[t];
  const md = meals.filter(m => rec && rec.meals && rec.meals[m.id]).length;
  const e = eatenNutrition(rec, type), gp = g.protein || e.goalP || 1;
  const ring = (r, p, c) => { const C = 2 * Math.PI * r; return `<circle cx="56" cy="56" r="${r}" class="rgb"/><circle cx="56" cy="56" r="${r}" class="rgf" style="stroke:${c}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - Math.max(0, Math.min(1, p)))).toFixed(1)}" transform="rotate(-90 56 56)"/>`; };
  return `<section class="weekcard wk-rings" aria-label="Anelli: sedute, pasti e proteine"><div class="rings"><svg viewBox="0 0 112 112" aria-hidden="true">${ring(48, wd.done / tgt, 'var(--accent-solid, var(--blue))')}${ring(36, meals.length ? md / meals.length : 0, 'var(--green)')}${ring(24, e.p / gp, '#e8a33c')}</svg>
    <div class="rl"><span><b>${wd.done}</b>/${tgt} allenamenti</span><span><b>${md}</b>/${meals.length} pasti</span><span><b>${fmtInt(e.p)}</b>/${fmtInt(gp)} g proteine</span></div></div></section>`;
}
function weekMin() {
  const t = todayKey(), type = dayType(t), train = type === 'train', w = workoutFor(t), pr = workoutProgress(t, w), meals = D.diet[type].meals, rec = S.days[t];
  const md = meals.filter(m => rec && rec.meals && rec.meals[m.id]).length;
  const day = DAYS_FULL[wdIndex(fromKey(t))];
  const small = [train ? w.name : '', train && pr.total ? `${pr.done} serie su ${pr.total}` : '', `${md} pasti su ${meals.length}`].filter(Boolean).join(' · ');
  return `<section class="weekcard wk-min" aria-label="Oggi"><div class="min">${esc(day[0].toUpperCase() + day.slice(1))}, ${train ? 'giorno di allenamento' : 'giorno di riposo'}<small>${esc(small)}</small></div></section>`;
}
function weekStrip() {
  return ({ dots: weekDots, barre: weekBars, mese: weekMonth, anelli: weekRings, minimal: weekMin }[S.settings.look.week] || weekDots)();
}

/* ---- riepilogo settimanale e ricerca nel Diario ---- */
function weekSummaryData(mon) {
  const t = todayKey(); let sets = 0, vol = 0, sess = 0, mealsDone = 0, mealsTot = 0, creat = 0;
  const wts = [];
  for (let i = 0; i < 7; i++) {
    const k = addDays(mon, i);
    if (k > t) break;
    const rec = S.days[k];
    if (hasDone(rec)) { sess++; const sv = sessionVolume(rec); sets += sv.sets; vol += sv.vol; }
    if (rec) {
      const ml = D.diet[dayType(k)].meals;
      mealsTot += ml.length; mealsDone += ml.filter(m => rec.meals && rec.meals[m.id]).length;
      if (rec.quick && rec.quick.creatina) creat++;
    }
    const w = S.weights.find(x => x.d === k); if (w) wts.push(w.kg);
  }
  return { sets, vol, sess, mealsDone, mealsTot, creat, wFrom: wts[0], wTo: wts[wts.length - 1] };
}
function renderSettimana() {
  const t = todayKey(), off = Math.min(0, ui.wkOff || 0);
  const mon = addDays(addDays(t, -wdIndex(fromKey(t))), off * 7), sun = addDays(mon, 6);
  const r = weekSummaryData(mon), g = S.settings.goals.sessions;
  const lab = `${fromKey(mon).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })} – ${fromKey(sun).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}`;
  const rows = [
    `<li>Sedute<span>${r.sess}${g ? ' di ' + g : ''}</span></li>`,
    `<li>Serie e volume<span>${r.sets} serie · ${fmtInt(r.vol)} kg</span></li>`,
    `<li>Pasti seguiti<span>${r.mealsDone} di ${r.mealsTot}</span></li>`,
    r.creat ? `<li>Creatina<span>${r.creat} ${r.creat === 1 ? 'giorno' : 'giorni'}</span></li>` : '',
    r.wTo != null ? `<li>Peso<span>${r.wFrom !== r.wTo ? fmtN(r.wFrom) + ' → ' : ''}${fmtN(r.wTo)} kg</span></li>` : ''
  ].join('');
  return `<section class="card wsum"><div class="wsum-h"><button class="calnav" data-act="wknav" data-d="-1" aria-label="Settimana precedente">${svg('<path d="M15 6l-6 6 6 6"/>')}</button><h2>${off === 0 ? 'Questa settimana' : esc(lab)}</h2><button class="calnav" data-act="wknav" data-d="1" aria-label="Settimana successiva"${off >= 0 ? ' disabled' : ''}>${svg('<path d="M9 6l6 6-6 6"/>')}</button></div>
    <p class="sub tight">${esc(lab)}</p><ul class="wsum-l">${rows}</ul>
    <input data-inp="wknote" data-k="${mon}" value="${esc((S.weekNotes || {})[mon] || '')}" placeholder="Nota della settimana (facoltativa)" aria-label="Nota della settimana"></section>`;
}
function diarioSearch(q) {
  q = q.trim().toLowerCase();
  if (q.length < 2) return '';
  const out = [];
  Object.keys(S.days).sort().reverse().forEach(k => {
    const rec = S.days[k]; if (!rec) return;
    const hits = [];
    const hay = [];
    Object.keys(rec.names || {}).forEach(key => { if (rec.sets && rec.sets[key]) hay.push(['Esercizio', rec.names[key]]); });
    Object.keys(rec.exnote || {}).forEach(key => hay.push(['Nota', rec.exnote[key]]));
    if (rec.note) hay.push(['Nota', rec.note]);
    Object.keys(rec.slip || {}).forEach(id => hay.push(['Sgarro', rec.slip[id]]));
    const w = wOf(rec); if (w && hasDone(rec)) hay.push(['Allenamento', w.name]);
    hay.forEach(([l, v]) => { if (v && String(v).toLowerCase().includes(q) && !hits.some(h => h[1] === v)) hits.push([l, v]); });
    const dl = longDate(k).toLowerCase();
    if (!hits.length && (dl.includes(q) || k.includes(q))) hits.push(['Giorno', longDate(k)]);
    if (hits.length) out.push({ k, hits });
  });
  if (!out.length) return '<p class="empty">Nessun risultato.</p>';
  return `<section class="card" style="padding-top:4px"><ul class="srch">${out.slice(0, 30).map(o => `<li><button class="srow" data-act="wkday" data-k="${o.k}"><b>${esc(fmtShortWd(o.k))}</b><span>${o.hits.slice(0, 3).map(h => esc(h[0] + ': ' + h[1])).join(' · ')}</span></button></li>`).join('')}</ul>${out.length > 30 ? '<p class="sub tight">Mostro i primi 30 risultati.</p>' : ''}</section>`;
}
function renderDiario() {
  return `${renderSettimana()}${renderCalendario()}
    <h2 class="sect">Cerca</h2>
    <input type="search" class="dsearch" data-inp="dsearch" value="${esc(ui.dq || '')}" placeholder="Esercizio, nota, giorno…" aria-label="Cerca nel diario" enterkeyhint="search">
    <div id="dsres">${diarioSearch(ui.dq || '')}</div>
    <h2 class="sect">Ultime sedute</h2>${renderRegistro()}`;
}

/* ---- cronometro libero ---- */
const SW = { mode: 'up', run: false, t0: 0, acc: 0, target: 60, fired: false, iv: null };
function swMs() { const ms = SW.acc + (SW.run ? Date.now() - SW.t0 : 0); return SW.mode === 'up' ? ms : Math.max(0, SW.target * 1000 - ms); }
function swText() { const s = Math.floor(swMs() / 1000), m = Math.floor(s / 60); return `${pad(m)}:${pad(s % 60)}`; }
function swSheetHtml() {
  const pre = [30, 60, 90, 120, 180, 300];
  return `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="swt"><h2 id="swt">Cronometro</h2>
    <div class="seg small"><button data-act="swmode" data-v="up" class="${SW.mode === 'up' ? 'on' : ''}">Cronometro</button><button data-act="swmode" data-v="down" class="${SW.mode === 'down' ? 'on' : ''}">Conto alla rovescia</button></div>
    <p class="swtime" id="swtime" role="timer">${swText()}</p>
    ${SW.mode === 'down' ? `<div class="chips">${pre.map(s => `<button class="chip${SW.target === s ? ' on' : ''}" data-act="swtarget" data-v="${s}">${recText(s)}</button>`).join('')}</div>` : ''}
    <div class="sheet-btns"><button class="btn solid" data-act="swgo">${SW.run ? 'Pausa' : 'Avvia'}</button><button class="btn" data-act="swreset">Azzera</button><button class="btn" data-act="swclose">Chiudi</button></div></div>`;
}
function swTick() {
  const el = $('#swtime'); if (el) el.textContent = swText();
  if (SW.run && SW.mode === 'down' && swMs() <= 0 && !SW.fired) {
    SW.fired = true; SW.run = false; SW.acc = SW.target * 1000;
    if (S.settings.sound) beep();
    if (askKind === 'sw') { askEl.innerHTML = swSheetHtml(); }
  }
  if (!SW.run && SW.iv) { clearInterval(SW.iv); SW.iv = null; }
}

/* ---- pesata ---- */
function weighDue() {
  const wdy = S.settings.weighDay;
  if (wdy < 0 || S.demo || !S.settings.welcomed) return false;
  const t = todayKey();
  if (wdIndex(fromKey(t)) < wdy) return false;
  return !S.weights.some(w => w.d > addDays(t, -6) && w.d <= t);
}

/* ---- superset ---- */
function exBlocks(w) {
  const out = []; let cur = [];
  w.exercises.forEach((ex, i) => { cur.push(ex); if (!(ex.ss && i < w.exercises.length - 1)) { out.push(cur); cur = []; } });
  if (cur.length) out.push(cur);
  return out;
}
function nextSet(k, w) {
  for (const blk of exBlocks(w)) {
    const info = blk.map(ex => { const v = selVariant(k, ex), p = plan(ex, v), key = skey(ex, v); return { ex, v, p, key, n: rowCount(k, key, p), arr: getSets(k, key) }; });
    const max = Math.max(0, ...info.map(x => x.n));
    for (let i = 0; i < max; i++) for (const x of info) if (i < x.n && !(x.arr[i] && x.arr[i].done)) return { name: x.p.name, i, ex: x.ex, v: x.v, key: x.key, p: x.p };
  }
  return null;
}
function ssMid(w, a, b) {
  for (const blk of exBlocks(w)) { const ia = blk.indexOf(a), ib = blk.indexOf(b); if (ia >= 0 && ib > ia) return true; }
  return false;
}

/* ---- condividi / importa una scheda ---- */
function cleanStr(s, n) { return String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); }
function cleanNum(v, lo, hi) { const n = typeof v === 'number' ? v : num(String(v ?? '')); return n == null || !isFinite(n) ? null : Math.min(hi, Math.max(lo, n)); }
function cleanEx(e) {
  if (!e || typeof e !== 'object') return null;
  const gids = D.groups.map(g => g[0]);
  const o = { id: uid(), name: cleanStr(e.name, 60) || 'Esercizio', group: gids.includes(e.group) ? e.group : 'altro' };
  if (Array.isArray(e.variants) && e.variants.length) {
    o.variants = e.variants.slice(0, 8).map(v => ({ name: cleanStr(v && v.name, 60) || 'Variante', sets: cleanNum(v && v.sets, 1, 20), reps: cleanNum(v && v.reps, 1, 200), kg: cleanNum(v && v.kg, 0, 1000) }));
  } else { o.sets = cleanNum(e.sets, 1, 20); o.reps = cleanNum(e.reps, 1, 200); o.kg = cleanNum(e.kg, 0, 1000); }
  const r = cleanNum(e.rest, 10, 900); if (r) o.rest = Math.round(r);
  if (['bw', 'add'].includes(e.bw)) o.bw = e.bw;
  if (e.note) o.note = cleanStr(e.note, 200);
  if (e.ss) o.ss = true;
  return o;
}
function cleanWorkout(w) {
  if (!w || typeof w !== 'object' || !Array.isArray(w.exercises)) return null;
  const ex = w.exercises.slice(0, 40).map(cleanEx).filter(Boolean);
  if (!ex.length) return null;
  ex[ex.length - 1].ss = false;
  return { id: 'w' + uid(), name: cleanStr(w.name, 60) || 'Scheda importata', exercises: ex };
}
function wPayload(w) { return { app: 'palestra', v: 1, workout: { name: w.name, exercises: w.exercises.map(e => { const c = clone(e); delete c.id; return c; }) } }; }
function wCode(w) { return 'PAL1:' + btoa(unescape(encodeURIComponent(JSON.stringify(wPayload(w))))); }
function parseWorkoutText(t) {
  t = String(t || '').trim();
  if (t.startsWith('PAL1:')) t = decodeURIComponent(escape(atob(t.slice(5).replace(/\s+/g, ''))));
  const j = JSON.parse(t);
  return cleanWorkout(j && j.workout ? j.workout : null);
}
function importWorkoutText(t) {
  let w = null;
  try { w = parseWorkoutText(t); } catch (e) { w = null; }
  if (!w) { toast('Scheda non valida: controlla il file o il codice'); return false; }
  snapUndo(); S.workouts.push(w); save(); closeAsk(); render(true);
  toast(`Scheda “${w.name}” aggiunta`, 'Annulla');
  return true;
}

/* ---- promemoria sul Calendario (.ics) ---- */
const ICS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function parseHM(s) { const m = /^(\d{1,2})[:.](\d{2})/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? [+m[1], +m[2]] : null; }
function buildIcs() {
  const r = S.settings.rem, t = todayKey(), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = [];
  const add = (id, title, hm, idxs, desc) => {
    if (!hm || !idxs.length) return;
    let k = t; for (let i = 0; i < 7 && !idxs.includes(wdIndex(fromKey(k))); i++) k = addDays(k, 1);
    ev.push(['BEGIN:VEVENT', `UID:pal-${id}@palestra`, `DTSTAMP:${stamp}`, `DTSTART:${k.replace(/-/g, '')}T${pad(hm[0])}${pad(hm[1])}00`, `DURATION:PT${id === 'train' ? 60 : 15}M`,
      `RRULE:FREQ=WEEKLY;BYDAY=${idxs.map(i => ICS_DAYS[i]).join(',')}`, `SUMMARY:${icsEsc(title)}`, desc ? `DESCRIPTION:${icsEsc(desc)}` : '',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].filter(Boolean));
  };
  const trainIdx = [0, 1, 2, 3, 4, 5, 6].filter(i => S.week[i] === 'train'), restIdx = [0, 1, 2, 3, 4, 5, 6].filter(i => S.week[i] !== 'train');
  if (r.trainOn) add('train', 'Allenamento', parseHM(r.train), trainIdx, 'Apri Palestra per la scheda di oggi.');
  if (r.weighOn && S.settings.weighDay >= 0) add('weigh', 'Pesata', parseHM(r.weigh), [S.settings.weighDay], 'Segna il peso su Palestra.');
  if (r.creaOn) add('crea', 'Creatina', parseHM(r.crea), [0, 1, 2, 3, 4, 5, 6], '');
  if (r.mealsOn) ['train', 'rest'].forEach(type => {
    (type === 'train' ? trainIdx : restIdx).length && D.diet[type].meals.forEach(m => add(`m-${type}-${m.id}`, m.name, parseHM(m.time), type === 'train' ? trainIdx : restIdx, ''));
  });
  if (!ev.length) return null;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Palestra//IT', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Palestra', ...ev.flat(), 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

/* ---- gestori nuovi ---- */
Object.assign(A, {
  lookset(el) {
    const f = el.dataset.f, v = el.dataset.v, ok = { week: Object.keys(WEEK_LABELS), dens: Object.keys(DENS_LABELS), shape: Object.keys(SHAPE_LABELS) };
    if (ok[f] && ok[f].includes(v)) { S.settings.look[f] = v; save(); render(true); }
  },
  wknav(el) { ui.wkOff = Math.min(0, (ui.wkOff || 0) + +el.dataset.d); render(true); },
  sw() { openAsk('sw', swSheetHtml()); },
  swmode(el) { SW.mode = el.dataset.v === 'down' ? 'down' : 'up'; SW.run = false; SW.acc = 0; SW.fired = false; askEl.innerHTML = swSheetHtml(); },
  swtarget(el) { SW.target = +el.dataset.v; SW.run = false; SW.acc = 0; SW.fired = false; askEl.innerHTML = swSheetHtml(); },
  swgo() {
    if (SW.run) { SW.acc += Date.now() - SW.t0; SW.run = false; }
    else { if (SW.mode === 'down' && swMs() <= 0) { SW.acc = 0; SW.fired = false; } SW.t0 = Date.now(); SW.run = true; if (!SW.iv) SW.iv = setInterval(swTick, 250); }
    askEl.innerHTML = swSheetHtml();
  },
  swreset() { SW.run = false; SW.acc = 0; SW.fired = false; askEl.innerHTML = swSheetHtml(); },
  swclose() { closeAsk(); },
  weigh() {
    const ws = weightsSorted(), cur = ws[ws.length - 1];
    openAsk('weigh', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="wht"><h2 id="wht">Pesata di oggi</h2>
      <input id="wh-kg" inputmode="decimal" placeholder="Peso in kg" value="${cur ? fmtN(cur.kg) : ''}" aria-label="Peso in kg">
      <div class="sheet-btns"><button class="btn solid" data-act="weighsave">Salva</button><button class="btn" data-act="weighlater">Più tardi</button></div></div>`);
  },
  weighsave() {
    const kg = num($('#wh-kg').value);
    if (kg == null || kg < 20 || kg > 400) return toast('Inserisci un peso valido');
    const t = todayKey(), ex = S.weights.find(w => w.d === t);
    if (ex) ex.kg = kg; else S.weights.push({ d: t, kg });
    save(); closeAsk(); render(true); toast(`Peso salvato: ${fmtN(kg)} kg`);
  },
  weighlater() { ui.weighHide = true; closeAsk(); render(true); },
  wshare(el) {
    const w = S.workouts[+el.dataset.w]; if (!w) return;
    openAsk('share', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sht"><h2 id="sht">Condividi “${esc(w.name)}”</h2>
      <p class="sub tight">Chi la riceve può importarla da Scheda → Importa una scheda.</p>
      <div class="sheet-btns"><button class="btn solid" data-act="wsfile" data-w="${+el.dataset.w}">Invia il file</button><button class="btn" data-act="wscode" data-w="${+el.dataset.w}">Copia il codice</button><button class="btn" data-act="swclose">Chiudi</button></div></div>`);
  },
  wsfile(el) {
    const w = S.workouts[+el.dataset.w]; if (!w) return;
    const text = JSON.stringify(wPayload(w), null, 1), name = `scheda-${cleanStr(w.name, 30).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'palestra'}.json`;
    try {
      const f = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: w.name }).catch(() => {}); closeAsk(); return; }
    } catch (e) { /* ripiego sul download */ }
    download(name, text, 'application/json'); closeAsk(); toast('File della scheda salvato');
  },
  wscode(el) { const w = S.workouts[+el.dataset.w]; if (w) { copyText(wCode(w), 'Codice copiato'); closeAsk(); } },
  wcodeask() {
    openAsk('wcode', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="wct"><h2 id="wct">Incolla il codice</h2>
      <textarea id="wc-txt" rows="4" placeholder="PAL1:…" aria-label="Codice della scheda"></textarea>
      <div class="sheet-btns"><button class="btn solid" data-act="wcodego">Importa</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
  },
  wcodego() { importWorkoutText($('#wc-txt').value); },
  icsget() {
    const t = buildIcs();
    if (!t) return toast('Attiva almeno un promemoria');
    download('palestra-promemoria.ics', t, 'text/calendar'); toast('Apri il file per aggiungerli al Calendario');
  }
});
Object.assign(C, {
  goal(el) { const g = S.settings.goals; g[el.dataset.f] = Math.max(0, +el.value || 0); save(); render(true); },
  weighday(el) { S.settings.weighDay = Math.max(-1, Math.min(6, +el.value)); save(); render(true); },
  rem(el) {
    const r = S.settings.rem, f = el.dataset.f;
    if (el.type === 'checkbox') r[f] = el.checked; else if (parseHM(el.value)) r[f] = el.value;
    save();
  },
  wimport(el) {
    const f = el.files && el.files[0]; if (!f) return;
    if (f.size > 500000) { toast('File troppo grande'); el.value = ''; return; }
    const rd = new FileReader();
    rd.onload = () => { importWorkoutText(String(rd.result)); el.value = ''; };
    rd.readAsText(f);
  }
});
Object.assign(I, {
  wknote(el) { S.weekNotes ||= {}; const v = el.value.trim().slice(0, 300); if (v) S.weekNotes[el.dataset.k] = v; else delete S.weekNotes[el.dataset.k]; save(); },
  dsearch(el) { ui.dq = el.value; const r = $('#dsres'); if (r) r.innerHTML = diarioSearch(ui.dq); }
});
/* ---- Dati: elenco di sezioni ---- */
const THEME_NAMES = { apple: 'Azzurro', dark: 'Notte', sport: 'Sport', oceano: 'Oceano', forest: 'Forest' };
const setCard = html => `<section class="card">${html}</section>`;
function secAspetto() {
  const L = S.settings.look;
  const grp = (f, labels, label) => `<div class="lookgrp"><span>${label}</span><div class="chips">${Object.keys(labels).map(id => `<button class="chip${L[f] === id ? ' on' : ''}" data-act="lookset" data-f="${f}" data-v="${id}" aria-pressed="${L[f] === id}">${labels[id]}</button>`).join('')}</div></div>`;
  return setCard(`<div class="lookgrp"><span>Colore</span><div class="chips">${THEME_IDS.map(id => `<button class="chip${S.settings.theme === id ? ' on' : ''}" data-act="settheme" data-v="${id}" aria-pressed="${S.settings.theme === id}">${THEME_NAMES[id]}</button>`).join('')}</div></div>
    ${grp('week', WEEK_LABELS, 'Stile della settimana')}${grp('dens', DENS_LABELS, 'Densità')}${grp('shape', SHAPE_LABELS, 'Forma delle card')}
    <p class="sub tight">Lo stile "Mese" occupa più spazio: la Home può scorrere.</p>`);
}
function secAllenamento() {
  return setCard(`<label class="setting"><span>Recupero tra le serie</span>
      <select data-chg="rest" aria-label="Secondi di recupero">${[...new Set([30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300, S.settings.rest])].sort((a, b) => a - b).map(s => `<option value="${s}"${S.settings.rest === s ? ' selected' : ''}>${recText(s)}</option>`).join('')}</select></label>
    <label class="setting"><span>Suono a fine recupero</span>
      <select data-chg="sound" aria-label="Suono a fine recupero"><option value="1"${S.settings.sound ? ' selected' : ''}>Attivo</option><option value="0"${S.settings.sound ? '' : ' selected'}>Disattivo</option></select></label>
    <div class="btns"><button class="btn" data-act="beeptest">Prova il suono</button></div>
    <p class="sub tight">Il recupero di ogni esercizio si cambia in Scheda.</p>`);
}
function secObiettivi() {
  const g = S.settings.goals;
  const sel = (f, vals, cur, fmt) => `<select data-chg="goal" data-f="${f}" aria-label="${f}">${vals.map(v => `<option value="${v}"${cur === v ? ' selected' : ''}>${fmt(v)}</option>`).join('')}</select>`;
  return setCard(`<label class="setting"><span>Sedute a settimana</span>${sel('sessions', [0, 1, 2, 3, 4, 5, 6, 7], g.sessions, v => v ? String(v) : 'Come da piano')}</label>
    <label class="setting"><span>Proteine al giorno</span>${sel('protein', [0, 80, 100, 120, 140, 160, 180, 200], g.protein, v => v ? v + ' g' : 'Non mostrare')}</label>
    <label class="setting"><span>Giorno della pesata</span><select data-chg="weighday" aria-label="Giorno della pesata"><option value="-1"${S.settings.weighDay < 0 ? ' selected' : ''}>Mai</option>${DAYS_FULL.map((d, i) => `<option value="${i}"${S.settings.weighDay === i ? ' selected' : ''}>${d}</option>`).join('')}</select></label>`);
}
function secPromemoria() {
  const r = S.settings.rem;
  const chk = (f, l, tf) => `<label class="setting"><span>${l}</span><span class="remrow"><input type="checkbox" data-chg="rem" data-f="${f}"${r[f] ? ' checked' : ''} aria-label="${l}">${tf ? `<input type="time" data-chg="rem" data-f="${tf}" value="${esc(r[tf])}" aria-label="Ora: ${l}">` : ''}</span></label>`;
  return setCard(`<p class="sub tight">Su iPhone una web app non può inviare notifiche. Scarica un file per il Calendario: gli eventi si ripetono ogni settimana con un avviso.</p>
    ${chk('trainOn', 'Allenamento', 'train')}${chk('weighOn', 'Pesata', 'weigh')}${chk('creaOn', 'Creatina', 'crea')}${chk('mealsOn', 'Pasti agli orari del piano', null)}
    <div class="btns"><button class="btn solid" data-act="icsget">Scarica per il Calendario</button></div>`);
}
function secExcel() {
  return setCard(`<p class="sub tight">File CSV con il separatore punto e virgola e i decimali con la virgola, pronti da aprire in Excel.</p>
    <div class="btns"><button class="btn" data-act="csv" data-v="serie">Serie e allenamenti</button>
      <button class="btn" data-act="csv" data-v="corpo">Peso e misure</button>
      <button class="btn" data-act="csv" data-v="pasti">Pasti e creatina</button>
      <button class="btn" data-act="csv" data-v="dispensa">Dispensa</button></div>`);
}
function secBackup() {
  const z = dataSizeText();
  return setCard(`<p class="sub tight${z.warn ? ' warn' : ''}">Spazio usato: ${z.text}${z.warn ? '. Sta diventando molto: esporta un backup e valuta di ripristinare.' : '.'}</p>
    <p class="sub tight">I dati restano su questo telefono. Salva ogni tanto un backup.${S.settings.lastBackup ? ` Ultimo backup: ${esc(longDate(S.settings.lastBackup))}.` : ' Non hai ancora salvato un backup.'}</p>
    <div class="btns"><button class="btn" data-act="export">Esporta il backup</button>
      <label class="btn">Importa un backup<input type="file" accept="application/json,.json" data-chg="import" hidden></label>
      <button class="btn danger" data-act="reset">Ripristina i dati di base</button></div>`);
}
function secInfo() {
  return setCard(`<p class="sub tight">Palestra, versione ${VERSION}.</p>
    <p class="sub tight">Se su Safari vedi una versione vecchia, controlla gli aggiornamenti.</p>
    <div class="btns"><button class="btn" data-act="forceupd">Controlla aggiornamenti</button><button class="btn" data-act="tutor">Rivedi il tutorial</button></div>`);
}
const TAB_OPTS = [['scheda', 'Scheda', 'Gli esercizi e le schede di allenamento'], ['dieta', 'Dieta', 'I pasti del giorno'], ['spesa', 'Spesa', 'La lista della spesa semplice'], ['alim', 'Dispensa', 'Dispensa, lista intelligente e scadenze']];
function secSchede() {
  return setCard(`<p class="sub tight">Nascondi le schede che non usi: spariscono dalla barra in basso. Oggi e Storico restano sempre. I dati non si cancellano e dalla Home si raggiungono lo stesso.</p>
    ${TAB_OPTS.map(([id, l, d]) => `<label class="setting"><span>${l}<small class="sub">${d}</small></span><select data-chg="hidetab" data-t="${id}" aria-label="${l}"><option value="1"${S.settings.hide[id] ? '' : ' selected'}>Visibile</option><option value="0"${S.settings.hide[id] ? ' selected' : ''}>Nascosta</option></select></label>`).join('')}`);
}
const SET_SECS = [
  ['aspetto', 'Aspetto', () => `${THEME_NAMES[S.settings.theme]} · settimana ${WEEK_LABELS[S.settings.look.week].toLowerCase()}`, secAspetto],
  ['allenamento', 'Allenamento', () => `Recupero ${recText(S.settings.rest)} · suono ${S.settings.sound ? 'attivo' : 'spento'}`, secAllenamento],
  ['obiettivi', 'Obiettivi e pesata', () => { const g = S.settings.goals; return [g.sessions ? `${g.sessions} sedute` : 'sedute come da piano', g.protein ? `${g.protein} g proteine` : ''].filter(Boolean).join(' · '); }, secObiettivi],
  ['schede', 'Schede visibili', () => { const n = TAB_OPTS.filter(o => S.settings.hide[o[0]]).length; return n ? `${n} nascost${n === 1 ? 'a' : 'e'}` : 'Tutte visibili'; }, secSchede],
  ['promemoria', 'Promemoria', () => { const r = S.settings.rem, n = ['trainOn', 'weighOn', 'creaOn', 'mealsOn'].filter(f => r[f]).length; return `${n} attiv${n === 1 ? 'o' : 'i'}, per il Calendario`; }, secPromemoria],
  ['excel', 'Esporta in Excel', () => 'Serie, peso e misure, pasti', secExcel],
  ['backup', 'Backup e dati', () => S.settings.lastBackup ? `Ultimo backup: ${longDate(S.settings.lastBackup)}` : 'Nessun backup salvato', secBackup],
  ['info', 'Informazioni', () => `Versione ${VERSION}`, secInfo]
];
function renderDati() {
  const cur = SET_SECS.find(x => x[0] === ui.setSec);
  if (cur) return `<div class="subhead"><button class="back" data-act="setsec" data-v="" aria-label="Torna alle impostazioni">${svg(ICON.back)}</button><h1 class="date">${cur[1]}</h1></div>${cur[3]()}`;
  return `<section class="card setlist">${SET_SECS.map(x => `<button class="setrow" data-act="setsec" data-v="${x[0]}"><span><b>${x[1]}</b><small>${esc(x[2]())}</small></span>${svg('<path d="M9 6l6 6-6 6"/>')}</button>`).join('')}</section>`;
}
Object.assign(A, { setsec(el) { ui.setSec = el.dataset.v || null; render(false); } });
function importCard() {
  return `<section class="card"><h2>Importa una scheda</h2><p class="sub tight">Da un file o da un codice che ti ha inviato qualcuno.</p>
    <div class="btns"><label class="btn">Da file<input type="file" accept="application/json,.json" data-chg="wimport" hidden></label><button class="btn" data-act="wcodeask">Incolla un codice</button></div></section>`;
}
function renderScheda() { return renderSchedaBase() + importCard(); }

/* ================= 3.0: Alimentazione (dieta modificabile, dispensa, lista intelligente, barcode) ================= */
Object.assign(ui, { alimView: 'dispensa', pq: '', pf: 'tutti', pc: '', dietEdit: false, deType: 'train', scanMsg: '', cartScan: false, pkTarget: 'pantry' });
const U_MASS = { g: 1, kg: 1000 };
const fmtQ = (q, u) => `${fmtN(Math.round(q * 100) / 100)} ${u}`;
const gText = g => g >= 1000 ? `${fmtN(Math.round(g) / 1000)} kg` : `${fmtN(Math.round(g))} g`;
const normTxt = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const foodName = fid => (D.food[fid] ? D.food[fid].name : '');
const pantryItem = id => S.pantry.find(p => p.id === id);
const catLabel = cid => { const c = D.cats.find(x => x[0] === cid); return c ? c[1] : 'Altro'; };
const catOpts = cur => D.cats.map(c => `<option value="${c[0]}"${c[0] === cur ? ' selected' : ''}>${c[1]}</option>`).join('');
const unitOpts = cur => UNITS.map(u => `<option value="${u}"${u === cur ? ' selected' : ''}>${u}</option>`).join('');
const foodOpts = (cur, none) => (none ? `<option value="">${none}</option>` : '') + Object.keys(D.food).sort((a, b) => D.food[a].name.localeCompare(D.food[b].name, 'it')).map(f => `<option value="${f}"${f === cur ? ' selected' : ''}>${esc(D.food[f].name)}</option>`).join('');
const dtext = k => fromKey(k).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const daysTo = k => Math.round((fromKey(k) - fromKey(todayKey())) / 86400000);

/* ---- stato di una scorta ---- */
function pkState(p) {
  if (p.qty <= 0) return 'out';
  if (p.exp) { const d = daysTo(p.exp); if (d < 0) return 'exp'; if (d <= 3) return 'soon'; }
  return 'ok';
}
function pkBadge(p) {
  const s = pkState(p);
  if (s === 'out') return 'Esaurito';
  if (!p.exp) return '';
  const d = daysTo(p.exp);
  return d < 0 ? `Scaduto il ${dtext(p.exp)}` : d === 0 ? 'Scade oggi' : d === 1 ? 'Scade domani' : `Scade il ${dtext(p.exp)} (tra ${d} gg)`;
}

/* ---- tipologie ---- */
const kindFoods = kd => kd.foods.filter(f => D.food[f]);
const kindOfFood = fid => KINDS.find(k => k.foods.includes(fid)) || null;
function kindOfItem(it) {
  const ch = it.choices && it.choices.length ? it.choices : [it.food];
  if (ch.length > 1) {
    return KINDS.find(k => ch.every(f => k.foods.includes(f)))
      || { id: 'g:' + ch.slice().sort().join(','), label: ch.map(foodName).join(' / '), foods: ch, cat: (D.food[ch[0]] || {}).cat || 'dispensa' };
  }
  return kindOfFood(ch[0]);
}
const rowKey = fid => { const k = kindOfFood(fid); return k ? 'k:' + k.id : fid; };

/* ---- scorte di un alimento della dieta (cart = conta anche il carrello della spesa) ---- */
function stockOf(fid, cart) {
  const r = { g: 0, pz: 0, any: false, unconv: [], cg: 0 };
  const add = (p, inCart) => {
    if (p.fid !== fid || p.qty <= 0) return;
    r.any = true;
    const pieces = p.unit === 'pezzi' || p.unit === 'confezioni';
    let g = 0;
    if (U_MASS[p.unit]) g = p.qty * U_MASS[p.unit];
    else if (p.gper > 0) g = p.qty * p.gper;
    else if (!pieces) r.unconv.push(`${fmtQ(p.qty, p.unit)} di ${p.name}`);
    r.g += g; if (inCart) r.cg += g;
    if (pieces) { r.pz += p.qty; if (!(p.gper > 0)) r.unconv.push(`${fmtQ(p.qty, p.unit)} di ${p.name}`); }
  };
  S.pantry.forEach(p => add(p, false));
  if (cart) S.cart.forEach(p => add(p, true));
  return r;
}
function stockKind(kd, cart) {
  const r = { g: 0, pz: 0, any: false, unconv: [], cg: 0, by: [] };
  kindFoods(kd).forEach(f => {
    const s = stockOf(f, cart);
    r.g += s.g; r.pz += s.pz; r.cg += s.cg; r.any = r.any || s.any; r.unconv.push(...s.unconv);
    if (s.g > 0) r.by.push(`${foodName(f)} ${gText(s.g)}`);
  });
  return r;
}

/* ---- fabbisogno della dieta in un periodo (+ extra della settimana personalizzata) ---- */
function needForRange(from, to) {
  const tot = {};
  const add = (key, g, pz, qb, kind, tag) => {
    const t = tot[key] || (tot[key] = { g: 0, pz: 0, qb: false, req: 0, opt: 0, alt: false, kind: kind || null });
    t.g += g || 0; t.pz += pz || 0; if (qb) t.qb = true;
    if (tag === 'top') t.opt++; else t.req++;
    if (tag === 'alt') t.alt = true;
  };
  const addFood = (fid, g, pz, qb, tag) => {
    if (!D.food[fid]) return;
    const kd = kindOfFood(fid);
    add(kd ? 'k:' + kd.id : fid, g, pz, qb, kd, tag);
  };
  let k = from, n = 0;
  while (!S.shopx.only && k <= to && n++ < 62) {
    const rec = S.days[k];
    const forced = rec && (rec.type === 'train' || rec.type === 'rest');
    if (forced || S.week[wdIndex(fromKey(k))] !== 'off') {
      D.diet[dayType(k)].meals.forEach(m => m.items.forEach(it => {
        const kd = kindOfItem(it);
        if (kd && kindFoods(kd).length) add('k:' + kd.id, it.g, 0, false, kd, 'req');
        else addFood(itemFood(it), it.g, 0, false, it.choices ? 'alt' : 'req');
        const tp = itemTopping(it), ex = tp && D.toppings[tp] && D.toppings[tp].extra;
        if (ex) addFood(ex.food, 0, ex.pz, ex.qb, 'top');
      }));
    }
    k = addDays(k, 1);
  }
  S.shopx.extra.forEach(e => addFood(e.fid, e.g, 0, false, 'req'));
  return tot;
}
function presetEnd(v, t) {
  if (v === 'oggi') return t;
  if (v === 'sett') return addDays(t, 6 - wdIndex(fromKey(t)));
  if (v === 'mese') { const d = fromKey(t); return keyOf(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
  return addDays(t, +v - 1);
}
function shopRange() {
  const sx = S.shopx, t = todayKey();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sx.from) || !/^\d{4}-\d{2}-\d{2}$/.test(sx.to) || sx.to < t || sx.from > sx.to) { sx.from = t; sx.to = addDays(t, 6); }
  return [sx.from, sx.to];
}
function shopRows() {
  const [from, to] = shopRange(), sx = S.shopx, tot = needForRange(from, to);
  return Object.keys(tot).map(key => {
    const t = tot[key], kd = t.kind, st = kd ? stockKind(kd, true) : stockOf(key, true);
    let buyG = Math.max(0, t.g - st.g), buyPz = Math.max(0, t.pz - st.pz);
    const qbOnly = !t.g && !t.pz;
    const covered = qbOnly ? st.any : (buyG <= 0 && buyPz <= 0);
    if (sx.qty[key] != null && !covered) { if (t.g || !t.pz) buyG = sx.qty[key]; else buyPz = sx.qty[key]; }
    return { fid: key, kind: kd, name: kd ? kd.label : foodName(key), cat: kd ? kd.cat : D.food[key].cat, t, st, buyG, buyPz, qbOnly, covered };
  }).sort((a, b) => a.name.localeCompare(b.name, 'it'));
}
function buyText(r) {
  const parts = [];
  if (r.buyG > 0) parts.push(gText(r.buyG));
  if (r.buyPz > 0) parts.push(`${fmtN(r.buyPz)} ${r.buyPz > 1 ? 'scatolette' : 'scatoletta'}`);
  return parts.length ? parts.join(' + ') : 'q.b.';
}
function needText(r) {
  const parts = [];
  if (r.t.g) parts.push(gText(r.t.g));
  if (r.t.pz) parts.push(`${fmtN(r.t.pz)} ${r.t.pz > 1 ? 'scatolette' : 'scatoletta'}`);
  return parts.length ? parts.join(' + ') : 'q.b.';
}
function haveText(r) {
  const parts = [];
  if (r.st.g) parts.push(gText(r.st.g));
  if (r.st.pz) parts.push(`${fmtN(r.st.pz)} pz`);
  const base = parts.length ? parts.join(' + ') : 'niente';
  return r.st.cg > 0 ? `${base} (di cui ${gText(r.st.cg)} nel carrello)` : base;
}
function rowSmall(r) {
  return `Serve ${needText(r)} · in casa ${haveText(r)}${r.kind && r.st.by.length ? ` — ${esc(r.st.by.join(', '))}` : ''}${r.st.unconv.length ? ` · non convertibile: ${esc(r.st.unconv.join(', '))}` : ''}`;
}

/* ---- dispensa ---- */
function pkRows() {
  const q = normTxt(ui.pq);
  let list = S.pantry.filter(p => !q || normTxt(`${p.name} ${p.brand} ${p.loc} ${p.note} ${p.barcode}`).includes(q));
  if (ui.pf === 'scad') list = list.filter(p => ['exp', 'soon'].includes(pkState(p)));
  else if (ui.pf === 'esaur') list = list.filter(p => pkState(p) === 'out');
  if (ui.pc) list = list.filter(p => p.cat === ui.pc);
  list.sort((a, b) => a.name.localeCompare(b.name, 'it'));
  if (!S.pantry.length) return '<p class="empty">La dispensa è vuota. Aggiungi quello che hai in casa: poi la lista della spesa comprerà solo la differenza.</p>';
  if (!list.length) return '<p class="empty">Nessun prodotto con questi filtri.</p>';
  return `<ul class="pklist">${list.map(p => {
    const st = pkState(p), b = pkBadge(p);
    return `<li class="pk ${st}"><button class="pkmain" data-act="pkedit" data-id="${p.id}" aria-label="Modifica ${esc(p.name)}"><b>${esc(p.name)}</b><small>${esc([p.brand, catLabel(p.cat), p.loc].filter(Boolean).join(' · '))}</small>${b ? `<em class="pkb ${st}">${esc(b)}</em>` : ''}</button>
      <div class="pkr"><b class="pkq">${esc(fmtQ(p.qty, p.unit))}</b><button class="btn small" data-act="pkcons" data-id="${p.id}"${p.qty <= 0 ? ' disabled' : ''}>Consumato</button></div></li>`;
  }).join('')}</ul>`;
}
function renderDispensa() {
  const fb = (v, l) => `<button class="chip${ui.pf === v ? ' on' : ''}" data-act="pkfilter" data-v="${v}" aria-pressed="${ui.pf === v}">${l}</button>`;
  const nOut = S.pantry.filter(p => pkState(p) === 'out').length, nSoon = S.pantry.filter(p => ['exp', 'soon'].includes(pkState(p))).length;
  return `<div class="btns"><button class="btn solid" data-act="pkadd">Aggiungi prodotto</button></div>
    <input type="search" class="dsearch" data-inp="pksearch" value="${esc(ui.pq)}" placeholder="Cerca in dispensa" aria-label="Cerca in dispensa">
    <div class="chips">${fb('tutti', 'Tutti')}${fb('scad', `In scadenza${nSoon ? ' (' + nSoon + ')' : ''}`)}${fb('esaur', `Esauriti${nOut ? ' (' + nOut + ')' : ''}`)}
      <select class="chipsel" data-chg="pkcat" aria-label="Categoria"><option value="">Tutte le categorie</option>${catOpts(ui.pc)}</select></div>
    <div id="pklist">${pkRows()}</div>
    <p class="sub tight">La dispensa sono le scorte vere, non la dieta. Per far contare un prodotto nella lista della spesa, collegalo a un alimento della dieta.</p>`;
}
function renderScadenze() {
  const items = S.pantry.filter(p => p.exp && p.qty > 0).sort((a, b) => (a.exp < b.exp ? -1 : 1));
  if (!items.length) return '<p class="empty">Nessun prodotto con una scadenza. Aggiungila quando inserisci o modifichi un prodotto.</p>';
  const grp = [['Scaduti', p => daysTo(p.exp) < 0], ['Entro 3 giorni', p => daysTo(p.exp) >= 0 && daysTo(p.exp) <= 3], ['Entro 7 giorni', p => daysTo(p.exp) > 3 && daysTo(p.exp) <= 7], ['Entro 30 giorni', p => daysTo(p.exp) > 7 && daysTo(p.exp) <= 30], ['Più avanti', p => daysTo(p.exp) > 30]];
  return grp.map(([l, f]) => { const l2 = items.filter(f); return l2.length ? `<section class="shop"><h2>${l}</h2><ul class="pklist">${l2.map(p => `<li class="pk ${pkState(p)}"><button class="pkmain" data-act="pkedit" data-id="${p.id}"><b>${esc(p.name)}</b><em class="pkb ${pkState(p)}">${esc(pkBadge(p))}</em></button><div class="pkr"><b class="pkq">${esc(fmtQ(p.qty, p.unit))}</b><button class="btn small" data-act="pkcons" data-id="${p.id}">Consumato</button></div></li>`).join('')}</ul></section>` : ''; }).join('');
}

/* ---- scheda prodotto (aggiungi / modifica / conferma dopo la scansione) ---- */
function guessCat(text) {
  const t = normTxt(text);
  if (/fish|pesce|tonno|tuna|salmon|salmone|merluzzo/.test(t)) return 'pesce';
  if (/egg|uova|uovo|salum|prosciutto|ham|cured|affettat|bresaola|tacchino/.test(t)) return 'uova';
  if (/meat|carne|poultry|chicken|pollo|manzo|maiale|hamburger|bovin/.test(t)) return 'carne';
  if (/fruit|vegetable|frutta|verdur|legume|insalata|banan|mela/.test(t)) return 'frutta';
  if (/bread|pane|bakery|panino|focaccia/.test(t)) return 'pane';
  return 'dispensa';
}
const FOOD_ALIAS = [[/\bolio\b/, 'olio'], [/verdur|insalata|spinac|rucola/, 'verdure'], [/pisell/, 'piselli'], [/avena/, 'avena'], [/banan/, 'banane'], [/albume|\buova?\b|\buovo\b/, 'albume'],
  [/passata|pelati|polpa di pomodoro/, 'passata'], [/tonno/, 'tonno'], [/panin|\bpane\b/, 'panino'], [/fesa/, 'fesa'], [/pollo/, 'pollo'], [/tacchino/, 'tacchino'], [/lonza/, 'lonza'], [/coniglio/, 'coniglio'],
  [/merluzzo/, 'merluzzo'], [/spigola/, 'spigola'], [/orata/, 'orata'], [/\bspada\b/, 'spada'], [/cernia/, 'cernia'], [/capon/, 'capone'], [/dentice/, 'dentice'], [/calamar/, 'calamari'], [/polp[oi]\b/, 'polpo'],
  [/hamburger/, 'hamburger'], [/manzo|bovino|carne rossa/, 'manzo'], [/basmati/, 'basmati'], [/integral/, 'integrale'], [/\briso\b/, 'riso']];
function guessFid(name, loose = true) {
  const t = ' ' + normTxt(name) + ' ';
  let best = '', len = 0;
  Object.keys(D.food).forEach(f => { const n = normTxt(D.food[f].name); if (n && t.includes(' ' + n + ' ') && n.length > len) { best = f; len = n.length; } });
  if (best || !loose) return best;
  const hit = FOOD_ALIAS.find(([re, f]) => D.food[f] && re.test(t));
  return hit ? hit[1] : '';
}
function pkForm(d, isNew) {
  const pack = d.pack;
  return `<div class="sheet tall" role="dialog" aria-modal="true" aria-labelledby="pkt"><h2 id="pkt">${isNew ? 'Nuovo prodotto' : 'Modifica prodotto'}</h2>
    ${d.banner ? `<p class="sub tight warnbox">${esc(d.banner)}</p>` : ''}
    <input id="pk-name" value="${esc(d.name || '')}" placeholder="Nome del prodotto" aria-label="Nome del prodotto" autocomplete="off">
    <input id="pk-brand" value="${esc(d.brand || '')}" placeholder="Marca (facoltativa)" aria-label="Marca">
    ${pack ? `<div class="inline pkpack"><label class="field"><input id="pk-n" inputmode="decimal" value="${esc(String(pack.n))}" data-inp="pkpack" aria-label="Numero di confezioni"><span>conf.</span></label><span>×</span><label class="field"><input id="pk-c" inputmode="decimal" value="${esc(String(pack.c))}" data-inp="pkpack" aria-label="Contenuto di una confezione"><span>${esc(pack.u)}</span></label></div>` : ''}
    <div class="inline"><label class="field"><input id="pk-qty" inputmode="decimal" value="${d.qty != null ? esc(fmtN(d.qty)) : ''}" placeholder="Quantità" aria-label="Quantità disponibile"><span></span></label>
      <select id="pk-unit" aria-label="Unità">${unitOpts(d.unit || 'g')}</select></div>
    <label class="sel"><span>Categoria</span><select id="pk-cat">${catOpts(d.cat || 'dispensa')}</select></label>
    <label class="sel"><span>Scadenza (facoltativa)</span><input id="pk-exp" type="date" value="${esc(d.exp || '')}"></label>
    <label class="sel"><span>Corrisponde a un alimento della dieta?${d.fidHint ? ' (suggerito, controlla)' : ''}</span><select id="pk-fid">${foodOpts(d.fid || '', 'Nessuno')}</select></label>
    <label class="sel"><span>Peso di 1 unità in grammi (facoltativo)</span><input id="pk-gper" inputmode="decimal" value="${d.gper ? esc(fmtN(d.gper)) : ''}" placeholder="es. 150 per 1 pezzo" aria-label="Grammi per unità"></label>
    <input id="pk-loc" value="${esc(d.loc || '')}" placeholder="Dove lo tieni (facoltativo)" aria-label="Posizione">
    <input id="pk-note" value="${esc(d.note || '')}" placeholder="Note (facoltative)" aria-label="Note">
    <input id="pk-bc" inputmode="numeric" value="${esc(d.barcode || '')}" placeholder="Codice a barre (facoltativo)" aria-label="Codice a barre">
    <div class="sheet-btns"><button class="btn solid" data-act="pksave">Salva</button><button class="btn" data-act="pkcancel">Annulla</button>
      ${isNew ? '' : '<button class="btn danger" data-act="pkdel">Elimina</button>'}</div></div>`;
}
function openPk(d, isNew, target) { ui.pkEdit = isNew ? null : d.id; ui.pkSrc = d.src || null; ui.pkTarget = target || 'pantry'; openAsk('pk', pkForm(d, isNew)); }
function readPk() {
  const g = id => $('#' + id, askEl).value.trim();
  const pcEl = $('#pk-c', askEl);
  return { pc: pcEl ? num(pcEl.value) : null, name: g('pk-name'), brand: g('pk-brand'), qty: num(g('pk-qty')), unit: g('pk-unit'), cat: g('pk-cat'), exp: g('pk-exp'), fid: g('pk-fid'), gper: num(g('pk-gper')), loc: g('pk-loc'), note: g('pk-note'), barcode: g('pk-bc').replace(/\D/g, '') };
}
function mergeQty(p, qty, unit) {
  const f = U_MASS[p.unit] && U_MASS[unit] ? U_MASS[unit] / U_MASS[p.unit] : (p.unit === unit ? 1 : null);
  if (f == null) return false;
  p.qty = Math.round((p.qty + qty * f) * 1000) / 1000; return true;
}
function rememberBarcode(p, pc) {
  if (!p.barcode) return;
  const pcv = pc > 0 ? pc : (p.unit === 'pezzi' || p.unit === 'confezioni') ? 1 : null;
  S.bcCache[p.barcode] = { name: p.name, brand: p.brand, cat: p.cat, fid: p.fid, unit: p.unit, gper: p.gper, pc: pcv };
  const ks = Object.keys(S.bcCache); if (ks.length > 300) delete S.bcCache[ks[0]];
}

/* ---- aggiornamento automatico della dispensa dalla lista ---- */
function addStock(fid, name, cat, qty, unit) {
  const cand = S.pantry.find(p => p.fid === fid && ((U_MASS[p.unit] && U_MASS[unit]) || p.unit === unit));
  if (cand) { mergeQty(cand, qty, unit); return { id: cand.id, qty, unit, created: false }; }
  const p = cleanPantry({ id: uid(), name, qty, unit, cat, fid });
  S.pantry.push(p);
  return { id: p.id, qty, unit, created: true };
}
function undoStock(a) {
  const p = pantryItem(a.id); if (!p) return;
  mergeQty(p, -a.qty, a.unit);
  if (p.qty < 0) p.qty = 0;
  if (a.created && p.qty <= 0.0001) S.pantry = S.pantry.filter(x => x.id !== p.id);
}

/* ---- carrello ---- */
function renderCart() {
  const n = S.cart.length;
  return `<section class="card cart"><h2>Carrello della spesa</h2>
    ${n ? `<ul class="pklist">${S.cart.map(p => `<li class="pk ok"><button class="pkmain" data-act="cartedit" data-id="${p.id}" aria-label="Modifica ${esc(p.name)}"><b>${esc(p.name)}</b><small>${esc([p.brand, p.fid ? 'conta come ' + foodName(p.fid) : 'non collegato alla dieta'].filter(Boolean).join(' · '))}</small></button>
      <div class="pkr"><b class="pkq">${esc(fmtQ(p.qty, p.unit))}</b><button class="btn small" data-act="cartdel" data-id="${p.id}">Togli</button></div></li>`).join('')}</ul>` : '<p class="sub tight">Vuoto. Scansiona i prodotti mentre fai la spesa: scalano subito quello che manca e a fine spesa vanno in dispensa.</p>'}
    <div class="btns"><button class="btn solid" data-act="cartscan">Scansiona prodotti</button>${n ? '<button class="btn" data-act="cartdone">Ho finito la spesa</button>' : ''}</div>
    <div class="btns"><button class="btn" data-act="cartadd">Aggiungi a mano</button>${n ? '<button class="btn danger" data-act="cartclear">Svuota</button>' : ''}</div></section>`;
}
function renderExtra() {
  const sx = S.shopx;
  return `<section class="card"><h2>Lista personalizzata</h2>
    <p class="sub tight">Aggiungi alimenti e grammi alla dieta di questo periodo, oppure usa solo la tua lista.</p>
    <ul class="list shopx">${sx.extra.map(e => `<li class="nobox"><span class="nm">${esc(foodName(e.fid))}</span><b class="q">${gText(e.g)}</b><span class="acts"><button class="lnk" data-act="sxdel" data-id="${e.id}">Togli</button></span></li>`).join('') || '<li class="nobox"><span class="nm sub">Nessun extra.</span></li>'}</ul>
    <div class="inline"><select id="sx-food" aria-label="Alimento">${foodOpts('')}</select><label class="field"><input id="sx-g" inputmode="decimal" placeholder="Quantità" aria-label="Grammi"><span>g</span></label></div>
    <div class="btns"><button class="btn" data-act="sxadd">Aggiungi</button></div>
    <label class="setting"><span>Usa solo la mia lista (senza la dieta)</span><input type="checkbox" data-chg="sxonly"${sx.only ? ' checked' : ''} aria-label="Usa solo la mia lista"></label></section>`;
}
function kindPref(r) {
  const fs = kindFoods(r.kind);
  let best = '', g = 0;
  fs.forEach(f => { const x = stockOf(f).g; if (x > g) { g = x; best = f; } });
  if (best) return best;
  const used = Object.values(S.choices).find(c => fs.includes(c));
  return used || fs[0];
}
function kindSheet(r, mode) {
  ui.kb = { key: r.fid, mode };
  const pref = kindPref(r), miss = Math.max(0, Math.round(r.t.g - r.st.g));
  openAsk('kbuy', `<div class="sheet tall" role="dialog" aria-modal="true" aria-labelledby="kbt"><h2 id="kbt">${mode === 'have' ? 'Ho già' : 'Preso'}: ${esc(r.name)}</h2>
    <p class="sub tight">${mode === 'have' ? 'Quale alimento hai in casa e quanto?' : 'Quale hai preso e quanto?'} Servono ${needText(r)}, in casa ${haveText(r)}.</p>
    <label class="sel"><span>Alimento</span><select id="kb-food">${kindFoods(r.kind).map(f => `<option value="${f}"${f === pref ? ' selected' : ''}>${esc(foodName(f))}</option>`).join('')}</select></label>
    <div class="inline"><label class="field"><input id="kb-qty" inputmode="decimal" value="${miss ? fmtN(miss) : ''}" placeholder="Quantità" aria-label="Quantità"><span>g</span></label></div>
    <label class="sel"><span>Scadenza (facoltativa)</span><input id="kb-exp" type="date"></label>
    <div class="sheet-btns"><button class="btn solid" data-act="kbsave">In dispensa</button>${mode === 'have' ? '' : '<button class="btn" data-act="kbonly">Solo spunta</button>'}<button class="btn" data-act="swclose">Annulla</button></div></div>`);
}

/* ---- lista intelligente ---- */
function renderLista() {
  const [from, to] = shopRange(), sx = S.shopx, rows = shopRows();
  const todo = rows.filter(r => !r.covered && !sx.skip[r.fid] && !sx.checked[r.fid]);
  const done = Object.keys(sx.checked).filter(fid => rows.some(r => r.fid === fid)).map(fid => ({ fid, ...sx.checked[fid] }));
  const cov = rows.filter(r => (r.covered || sx.skip[r.fid]) && !sx.checked[r.fid]);
  const rowHtml = r => `<li><button class="box" data-act="sbuy" data-id="${r.fid}" aria-pressed="false" aria-label="Preso: ${esc(r.name)}"></button>
    <span class="nm">${esc(r.name)}${r.kind ? ' <i class="tag">a tua scelta</i>' : ''}${r.t.alt ? ' <i class="tag">alternativa scelta</i>' : ''}${r.t.opt && !r.t.req ? ' <i class="tag">opzionale</i>' : ''}<small>${rowSmall(r)}</small></span>
    <b class="q">${buyText(r)}</b><span class="acts"><button class="lnk" data-act="sqty" data-id="${r.fid}">Cambia quantità</button><button class="lnk" data-act="sskip" data-id="${r.fid}">Ho già</button></span></li>`;
  const groups = D.cats.map(([cid, l]) => ({ l, items: todo.filter(r => r.cat === cid) })).filter(g => g.items.length);
  const man = sx.manual;
  const nBuy = todo.length + man.filter(m => !m.done).length;
  const t0 = todayKey(), pto = presetEnd, cur = (sx.pre && from === t0 && to === pto(sx.pre, t0)) ? sx.pre : ['oggi', '3', '7', 'sett', 'mese'].find(v => from === t0 && to === pto(v, t0));
  const pre = (v, l) => `<button class="chip${cur === v ? ' on' : ''}" data-act="sxpre" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`;
  return `${renderCart()}<section class="card"><h2>Periodo</h2>
      <div class="inline"><label class="sel"><span>Dal</span><input type="date" data-chg="sxfrom" value="${from}"></label><label class="sel"><span>Al</span><input type="date" data-chg="sxto" value="${to}"></label></div>
      <div class="chips">${pre('oggi', 'Oggi')}${pre('3', '3 giorni')}${pre('7', '7 giorni')}${pre('sett', 'Questa settimana')}${pre('mese', 'Questo mese')}</div>
      <p class="sub tight">${nBuy ? `Da comprare: ${nBuy} ${nBuy === 1 ? 'articolo' : 'articoli'}.` : 'Non devi comprare niente per questo periodo.'} Quantità = serve − in dispensa − carrello. Carne bianca e pesce non grasso contano insieme: compri quello che vuoi.</p></section>
    ${groups.map(g => `<section class="shop"><h2>${g.l}</h2><ul class="list shopx">${g.items.map(rowHtml).join('')}</ul></section>`).join('')}
    ${renderExtra()}
    <section class="shop"><h2>Aggiunti a mano</h2><ul class="list shopx">${man.map(m => `<li class="${m.done ? 'got' : ''}"><button class="box" data-act="smdone" data-id="${m.id}" aria-pressed="${!!m.done}" aria-label="Preso: ${esc(m.name)}"></button><span class="nm">${esc(m.name)}</span><b class="q">${m.qty ? esc(fmtQ(m.qty, m.unit)) : ''}</b><span class="acts"><button class="lnk" data-act="smdel" data-id="${m.id}">Togli</button></span></li>`).join('') || '<li class="nobox"><span class="nm sub">Niente.</span></li>'}</ul>
      <div class="inline"><input id="sm-name" placeholder="Aggiungi un articolo" aria-label="Nome articolo"><label class="field"><input id="sm-qty" inputmode="decimal" placeholder="Qtà" aria-label="Quantità"><span></span></label><select id="sm-unit" aria-label="Unità">${unitOpts('pezzi')}</select></div>
      <div class="btns"><button class="btn" data-act="smadd">Aggiungi</button></div></section>
    ${done.length ? `<section class="shop"><h2>Presi</h2><ul class="list shopx">${done.map(r => `<li class="got"><button class="box" data-act="sbuy" data-id="${r.fid}" aria-pressed="true" aria-label="Rimetti: ${esc(r.name)}"></button><span class="nm">${esc(r.name)}</span><b class="q">${esc(r.text)}</b></li>`).join('')}</ul></section>` : ''}
    ${cov.length ? `<section class="shop"><h2>Coperti dalla dispensa o già in casa</h2><ul class="list shopx">${cov.map(r => `<li class="nobox"><span class="nm">${esc(r.name)}<small>${rowSmall(r)}</small></span><button class="lnk" data-act="sskip" data-id="${r.fid}">${sx.skip[r.fid] ? 'Rimetti in lista' : ''}</button></li>`).join('')}</ul></section>` : ''}
    <label class="setting"><span>Aggiorna la dispensa in automatico</span><input type="checkbox" data-chg="autopantry"${S.settings.autoPantry ? ' checked' : ''} aria-label="Aggiorna la dispensa in automatico"></label>
    <p class="sub tight">${S.settings.autoPantry ? 'Spuntando un articolo lo aggiungo alla dispensa con la quantità da comprare; con "Ho già" porto la scorta a quanto serve. Puoi annullare, o togliere la spunta.' : 'Quando spunti un articolo ti chiedo quanto ne hai preso e la scadenza.'}</p>
    <div class="btns"><button class="btn solid" data-act="scopy">Copia la lista</button><button class="btn" data-act="sclear">Azzera le spunte</button></div>`;
}

/* ---- schermata Alimentazione ---- */
function renderAlim() {
  const v = ui.alimView, b = (id, l) => `<button class="${v === id ? 'on' : ''}" data-act="alimv" data-v="${id}" aria-pressed="${v === id}">${l}</button>`;
  const body = v === 'lista' ? renderLista() : v === 'scad' ? renderScadenze() : renderDispensa();
  return `<div class="alim"><header class="top"><h1>Dispensa</h1><p class="sub">Scorte, lista della spesa intelligente e scadenze.</p></header>
    <div class="seg three" role="group" aria-label="Sezioni">${b('dispensa', 'Dispensa')}${b('lista', 'Lista')}${b('scad', 'Scadenze')}</div>${body}</div>`;
}
screens.alim = renderAlim;

/* ---- editor della dieta ---- */
function ensureCustom() {
  if (!S.dietCustom) { S.dietCustom = JSON.parse(JSON.stringify(DIET0)); D.diet = S.dietCustom; }
}
function renderDietEdit() {
  const t = ui.deType, dd = D.diet[t];
  const seg = (v, l) => `<button class="${t === v ? 'on' : ''}" data-act="detype" data-v="${v}" aria-pressed="${t === v}">${l}</button>`;
  const lab = { train: 'allenamento', rest: 'riposo', off: 'escluso' }, sym = { train: 'A', rest: 'R', off: '–' };
  const wk = S.week.map((x, i) => `<button class="wd t-${x}" data-act="wk" data-i="${i}" aria-label="${DAYS_FULL[i]}: ${lab[x] || 'escluso'}"><span class="dn">${DAYS[i]}</span><span class="st">${sym[x] || '–'}</span></button>`).join('');
  const meals = dd.meals.map((m, mi) => `<section class="card de-meal"><div class="inline"><input data-chg="dm" data-f="name" data-mi="${mi}" value="${esc(m.name)}" aria-label="Nome del pasto"><input class="de-time" data-chg="dm" data-f="time" data-mi="${mi}" value="${esc(m.time || '')}" placeholder="Orario" aria-label="Orario"></div>
    ${m.items.map((it, ii) => { const ch = it.choices || null, main = ch ? ch[0] : it.food;
      return `<div class="de-item"><div class="inline"><select data-chg="di" data-f="food" data-mi="${mi}" data-ii="${ii}" aria-label="Alimento">${foodOpts(main)}<option value="__new">＋ Nuovo alimento…</option></select>
        <label class="field"><input data-chg="di" data-f="g" data-mi="${mi}" data-ii="${ii}" inputmode="decimal" value="${it.g}" aria-label="Quantità in grammi"><span>g</span></label>
        <button class="lnk danger" data-act="didel" data-mi="${mi}" data-ii="${ii}" aria-label="Togli ${esc(foodName(main))}">Togli</button></div>
        ${ch ? `<div class="chips de-alt"><span class="sub">Alternative:</span>${ch.slice(1).map((c, ai) => `<button class="chip" data-act="dialtdel" data-mi="${mi}" data-ii="${ii}" data-ai="${ai + 1}" aria-label="Togli alternativa ${esc(foodName(c))}">${esc(foodName(c))} ✕</button>`).join('')}</div>` : ''}
        <select class="de-addalt" data-chg="dialt" data-mi="${mi}" data-ii="${ii}" aria-label="Aggiungi alternativa"><option value="">＋ Aggiungi alternativa…</option>${foodOpts('', '').replace(/^/, '')}</select></div>`; }).join('')}
    <div class="btns"><button class="btn" data-act="diadd" data-mi="${mi}">Aggiungi alimento</button><button class="btn danger" data-act="mdel" data-mi="${mi}">Elimina pasto</button></div>
    <input data-chg="dm" data-f="note" data-mi="${mi}" value="${esc(m.note || '')}" placeholder="Note del pasto (facoltative)" aria-label="Note del pasto"></section>`).join('');
  return `<div class="dedit"><div class="subhead"><button class="back" data-act="deback" aria-label="Torna alla dieta">${svg(ICON.back)}</button><h1 class="date">Modifica la dieta</h1></div>
    <div class="seg" role="group" aria-label="Tipo di giorno">${seg('train', 'Allenamento')}${seg('rest', 'Riposo')}</div>
    <p class="sub tight">Cosa mangiare e quanto: le quantità sono solo quelle che scrivi tu. Obiettivi di calorie e macro del piano non cambiano. Gli alimenti nuovi non hanno valori nutrizionali, quindi le stime li contano come zero.</p>
    <section class="card"><h2>Giorni della settimana</h2><div class="week" role="group" aria-label="Settimana">${wk}</div><p class="legend">A allenamento, R riposo, il trattino esclude il giorno dalla spesa.</p></section>
    ${meals}
    <div class="btns"><button class="btn solid" data-act="madd">Aggiungi pasto</button><button class="btn" data-act="foodnew">Nuovo alimento</button></div>
    <section class="card"><h2>Carica la dieta</h2><p class="sub tight">Da un file (Word .docx, testo, oppure l'esportazione di questa app) o incollando il testo. Prima ti mostro cosa ho capito: la dieta cambia solo se confermi.</p>
      <div class="btns"><label class="btn">Da file<input type="file" accept=".docx,.txt,.md,.csv,.json,text/plain,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document" data-chg="dietfile" hidden></label><button class="btn" data-act="dietpaste">Incolla il testo</button><button class="btn" data-act="dietexp">Esporta la dieta</button></div></section>
    ${S.dietCustom ? '<div class="btns"><button class="btn danger" data-act="derestore">Ripristina la dieta originale</button></div>' : ''}</div>`;
}
const dedit = el => { const t = ui.deType; ensureCustom(); return [D.diet[t], +el.dataset.mi, +el.dataset.ii]; };
function foodSheet(ctx) {
  ui.foodCtx = ctx || null;
  openAsk('food', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="fdt"><h2 id="fdt">Nuovo alimento</h2>
    <input id="fd-name" placeholder="Nome dell'alimento" aria-label="Nome dell'alimento" autocomplete="off">
    <label class="sel"><span>Categoria</span><select id="fd-cat">${catOpts('dispensa')}</select></label>
    <div class="sheet-btns"><button class="btn solid" data-act="foodsave">Aggiungi</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
}

/* ---- barcode ---- */
const SCAN = { stream: null, timer: 0, on: false, det: null, reader: null, hints: null };
function loadZX() {
  return new Promise((res, rej) => {
    if (window.ZXing) return res(window.ZXing);
    const s = document.createElement('script'); s.src = 'zxing.min.js';
    s.onload = () => (window.ZXing ? res(window.ZXing) : rej(new Error('zx'))); s.onerror = () => rej(new Error('zx'));
    document.head.appendChild(s);
  });
}
function stopScan() {
  SCAN.on = false; clearTimeout(SCAN.timer);
  if (SCAN.stream) { SCAN.stream.getTracks().forEach(t => t.stop()); SCAN.stream = null; }
  const v = $('#scv'); if (v) { try { v.pause(); v.srcObject = null; } catch (e) { /* niente */ } }
}
function scanMsg(t, bad) { const e = $('#scmsg'); if (e) { e.textContent = t; e.classList.toggle('warn', !!bad); } }
function scanSheet(cart) {
  ui.cartScan = !!cart; SCAN.last = null;
  openAsk('scan', `<div class="sheet tall scan" role="dialog" aria-modal="true" aria-labelledby="sct"><h2 id="sct">${cart ? 'Fai la spesa' : 'Scansiona il codice a barre'}</h2>
    <div class="scanbox"><video id="scv" playsinline muted autoplay></video><i class="scanline"></i></div>
    <p id="scmsg" class="sub tight" role="status">Avvio della fotocamera…</p>
    ${cart ? '<p id="sccart" class="sub tight scart"></p>' : ''}
    <div class="inline"><input id="sc-code" inputmode="numeric" placeholder="Oppure scrivi il codice" aria-label="Codice a barre"><button class="btn solid" data-act="sccode">${cart ? 'Aggiungi' : 'Cerca'}</button></div>
    <div class="sheet-btns"><label class="btn">Da foto<input type="file" accept="image/*" capture="environment" data-chg="scphoto" hidden></label><button class="btn${cart ? ' solid' : ''}" data-act="scclose">${cart ? 'Fine' : 'Annulla'}</button></div></div>`);
  if (cart) cartLine();
  startScan();
}
async function startScan() {
  const md = navigator.mediaDevices;
  if (!md || !md.getUserMedia) return scanMsg('La fotocamera non è disponibile qui (serve HTTPS e un browser recente). Usa "Da foto" o scrivi il codice.', true);
  try {
    SCAN.stream = await md.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
  } catch (e) {
    const n = e && e.name;
    return scanMsg(n === 'NotAllowedError' || n === 'SecurityError' ? 'Permesso alla fotocamera negato. Consentilo dalle impostazioni del browser, oppure usa "Da foto" o scrivi il codice.' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'Nessuna fotocamera trovata. Usa "Da foto" o scrivi il codice.' : 'Non riesco ad aprire la fotocamera. Usa "Da foto" o scrivi il codice.', true);
  }
  const v = $('#scv');
  if (!v || !askEl || askKind !== 'scan') return stopScan();
  v.srcObject = SCAN.stream; v.muted = true;
  try { await v.play(); } catch (e) { /* alcuni browser avviano da soli */ }
  SCAN.on = true; scanMsg('Inquadra il codice a barre, ben illuminato e fermo.');
  try {
    if ('BarcodeDetector' in window) SCAN.det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
  } catch (e) { SCAN.det = null; }
  if (!SCAN.det) { try { await loadZX(); } catch (e) { return scanMsg('Lettore di codici non caricato (serve la connessione la prima volta). Scrivi il codice a mano.', true); } }
  scanLoop();
}
function zxReader() {
  if (!SCAN.reader) {
    const Z = window.ZXing, h = new Map();
    h.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
    h.set(Z.DecodeHintType.TRY_HARDER, true);
    SCAN.reader = new Z.MultiFormatReader(); SCAN.hints = h;
  }
  return SCAN.reader;
}
function zxDecode(canvas) {
  const Z = window.ZXing, r = zxReader();
  try { return r.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas))), SCAN.hints).getText(); } catch (e) { return null; }
}
async function scanLoop() {
  if (!SCAN.on) return;
  const v = $('#scv');
  if (!v) return stopScan();
  let code = null;
  try {
    if (v.readyState >= 2 && v.videoWidth) {
      if (SCAN.det) { const r = await SCAN.det.detect(v); if (r && r.length) code = r[0].rawValue; }
      else {
        const c = document.createElement('canvas'), sc = Math.min(1, 1000 / v.videoWidth);
        c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); code = zxDecode(c);
      }
    }
  } catch (e) { code = null; }
  if (code && SCAN.on) return gotCode(code);
  SCAN.timer = setTimeout(scanLoop, 220);
}
async function decodePhoto(file) {
  scanMsg('Leggo la foto…');
  let bmp;
  try { bmp = await createImageBitmap(file); } catch (e) {
    bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); }).catch(() => null);
  }
  if (!bmp) return scanMsg('Non riesco ad aprire la foto.', true);
  try { await loadZX(); } catch (e) { return scanMsg('Lettore di codici non caricato (serve la connessione la prima volta). Scrivi il codice a mano.', true); }
  const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight;
  for (const maxw of [1600, 1000, 700]) {
    const sc = Math.min(1, maxw / w0), c = document.createElement('canvas');
    c.width = Math.round(w0 * sc); c.height = Math.round(h0 * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const code = zxDecode(c); if (code) return gotCode(code);
  }
  scanMsg('Codice non letto. Avvicinati, evita i riflessi, oppure scrivilo a mano.', true);
}
function validCode(c) {
  c = String(c || '').replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(c.length)) return '';
  return c;
}
async function gotCode(raw) {
  const code = validCode(raw);
  if (!code) { if (SCAN.on) { scanMsg('Codice non valido: riprova.', true); SCAN.timer = setTimeout(scanLoop, 600); } else scanMsg('Il codice deve avere 8, 12 o 13 cifre.', true); return; }
  if (ui.cartScan) return gotCodeCart(code);
  stopScan();
  try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* niente */ }
  scanMsg(`Codice ${code}: cerco il prodotto…`);
  const d = await lookupProduct(code);
  if (!askEl || askKind !== 'scan') return;
  closeAsk(); openPk(d, true);
}

/* ---- carrello della spesa: scansione continua ---- */
function cartAdd(d) {
  const ex = d.barcode && S.cart.find(p => p.barcode === d.barcode && ((U_MASS[p.unit] && U_MASS[d.unit]) || p.unit === d.unit));
  if (ex && mergeQty(ex, d.qty, d.unit)) { if (d.exp && (!ex.exp || d.exp < ex.exp)) ex.exp = d.exp; return ex; }
  const p = cleanPantry({ ...d, id: uid() });
  S.cart.push(p); return p;
}
function cartAuto(d) {
  if (!d.fid || !D.food[d.fid] || !(d.src === 'own' || d.fidStrong) || !d.pack || !(d.pack.c > 0)) return null;
  const u = d.pack.u, conv = U_MASS[u] || ((u === 'ml' || u === 'L' || u === 'pezzi' || u === 'confezioni') && d.gper > 0);
  if (!conv) return null;
  return cartAdd({ name: d.name, brand: d.brand, qty: d.pack.c * (d.pack.n || 1), unit: u, cat: d.cat, fid: d.fid, gper: d.gper, barcode: d.barcode });
}
function cartResultText(line) {
  const key = line.fid ? rowKey(line.fid) : null, row = key && shopRows().find(r => r.fid === key);
  const tail = row ? (row.covered ? `${row.name}: coperto` : `${row.name}: ti mancano ancora ${buyText(row)}`) : 'non serve per questo periodo';
  return `Aggiunto: ${line.name} (${fmtQ(line.qty, line.unit)}) → ${foodName(line.fid)}. ${tail}.`;
}
function cartLine() {
  const e = $('#sccart'); if (!e) return;
  const sx = S.shopx, miss = shopRows().filter(r => !r.covered && !sx.skip[r.fid] && !sx.checked[r.fid]).slice(0, 3);
  const n = S.cart.length;
  e.textContent = `Nel carrello: ${n} ${n === 1 ? 'prodotto' : 'prodotti'}.${miss.length ? ' Mancano ancora: ' + miss.map(r => `${r.name} ${buyText(r)}`).join(', ') + '.' : n ? ' Hai tutto quello che serve.' : ''}`;
}
async function gotCodeCart(code) {
  const now = performance.now();
  if (SCAN.last === code && now - (SCAN.lastT || 0) < 3500) { if (SCAN.on) SCAN.timer = setTimeout(scanLoop, 400); return; }
  SCAN.last = code; SCAN.lastT = now;
  try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* niente */ }
  scanMsg(`Codice ${code}: cerco il prodotto…`);
  const d = await lookupProduct(code);
  if (!askEl || askKind !== 'scan') return;
  snapUndo();
  const line = cartAuto(d);
  if (!line) { stopScan(); closeAsk(); openPk(d, true, 'cart'); return; }
  rememberBarcode(line, d.pack.c);
  save(); render(true); scanMsg(cartResultText(line)); cartLine();
  if (SCAN.on) SCAN.timer = setTimeout(scanLoop, 1600);
}

function packFrom(o) {
  let c = parseFloat(o.product_quantity), u = String(o.product_quantity_unit || '').toLowerCase();
  if (!(c > 0) || !/^(g|kg|l|cl|ml)$/.test(u)) { const m = /([\d.,]+)\s*(kg|g|l|cl|ml)\b/i.exec(o.quantity || ''); if (m) { c = parseFloat(m[1].replace(',', '.')); u = m[2].toLowerCase(); } }
  if (!(c > 0)) return null;
  if (u === 'kg') { c *= 1000; u = 'g'; } else if (u === 'l') { c *= 1000; u = 'ml'; } else if (u === 'cl') { c *= 10; u = 'ml'; }
  if (u !== 'g' && u !== 'ml') return null;
  return { n: 1, c: Math.round(c * 100) / 100, u };
}
async function lookupProduct(code) {
  const own = S.pantry.find(p => p.barcode === code), ch = S.bcCache[code];
  if (own || ch) {
    const b = own || ch, pc = ch && ch.pc > 0 ? ch.pc : null;
    return { name: b.name, brand: b.brand, cat: b.cat, fid: b.fid, unit: b.unit, gper: b.gper, barcode: code, qty: pc || 1, pack: pc ? { n: 1, c: pc, u: b.unit } : null, src: 'own',
      banner: own ? `Già in dispensa: ${fmtQ(own.qty, own.unit)}. Se salvi come nuovo, ti chiedo se sommare.` : 'Dati ricordati da una scansione precedente. Controlla e indica quanto ne hai.' };
  }
  const empty = { barcode: code, unit: 'confezioni', qty: 1, cat: 'dispensa' };
  let res;
  try {
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 9000);
    res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,quantity,product_quantity,product_quantity_unit,categories_tags`, { signal: ac.signal });
    clearTimeout(to);
    if (!res.ok) throw new Error('http');
    res = await res.json();
  } catch (e) {
    return { ...empty, banner: 'Non riesco a cercare il prodotto (serve la connessione). Compila a mano: il codice è già inserito.' };
  }
  if (!res || res.status !== 1 || !res.product || !res.product.product_name) return { ...empty, banner: 'Prodotto non trovato nel database Open Food Facts. Compila a mano: il codice è già inserito.' };
  const p = res.product, name = String(p.product_name).slice(0, 80), pack = packFrom(p), fid = guessFid(name);
  return { barcode: code, name, brand: String(p.brands || '').split(',')[0].trim().slice(0, 60), pack, unit: pack ? pack.u : 'confezioni', qty: pack ? pack.c : 1,
    cat: guessCat(`${(p.categories_tags || []).join(' ')} ${name}`), fid, fidHint: !!fid, fidStrong: !!guessFid(name, false), banner: 'Dati da Open Food Facts: possono essere incompleti. Controlla e indica quante confezioni hai.' };
}

/* ---- gestori ---- */
Object.assign(A, {
  openlista() { ui.tab = 'alim'; ui.alimView = 'lista'; render(false); },
  alimv(el) { ui.alimView = el.dataset.v; render(true); },
  pkfilter(el) { ui.pf = el.dataset.v; render(true); },
  pkadd() {
    openAsk('pkadd', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pat"><h2 id="pat">Aggiungi prodotto</h2>
      <div class="sheet-btns one"><button class="btn solid" data-act="pkscan">Scansiona il codice a barre</button><button class="btn" data-act="pkmanual">Inserimento manuale</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
  },
  pkmanual() { closeAsk(); openPk({ unit: 'g', cat: 'dispensa' }, true); },
  pkscan() { closeAsk(); scanSheet(false); },
  scclose() { ui.cartScan = false; stopScan(); closeAsk(); render(true); },
  sccode() { SCAN.last = null; gotCode($('#sc-code').value); },
  pkedit(el) { const p = pantryItem(el.dataset.id); if (p) openPk({ ...p }, false); },
  pkcancel() { closeAsk(); if (ui.cartScan && ui.pkTarget === 'cart') scanSheet(true); },
  pksave() {
    const d = readPk();
    if (!d.name) return toast('Scrivi il nome del prodotto');
    if (d.qty == null || d.qty < 0) return toast('Indica la quantità disponibile');
    if (d.fid && !D.food[d.fid]) d.fid = '';
    snapUndo();
    if (ui.pkTarget === 'cart') {
      const pcv = d.pc > 0 ? d.pc : (U_MASS[d.unit] || d.unit === 'ml' || d.unit === 'L') ? d.qty : null;
      if (ui.pkEdit) {
        const c = S.cart.find(x => x.id === ui.pkEdit); if (!c) return closeAsk();
        Object.assign(c, cleanPantry({ ...c, ...d, id: c.id })); rememberBarcode(c, pcv);
      } else { const line = cartAdd(d); rememberBarcode(line, pcv); }
      save(); closeAsk(); render(true);
      if (ui.cartScan) { scanSheet(true); scanMsg('Aggiunto al carrello. Inquadra il prossimo prodotto.'); } else toast('Carrello aggiornato', 'Annulla');
      return;
    }
    if (ui.pkEdit) {
      const p = pantryItem(ui.pkEdit); if (!p) return closeAsk();
      Object.assign(p, cleanPantry({ ...p, ...d, id: p.id })); rememberBarcode(p);
    } else {
      const dup = d.barcode && S.pantry.find(p => p.barcode === d.barcode);
      if (dup && confirm(`Hai già "${dup.name}" in dispensa (${fmtQ(dup.qty, dup.unit)}). Sommare la quantità a quello esistente?`) && mergeQty(dup, d.qty, d.unit)) {
        if (d.exp && (!dup.exp || d.exp < dup.exp)) dup.exp = d.exp;
      } else { const p = cleanPantry({ ...d, id: uid() }); S.pantry.push(p); rememberBarcode(p); }
    }
    save(); closeAsk(); render(true); toast('Dispensa aggiornata', 'Annulla');
  },
  pkdel() {
    if (ui.pkTarget === 'cart') { const c = S.cart.find(x => x.id === ui.pkEdit); if (c) { snapUndo(); S.cart = S.cart.filter(x => x.id !== c.id); save(); render(true); toast('Tolto dal carrello', 'Annulla'); } return closeAsk(); }
    const p = pantryItem(ui.pkEdit); if (!p) return closeAsk();
    if (!confirm(`Eliminare "${p.name}" dalla dispensa?`)) return;
    snapUndo(); S.pantry = S.pantry.filter(x => x.id !== p.id); save(); closeAsk(); render(true); toast('Prodotto eliminato', 'Annulla');
  },
  pkcons(el) {
    const p = pantryItem(el.dataset.id); if (!p) return;
    ui.consId = p.id;
    openAsk('cons', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="cst"><h2 id="cst">Ho consumato</h2><p class="sub tight">${esc(p.name)}: in dispensa ${esc(fmtQ(p.qty, p.unit))}</p>
      <div class="inline"><label class="field"><input id="cs-qty" inputmode="decimal" placeholder="Quanto" aria-label="Quantità consumata"><span>${esc(p.unit)}</span></label></div>
      <div class="sheet-btns"><button class="btn solid" data-act="conssave">Sottrai</button><button class="btn" data-act="consall">Finito</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
  },
  conssave() {
    const p = pantryItem(ui.consId), q = num($('#cs-qty').value); if (!p) return closeAsk();
    if (q == null || q <= 0) return toast('Indica la quantità consumata');
    snapUndo(); p.qty = Math.max(0, Math.round((p.qty - q) * 1000) / 1000); save(); closeAsk(); render(true);
    toast(p.qty <= 0 ? `${p.name}: esaurito` : `${p.name}: restano ${fmtQ(p.qty, p.unit)}`, 'Annulla');
  },
  consall() { const p = pantryItem(ui.consId); if (!p) return closeAsk(); snapUndo(); p.qty = 0; save(); closeAsk(); render(true); toast(`${p.name}: esaurito`, 'Annulla'); },
  /* lista */
  sxpre(el) {
    const t = todayKey(), v = el.dataset.v, sx = S.shopx;
    sx.from = t; sx.to = presetEnd(v, t); sx.pre = v;
    sx.checked = {}; save(); render(true);
  },
  sskip(el) {
    const sx = S.shopx, fid = el.dataset.id;
    if (sx.skip[fid]) { if (sx.skip[fid].a) { snapUndo(); undoStock(sx.skip[fid].a); } delete sx.skip[fid]; save(); render(true); return; }
    const r = shopRows().find(x => x.fid === fid);
    if (r && r.kind) return kindSheet(r, 'have');
    sx.skip[fid] = true;
    if (S.settings.autoPantry && r && !r.covered) {
      const missG = Math.max(0, r.t.g - r.st.g), missPz = Math.max(0, r.t.pz - r.st.pz);
      const pz = !(missG > 0) && missPz > 0, qty = pz ? missPz : missG > 0 ? Math.round(missG) : 1, unit = pz ? 'pezzi' : missG > 0 ? 'g' : 'confezioni';
      snapUndo(); sx.skip[fid] = { a: addStock(fid, r.name, r.cat, qty, unit) };
      save(); render(true); toast(`${r.name}: in dispensa ${fmtQ(qty, unit)}`, 'Annulla'); return;
    }
    save(); render(true);
  },
  sqty(el) {
    const r = shopRows().find(x => x.fid === el.dataset.id); if (!r) return;
    ui.sqFid = r.fid; ui.sqPz = !(r.t.g || !r.t.pz);
    openAsk('sqty', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sqt"><h2 id="sqt">${esc(r.name)}</h2><p class="sub tight">Da comprare ora: ${buyText(r)}. Serve ${needText(r)}, in casa ${haveText(r)}.</p>
      <div class="inline"><label class="field"><input id="sq-qty" inputmode="decimal" value="${fmtN(ui.sqPz ? r.buyPz : Math.round(r.buyG))}" aria-label="Quantità da comprare"><span>${ui.sqPz ? 'pz' : 'g'}</span></label></div>
      <div class="sheet-btns"><button class="btn solid" data-act="sqsave">Salva</button><button class="btn" data-act="sqreset">Ricalcola</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
  },
  sqsave() { const q = num($('#sq-qty').value); if (q == null || q < 0) return toast('Quantità non valida'); S.shopx.qty[ui.sqFid] = q; save(); closeAsk(); render(true); },
  sqreset() { delete S.shopx.qty[ui.sqFid]; save(); closeAsk(); render(true); },
  sbuy(el) {
    const sx = S.shopx, fid = el.dataset.id;
    if (sx.checked[fid]) { if (sx.checked[fid].a) { snapUndo(); undoStock(sx.checked[fid].a); } delete sx.checked[fid]; save(); render(true); return; }
    const r = shopRows().find(x => x.fid === fid); if (!r) return;
    if (r.kind) return kindSheet(r, 'buy');
    const pz = !(r.t.g || !r.t.pz), qty = pz ? r.buyPz : Math.round(r.buyG);
    if (S.settings.autoPantry) {
      const q = qty > 0 ? qty : 1, u = qty > 0 ? (pz ? 'pezzi' : 'g') : 'confezioni';
      snapUndo(); const a = addStock(fid, r.name, r.cat, q, u);
      sx.checked[fid] = { name: r.name, text: fmtQ(q, u), a }; save(); render(true); toast(`${r.name}: messo in dispensa (${fmtQ(q, u)})`, 'Annulla'); return;
    }
    ui.buy = { fid, name: r.name, cat: r.cat, text: buyText(r), pz };
    const ex = S.pantry.filter(p => p.fid === fid);
    openAsk('buy', `<div class="sheet tall" role="dialog" aria-modal="true" aria-labelledby="byt"><h2 id="byt">Preso: ${esc(r.name)}</h2>
      <p class="sub tight">Vuoi metterlo in dispensa? Indica quanto ne hai preso davvero e la scadenza. Le scorte cambiano solo dopo la tua conferma.</p>
      <div class="inline"><label class="field"><input id="by-qty" inputmode="decimal" value="${qty > 0 ? fmtN(qty) : ''}" placeholder="Quantità" aria-label="Quantità presa"><span></span></label><select id="by-unit" aria-label="Unità">${unitOpts(pz ? 'pezzi' : 'g')}</select></div>
      <label class="sel"><span>Scadenza (facoltativa)</span><input id="by-exp" type="date"></label>
      ${ex.length ? `<label class="sel"><span>Dove lo aggiungo?</span><select id="by-to"><option value="">Come nuovo prodotto</option>${ex.map(p => `<option value="${p.id}">Somma a: ${esc(p.name)} (${esc(fmtQ(p.qty, p.unit))})</option>`).join('')}</select></label>` : ''}
      <div class="sheet-btns"><button class="btn solid" data-act="bysave">Metti in dispensa</button><button class="btn" data-act="byonly">Solo spunta</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
  },
  bysave() {
    const b = ui.buy, q = num($('#by-qty').value), u = $('#by-unit').value, exp = $('#by-exp').value, to = $('#by-to') ? $('#by-to').value : '';
    if (q == null || q <= 0) return toast('Indica la quantità presa, oppure usa "Solo spunta"');
    snapUndo();
    const p = to ? pantryItem(to) : null;
    if (p && mergeQty(p, q, u)) { if (exp && (!p.exp || exp < p.exp)) p.exp = exp; }
    else { if (p) toast('Unità diverse: lo aggiungo come nuovo prodotto'); S.pantry.push(cleanPantry({ id: uid(), name: b.name, qty: q, unit: u, cat: b.cat, exp, fid: b.fid })); }
    S.shopx.checked[b.fid] = { name: b.name, text: fmtQ(q, u) }; save(); closeAsk(); render(true); toast('Messo in dispensa', 'Annulla');
  },
  byonly() { const b = ui.buy; S.shopx.checked[b.fid] = { name: b.name, text: b.text }; save(); closeAsk(); render(true); },
  kbsave() {
    const b = ui.kb, f = $('#kb-food').value, q = num($('#kb-qty').value), exp = $('#kb-exp').value;
    if (!D.food[f]) return closeAsk();
    if (q == null || q <= 0) return toast('Indica la quantità');
    snapUndo();
    const a = addStock(f, foodName(f), D.food[f].cat, Math.round(q), 'g'), p = pantryItem(a.id);
    if (exp && p && (!p.exp || exp < p.exp)) p.exp = exp;
    if (b.mode === 'have') S.shopx.skip[b.key] = { a }; else S.shopx.checked[b.key] = { name: foodName(f), text: gText(q), a };
    save(); closeAsk(); render(true); toast(`${foodName(f)}: in dispensa ${gText(q)}`, 'Annulla');
  },
  kbonly() {
    const b = ui.kb, f = $('#kb-food').value, q = num($('#kb-qty').value);
    S.shopx.checked[b.key] = { name: foodName(f), text: q > 0 ? gText(q) : '' }; save(); closeAsk(); render(true);
  },
  /* carrello */
  cartscan() { scanSheet(true); },
  cartadd() { ui.cartScan = false; openPk({ unit: 'g', cat: 'dispensa' }, true, 'cart'); },
  cartedit(el) { const p = S.cart.find(x => x.id === el.dataset.id); if (p) { ui.cartScan = false; openPk({ ...p }, false, 'cart'); } },
  cartdel(el) { snapUndo(); S.cart = S.cart.filter(x => x.id !== el.dataset.id); save(); render(true); toast('Tolto dal carrello', 'Annulla'); },
  cartclear() { if (!S.cart.length || !confirm('Svuotare il carrello?')) return; snapUndo(); S.cart = []; save(); render(true); toast('Carrello svuotato', 'Annulla'); },
  cartdone() {
    if (!S.cart.length) return;
    snapUndo();
    const n = S.cart.length;
    S.cart.forEach(it => {
      const can = x => (U_MASS[x.unit] && U_MASS[it.unit]) || x.unit === it.unit;
      const tgt = S.pantry.find(x => can(x) && ((it.barcode && x.barcode === it.barcode) || (it.fid && x.fid === it.fid && !x.barcode)));
      if (tgt && mergeQty(tgt, it.qty, it.unit)) { if (it.exp && (!tgt.exp || it.exp < tgt.exp)) tgt.exp = it.exp; if (!tgt.fid && it.fid) tgt.fid = it.fid; }
      else S.pantry.push(cleanPantry({ ...it, id: uid() }));
    });
    S.cart = []; S.shopx.checked = {}; save(); render(true);
    toast(`Spesa finita: ${n} ${n === 1 ? 'prodotto' : 'prodotti'} in dispensa`, 'Annulla');
  },
  /* lista personalizzata */
  sxadd() {
    const f = $('#sx-food').value, g = num($('#sx-g').value);
    if (!D.food[f]) return;
    if (g == null || g <= 0) return toast('Indica i grammi');
    const ex = S.shopx.extra.find(e => e.fid === f);
    if (ex) ex.g += g; else S.shopx.extra.push({ id: uid(), fid: f, g });
    save(); render(true);
  },
  sxdel(el) { S.shopx.extra = S.shopx.extra.filter(e => e.id !== el.dataset.id); save(); render(true); },
  smadd() {
    const name = $('#sm-name').value.trim(), q = num($('#sm-qty').value), u = $('#sm-unit').value;
    if (!name) return toast('Scrivi cosa aggiungere');
    const n = normTxt(name);
    if (S.shopx.manual.some(m => normTxt(m.name) === n) || shopRows().some(r => normTxt(r.name) === n && !r.covered)) return toast(`"${name}" è già in lista`);
    S.shopx.manual.push({ id: uid(), name: name.slice(0, 60), qty: q > 0 ? q : null, unit: u, done: false }); save(); render(true);
  },
  smdone(el) { const m = S.shopx.manual.find(x => x.id === el.dataset.id); if (m) { m.done = !m.done; save(); render(true); } },
  smdel(el) { S.shopx.manual = S.shopx.manual.filter(x => x.id !== el.dataset.id); save(); render(true); },
  sclear() { S.shopx.checked = {}; S.shopx.manual.forEach(m => { m.done = false; }); save(); render(true); },
  scopy() {
    const rows = shopRows().filter(r => !r.covered && !S.shopx.skip[r.fid] && !S.shopx.checked[r.fid]), [f, t] = shopRange();
    const lines = [`Lista della spesa (${dtext(f)} – ${dtext(t)})`];
    D.cats.forEach(([cid, l]) => { const it = rows.filter(r => r.cat === cid); if (it.length) { lines.push('', l); it.forEach(r => lines.push(`- ${r.name}: ${buyText(r)}`)); } });
    const man = S.shopx.manual.filter(m => !m.done); if (man.length) { lines.push('', 'Aggiunti a mano'); man.forEach(m => lines.push(`- ${m.name}${m.qty ? ': ' + fmtQ(m.qty, m.unit) : ''}`)); }
    copyText(lines.join('\n'), 'Lista copiata');
  },
  /* dieta */
  deedit() { ui.dietEdit = true; ui.deType = ui.dietView; render(false); },
  deback() { ui.dietEdit = false; render(false); },
  detype(el) { ui.deType = el.dataset.v; render(true); },
  madd() { ensureCustom(); D.diet[ui.deType].meals.push({ id: 'm' + uid(), name: 'Nuovo pasto', time: '', items: [] }); save(); render(true); },
  mdel(el) {
    ensureCustom(); const dd = D.diet[ui.deType], m = dd.meals[+el.dataset.mi];
    if (!m || !confirm(`Eliminare il pasto "${m.name}"?`)) return;
    snapUndo(); dd.meals.splice(+el.dataset.mi, 1); save(); render(true); toast('Pasto eliminato', 'Annulla');
  },
  diadd(el) {
    ensureCustom(); const m = D.diet[ui.deType].meals[+el.dataset.mi]; if (!m) return;
    m.items.push({ id: 'i' + uid(), food: Object.keys(D.food).sort((a, b) => D.food[a].name.localeCompare(D.food[b].name, 'it'))[0], g: 100 }); save(); render(true);
  },
  didel(el) { const [dd, mi, ii] = dedit(el); snapUndo(); dd.meals[mi].items.splice(ii, 1); save(); render(true); toast('Alimento tolto', 'Annulla'); },
  dialtdel(el) {
    const [dd, mi, ii] = dedit(el), it = dd.meals[mi].items[ii]; if (!it.choices) return;
    it.choices.splice(+el.dataset.ai, 1);
    if (it.choices.length === 1) { it.food = it.choices[0]; delete it.choices; }
    save(); render(true);
  },
  derestore() {
    if (!confirm('Ripristinare la dieta originale? Perdi le modifiche alla dieta (dispensa e lista restano).')) return;
    snapUndo(); S.dietCustom = null; D.diet = DIET0; save(); render(true); toast('Dieta originale ripristinata', 'Annulla');
  },
  foodnew() { foodSheet(null); },
  foodsave() {
    const name = $('#fd-name').value.trim(), cat = $('#fd-cat').value;
    if (!name) return toast("Scrivi il nome dell'alimento");
    const ex = Object.keys(D.food).find(f => normTxt(D.food[f].name) === normTxt(name));
    const fid = ex || 'c' + uid();
    if (!ex) { S.foodCustom[fid] = { name: name.slice(0, 60), cat }; D.food[fid] = { name: name.slice(0, 60), cat }; customFoodIds.push(fid); }
    const c = ui.foodCtx;
    if (c) { const it = D.diet[c.t].meals[c.mi].items[c.ii]; if (it.choices) it.choices[0] = fid; else it.food = fid; }
    save(); closeAsk(); render(true); toast(ex ? 'Alimento già presente: usato quello' : 'Alimento aggiunto');
  }
});
Object.assign(C, {
  pkcat(el) { ui.pc = el.value; render(true); },
  sxonly(el) { S.shopx.only = !!el.checked; save(); render(true); },
  hidetab(el) { S.settings.hide[el.dataset.t] = el.value === '0'; save(); render(true); },
  autopantry(el) { S.settings.autoPantry = !!el.checked; save(); render(true); },
  sxfrom(el) { if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) { S.shopx.from = el.value; if (S.shopx.to < el.value) S.shopx.to = el.value; S.shopx.checked = {}; save(); render(true); } },
  sxto(el) { if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) { S.shopx.to = el.value; if (S.shopx.from > el.value) S.shopx.from = el.value; S.shopx.checked = {}; save(); render(true); } },
  scphoto(el) { const f = el.files && el.files[0]; if (f) decodePhoto(f); el.value = ''; },
  dm(el) {
    ensureCustom(); const m = D.diet[ui.deType].meals[+el.dataset.mi], f = el.dataset.f; if (!m) return;
    if (f === 'name') m.name = el.value.trim() || 'Pasto'; else if (f === 'time') m.time = el.value.trim(); else if (f === 'note') { const v = el.value.trim(); if (v) m.note = v; else delete m.note; }
    save();
  },
  di(el) {
    const f = el.dataset.f, t = ui.deType;
    if (f === 'food' && el.value === '__new') { foodSheet({ t, mi: +el.dataset.mi, ii: +el.dataset.ii }); render(true); return; }
    const [dd, mi, ii] = dedit(el), it = dd.meals[mi].items[ii];
    if (f === 'food') { if (it.choices) it.choices[0] = el.value; else it.food = el.value; }
    else if (f === 'g') { const g = num(el.value); if (g == null || g < 0) { toast('Quantità non valida'); render(true); return; } it.g = Math.round(g * 10) / 10; }
    save(); render(true);
  },
  dialt(el) {
    if (!el.value) return;
    const [dd, mi, ii] = dedit(el), it = dd.meals[mi].items[ii], v = el.value;
    if (it.choices) { if (!it.choices.includes(v)) it.choices.push(v); } else if (it.food !== v) { it.choices = [it.food, v]; delete it.food; }
    save(); render(true);
  }
});
Object.assign(I, {
  pksearch(el) { ui.pq = el.value; const r = $('#pklist'); if (r) r.innerHTML = pkRows(); },
  pkpack() {
    const n = num($('#pk-n').value), c = num($('#pk-c').value);
    if (n > 0 && c > 0) { $('#pk-qty').value = fmtN(Math.round(n * c * 100) / 100); }
  }
});

/* ---- importazione della dieta (testo, Word, esportazione) ---- */
const cap1 = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
function dietParseItem(name, g) {
  const n = normTxt(name), it = { g, label: name.replace(/\s+/g, ' ').trim() };
  if (/carn\w*\s+bianch|pesc\w*\s+non\s+grass|oppure\s+pesc/.test(n)) { it.choices = kindFoods(KINDS[0]); return it; }
  if (/\bhamburger\b/.test(n) && /carne rossa|manzo|bovino/.test(n)) { it.choices = ['manzo', 'hamburger']; return it; }
  if (/\briso\b/.test(n)) {
    if (/basmati|integral/.test(n)) it.choices = ['basmati', 'integrale']; else it.food = 'riso';
    const tp = [];
    if (/pisell/.test(n)) tp.push('piselli'); if (/salsa/.test(n)) tp.push('salsa'); if (/verdur/.test(n)) tp.push('verdure'); if (/tonno|scatolett/.test(n)) tp.push('tonno');
    if (/in bianco/.test(n) || tp.length) it.toppings = ['bianco', ...['salsa', 'verdure', 'piselli', 'tonno'].filter(x => tp.includes(x))];
    return it;
  }
  const clean = name.replace(/^\s*\(([^)]*)\)\s*$/, '$1').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim() || name;
  const fid = guessFid(name) || guessFid(clean);
  if (fid) { it.food = fid; return it; }
  it.newName = cap1(clean.slice(0, 60)); it.newCat = guessCat(clean);
  return it;
}
function dietParse(text) {
  const out = { sections: [], warn: [] };
  const lines = String(text || '').replace(/\r/g, '\n').split('\n').map(l => l.replace(/\*+/g, '').replace(/[\u00a0\u200b]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  let sec = null, meal = null;
  const newSec = (type, title) => { sec = { type, title: title || '', meals: [], kcal: null, p: '', c: '', f: '', pct: {} }; out.sections.push(sec); meal = null; };
  const qtyRe = /^(\d+(?:[.,]\d+)?)\s*(?:g|gr|grammi|ml)?$/i;
  lines.forEach(raw => {
    if (/^\|?[\s:|-]*-{2,}[\s:|-]*$/.test(raw)) return;
    const cells = raw.includes('|') ? raw.split('|').map(c => c.trim()).filter(Boolean) : [raw];
    if (!cells.length) return;
    const first = cells[0], n = normTxt(first);
    if (cells.length === 1 && first.length < 60 && !/\d\s*g\b/i.test(first)) {
      if (/\bnon\s+allenamento\b|\briposo\b/.test(n)) { newSec('rest', first); return; }
      if (/^(giorni?|dieta|giorno)\s+(di\s+)?(allenamento|training)\b|^allenamento$/.test(n)) { newSec('train', first); return; }
    }
    const mk = /tot\s*kcal\s*:?\s*(\d{3,4})/i.exec(raw);
    if (mk) { if (sec) sec.kcal = +mk[1]; return; }
    const mm = /([\d.,]+)\s*%\s*(proteine|carboidrati|grassi)\s*:?\s*([\d+()., ]+)/i.exec(raw);
    if (mm) {
      if (sec) { const k = { proteine: 'p', carboidrati: 'c', grassi: 'f' }[mm[2].toLowerCase()]; sec[k] = mm[3].replace(/\s*\+\s*/g, ' + ').trim(); sec.pct[k] = parseFloat(mm[1].replace(',', '.')); }
      return;
    }
    const mh = /^(colazione|prima colazione|pranzo|cena|spuntino|merenda|pre\s*workout|post\s*workout)\b/i.exec(first);
    const lastQ = cells.length > 1 ? qtyRe.exec(cells[cells.length - 1]) : null;
    if (mh && !lastQ) {
      const after = (/ore\s*:?\s*(.*)$/i.exec(first) || [])[1] || '';
      const tm = /(\d{1,2})\s*[:.]\s*(\d{2})(?:\s*\/\s*(\d{1,2})\s*[:.]\s*(\d{2}))?/.exec(after), pad = v => String(v).padStart(2, '0');
      const name = first.replace(/\s*[-–]?\s*ore\b.*$/i, '').replace(/\s*[-–:]\s*$/, '').trim();
      if (!sec) newSec(null, '');
      const w = normTxt(name).split(' ')[0];
      meal = { id: ['colazione', 'pranzo', 'spuntino', 'cena'].includes(w) && !sec.meals.some(m => m.id === w) ? w : 'm' + uid(), name: cap1(name.toLowerCase()), time: tm ? `${pad(tm[1])}:${tm[2]}` + (tm[3] ? `/${pad(tm[3])}:${tm[4]}` : '') : '', items: [] };
      sec.meals.push(meal); return;
    }
    let g = null, nm = '';
    if (lastQ) { g = parseFloat(lastQ[1].replace(',', '.')); nm = cells.slice(0, -1).join(' '); }
    else { const m = /^(.*?)\s+(\d+(?:[.,]\d+)?)\s*(?:g|gr|grammi)\s*$/i.exec(raw); if (m) { g = parseFloat(m[2].replace(',', '.')); nm = m[1]; } }
    if (g == null || !(g > 0) || !nm || /^quantit/i.test(nm)) return;
    if (!meal) { out.warn.push(`Riga senza pasto ignorata: ${raw.slice(0, 50)}`); return; }
    meal.items.push(dietParseItem(nm.replace(/^[-•·\s]+/, ''), g));
  });
  out.sections = out.sections.filter(x => x.meals.some(m => m.items.length));
  return out;
}
function xmlToText(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const body = doc.getElementsByTagName('w:body')[0];
  if (!body) throw new Error('xml');
  const ptext = p => { let t = ''; Array.from(p.getElementsByTagName('*')).forEach(e => { if (e.nodeName === 'w:t') t += e.textContent; else if (e.nodeName === 'w:tab' || e.nodeName === 'w:br') t += ' '; }); return t.replace(/\s+/g, ' ').trim(); };
  const lines = [];
  Array.from(body.children).forEach(el => {
    if (el.nodeName === 'w:p') lines.push(ptext(el));
    else if (el.nodeName === 'w:tbl') Array.from(el.getElementsByTagName('w:tr')).forEach(tr => {
      lines.push(Array.from(tr.children).filter(c => c.nodeName === 'w:tc').map(tc => Array.from(tc.getElementsByTagName('w:p')).map(ptext).filter(Boolean).join(' ')).join(' | '));
    });
  });
  return lines.join('\n');
}
async function docxText(file) {
  const buf = await file.arrayBuffer(), dv = new DataView(buf), u8 = new Uint8Array(buf);
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    if (new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)) === 'word/document.xml') {
      const st = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      let data = u8.subarray(st, st + cs);
      if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      else if (method !== 0) throw new Error('zip');
      return xmlToText(new TextDecoder().decode(data));
    }
    p += 46 + nl + el + cl;
  }
  throw new Error('nodoc');
}
function dietPreview(res) {
  ui.dp = res;
  if (!res.sections.length) {
    openAsk('dprev', `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="dpt"><h2 id="dpt">Dieta non riconosciuta</h2><p class="sub tight">Non ho trovato pasti con quantità. Serve una riga per alimento con i grammi (es. "Banane 150 g") sotto il nome del pasto (es. "Colazione 09:30") e un titolo per i giorni di allenamento o di riposo.</p><div class="sheet-btns one"><button class="btn" data-act="swclose">Chiudi</button></div></div>`);
    return;
  }
  const opt = (v, cur, l) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`;
  openAsk('dprev', `<div class="sheet tall" role="dialog" aria-modal="true" aria-labelledby="dpt"><h2 id="dpt">Dieta trovata</h2>
    <p class="sub tight">Controlla e conferma: sostituisce i pasti del tipo di giorno scelto. Gli alimenti non riconosciuti diventano alimenti nuovi.</p>
    ${res.sections.map((x, i) => `<section class="dprev"><label class="sel"><span>${esc(x.title || 'Dieta')}</span><select id="dp-t${i}">${opt('train', x.type || 'train', 'Giorni di allenamento')}${opt('rest', x.type || 'train', 'Giorni di riposo')}${opt('no', '', 'Non importare')}</select></label>
      ${x.kcal ? `<p class="sub tight">${x.kcal} kcal${x.p ? ` · proteine ${esc(x.p)} · carboidrati ${esc(x.c)} · grassi ${esc(x.f)}` : ''}</p>` : ''}
      ${x.meals.map(m => `<p class="sub tight"><b>${esc(m.name)}${m.time ? ' ' + esc(m.time) : ''}</b>: ${m.items.map(it => `${esc(it.choices ? (kindOfItem(it) ? kindOfItem(it).label : it.choices.map(foodName).join(' / ')) : it.newName ? it.newName + ' (nuovo)' : foodName(it.food))} ${fmtN(it.g)} g`).join(', ')}</p>`).join('')}</section>`).join('')}
    ${res.warn.length ? `<p class="sub tight warnbox">${esc(res.warn.slice(0, 3).join(' · '))}</p>` : ''}
    <div class="sheet-btns"><button class="btn solid" data-act="dpapply">Applica la dieta</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
}
function dietApply() {
  const res = ui.dp; if (!res) return closeAsk();
  const picks = res.sections.map((x, i) => ({ x, t: $('#dp-t' + i, askEl).value })).filter(o => o.t === 'train' || o.t === 'rest');
  if (!picks.length) return closeAsk();
  snapUndo(); ensureCustom();
  const made = {};
  const fidOf = it => {
    const key = normTxt(it.newName), ex = Object.keys(D.food).find(f => normTxt(D.food[f].name) === key);
    if (ex) return ex;
    if (made[key]) return made[key];
    const fid = 'c' + uid(); S.foodCustom[fid] = { name: it.newName, cat: it.newCat }; D.food[fid] = { name: it.newName, cat: it.newCat }; customFoodIds.push(fid); made[key] = fid; return fid;
  };
  picks.forEach(({ x, t }) => {
    const dd = D.diet[t];
    dd.meals = x.meals.filter(m => m.items.length).map(m => ({ id: m.id, name: m.name, time: m.time, items: m.items.map(it => {
      const o = { id: 'i' + uid(), g: it.g };
      if (it.choices) o.choices = it.choices.slice(); else o.food = it.food || fidOf(it);
      if (it.toppings) o.toppings = it.toppings.slice();
      return o;
    }) }));
    if (x.kcal) dd.kcal = x.kcal;
    ['p', 'c', 'f'].forEach(k => { if (x[k]) dd[k] = x[k]; });
    if (x.pct.p && x.pct.c && x.pct.f) dd.pct = { p: x.pct.p, c: x.pct.c, f: x.pct.f };
  });
  save(); closeAsk(); render(true); toast('Dieta importata', 'Annulla');
}
async function dietFromFile(file) {
  const nm = (file.name || '').toLowerCase();
  try {
    if (nm.endsWith('.json')) {
      const o = JSON.parse(await file.text());
      if (!o || !o.palestraDieta || !o.diet) return toast('File non valido: non è una dieta esportata da Palestra');
      const old = JSON.stringify(S);
      snapUndo(); Object.assign(S.foodCustom, o.foodCustom && typeof o.foodCustom === 'object' ? o.foodCustom : {}); S.dietCustom = o.diet; applyCustom(S);
      if (!S.dietCustom) { S = migrate(JSON.parse(old)); return toast('File non valido: la dieta non è completa'); }
      save(); render(true); return toast('Dieta importata', 'Annulla');
    }
    const text = nm.endsWith('.docx') ? await docxText(file) : await file.text();
    dietPreview(dietParse(text));
  } catch (e) { toast('Non riesco a leggere il file. Prova con "Incolla il testo"'); }
}
Object.assign(A, {
  dietpaste() {
    openAsk('dpaste', `<div class="sheet tall" role="dialog" aria-modal="true" aria-labelledby="dpa"><h2 id="dpa">Incolla la dieta</h2>
      <p class="sub tight">Un titolo per i giorni (es. "Giorni allenamento"), poi i pasti con l'orario e una riga per alimento con i grammi.</p>
      <textarea id="dp-text" rows="9" placeholder="Giorni allenamento&#10;Colazione ore 09:30&#10;Albume 200 g&#10;Banane 150 g" aria-label="Testo della dieta"></textarea>
      <div class="sheet-btns"><button class="btn solid" data-act="dpread">Leggi</button><button class="btn" data-act="swclose">Annulla</button></div></div>`);
  },
  dpread() { const t = $('#dp-text').value; closeAsk(); dietPreview(dietParse(t)); },
  dpapply() { dietApply(); },
  dietexp() { download('dieta-palestra.json', JSON.stringify({ palestraDieta: 1, diet: D.diet, foodCustom: S.foodCustom }, null, 1), 'application/json'); toast('Dieta esportata'); }
});
Object.assign(C, { dietfile(el) { const f = el.files && el.files[0]; if (f) dietFromFile(f); el.value = ''; } });

function csvPantry() {
  const rows = S.pantry.map(p => [p.name, p.brand, p.qty, p.unit, catLabel(p.cat), p.exp ? itDate(p.exp) : '', foodName(p.fid), p.loc, p.barcode, p.note]);
  return csvOut(['Prodotto', 'Marca', 'Quantità', 'Unità', 'Categoria', 'Scadenza', 'Alimento della dieta', 'Posizione', 'Codice a barre', 'Note'], rows);
}

/* ---------- avvio ---------- */
render(false);
askDay();
askBackup();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(watchUpdates).catch(() => {}));
}
})();
