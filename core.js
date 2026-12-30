'use strict';
/* ElisaPlanet — núcleo: utilidades, almacenamiento, interfaz y rutas */
const VERSION = '1.0.0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- Fechas (siempre 'AAAA-MM-DD' en hora local) ---------- */
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
function parseD(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
  return iso(d) === s ? d : null;
}
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return iso(d); };
function addMonths(s, n) {
  const d = parseD(s), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
}
const fmt = (s, o) => { const d = parseD(s); return d ? new Intl.DateTimeFormat('es-ES', o || { day: 'numeric', month: 'short' }).format(d) : ''; };
const fmtLong = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtFull = s => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' });
function when(s) {
  if (!s) return 'Sin fecha';
  const n = daysBetween(today(), s);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  const same = s.slice(0, 4) === today().slice(0, 4);
  return same ? fmt(s) : fmtFull(s);
}

/* ---------- Dinero y contacto ---------- */
function eur(n) {
  const v = Math.round((n || 0) * 100) / 100;
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }).format(v);
}
function parseMoney(v) {
  let s = String(v ?? '').replace(/[€\s\u00a0]/g, '');
  if (!s) return null;
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(s)) s = s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d+(\.\d+)?$/.test(s) ? Math.round(parseFloat(s) * 100) / 100 : NaN;
}
const telHref = t => 'tel:' + String(t).replace(/[^\d+]/g, '');
function waNumber(t) {
  let d = String(t || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (/^[67]\d{8}$/.test(d)) d = '34' + d;
  else if (d.length < 11) return null;
  return d;
}
const waHref = (t, text) => { const n = waNumber(t); return n ? `https://wa.me/${n}${text ? '?text=' + encodeURIComponent(text) : ''}` : null; };
function safeUrl(u) {
  u = String(u || '').trim();
  if (!u) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; }
}

/* ---------- Iconos de línea ---------- */
const ICONS = {
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5z"/><circle cx="16.2" cy="13.5" r="1"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.4-3.3 2.6-5 5.5-5s5.1 1.700 5.500 5M15.500 5.600a3 3 0 0 1 0 5.700M17 14.3c2 .6 3.200 2.200 3.500 4.700"/>',
  shop: '<path d="M4.500 10v9h15v-9M3.500 9.500 5 5h14l1.500 4.5a2.600 2.600 0 0 1-4.300 1.800 3 3 0 0 1-4.200 0 3 3 0 0 1-4.200 0A2.600 2.600 0 0 1 3.500 9.500zM10 19v-4.500h4V19"/>',
  check: '<circle cx="12" cy="12" r="8.500"/><path d="m8.300 12.300 2.500 2.500 5-5.300"/>',
  tick: '<path d="m5 12.500 4.5 4.5L19 7.500"/>',
  calendar: '<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
  table: '<circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="3.800" r="1.600"/><circle cx="12" cy="20.200" r="1.600"/><circle cx="3.800" cy="12" r="1.600"/><circle cx="20.200" cy="12" r="1.600"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.300l3.300 2"/>',
  image: '<rect x="4" y="4.500" width="16" height="15" rx="2.500"/><circle cx="9" cy="9.500" r="1.500"/><path d="m5 17.500 5-4.500 3.500 3 2.500-2 3.500 3"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  grid: '<rect x="4.500" y="4.500" width="6" height="6" rx="1.800"/><rect x="13.500" y="4.500" width="6" height="6" rx="1.800"/><rect x="4.500" y="13.500" width="6" height="6" rx="1.800"/><rect x="13.500" y="13.500" width="6" height="6" rx="1.800"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>',
  phone: '<path d="M7 4h2.500l1.500 4-2 1.400a11 11 0 0 0 5.600 5.600l1.400-2 4 1.500V17a2.500 2.500 0 0 1-2.700 2.500C10.500 19 5 13.500 4.500 6.700A2.500 2.500 0 0 1 7 4z"/>',
  chat: '<path d="M4.500 19.500 6 15.800A7.500 7.500 0 1 1 8.700 18.300z"/>',
  mail: '<rect x="3.500" y="6" width="17" height="12" rx="2.500"/><path d="m4.500 8 7.500 5.500L19.500 8"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 .4l2.500-2.500a4 4 0 0 0-5.700-5.700L11.500 7.500M14 10a4 4 0 0 0-6-.4l-2.500 2.500a4 4 0 0 0 5.700 5.700l1.300-1.300"/>',
  chevron: '<path d="m9.500 6 6 6-6 6"/>',
  left: '<path d="m14.500 6-6 6 6 6"/>',
  heart: '<path d="M12 19.500C6.500 15.800 3.800 12.700 3.800 9.400A4.200 4.200 0 0 1 12 8a4.200 4.200 0 0 1 8.200 1.400c0 3.300-2.700 6.400-8.200 10.1z"/>',
  clip: '<path d="m19 11-7.300 7.300a4.500 4.500 0 0 1-6.400-6.400L13 4.200a3 3 0 0 1 4.200 4.200l-7.600 7.700a1.500 1.500 0 0 1-2.100-2.100L14.500 7"/>',
  share: '<path d="M12 4v11M8 7.500 12 3.500l4 4M7 11H5.500v9h13v-9H17"/>',
  alert: '<path d="M12 4.500 21 19.500H3zM12 10v4.200M12 17v.200"/>',
  spark: '<path d="M12 4c.6 4.600 3.400 7.400 8 8-4.600.600-7.400 3.400-8 8-.6-4.600-3.400-7.400-8-8 4.600-.6 7.400-3.400 8-8z"/>'
};
const ico = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- Almacenamiento (IndexedDB) ---------- */
const DB = (() => {
  let db = null, volatile = false;
  const mem = { kv: new Map(), files: new Map() };
  function open() {
    return new Promise(res => {
      try {
        const rq = indexedDB.open('elisaplanet', 1);
        rq.onupgradeneeded = () => { rq.result.createObjectStore('kv'); rq.result.createObjectStore('files'); };
        rq.onsuccess = () => { db = rq.result; db.onversionchange = () => db.close(); res(true); };
        rq.onerror = () => { volatile = true; res(false); };
      } catch { volatile = true; res(false); }
    });
  }
  const once = (store, mode, fn) => new Promise((res, rej) => {
    const tx = db.transaction(store, mode), out = fn(tx.objectStore(store));
    tx.oncomplete = () => res(out && out.result);
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
  // Safari puede cerrar la conexión en segundo plano: se reabre y se reintenta
  const run = async (s, m, fn) => { try { return await once(s, m, fn); } catch (e) { await open(); if (volatile) throw e; return once(s, m, fn); } };
  return {
    open,
    get volatile() { return volatile; },
    get: async (s, k) => volatile ? mem[s].get(k) : run(s, 'readonly', o => o.get(k)),
    put: async (s, k, v) => volatile ? mem[s].set(k, v) : run(s, 'readwrite', o => o.put(v, k)),
    del: async (s, k) => volatile ? mem[s].delete(k) : run(s, 'readwrite', o => o.delete(k)),
    clear: async s => volatile ? mem[s].clear() : run(s, 'readwrite', o => o.clear()),
    keys: async s => volatile ? [...mem[s].keys()] : run(s, 'readonly', o => o.getAllKeys())
  };
})();

/* ---------- Estado ---------- */
const CATS = [['rest', 'Restaurante y banquete', 48], ['foto', 'Fotografía', 8], ['video', 'Vídeo', 4], ['musica', 'Música y DJ', 5], ['flores', 'Floristería', 7], ['pelu', 'Peluquería', 2], ['maqui', 'Maquillaje', 2], ['transp', 'Transporte', 2], ['vestuario', 'Vestido y traje', 10], ['joyas', 'Alianzas y joyas', 3], ['invit', 'Invitaciones y detalles', 2], ['cerem', 'Ceremonia', 2], ['viaje', 'Viaje de novios', 0], ['otros', 'Otros', 5]];
const freshState = () => ({
  v: 1, config: null,
  cats: CATS.map(([id, nombre]) => ({ id, nombre, previsto: null })),
  gastos: [], pagos: [], proveedores: [], personas: [], mesas: [], tareas: [], eventos: [],
  crono: [], contactos: [], planb: [], fotos: [], descartadas: [],
  meta: { creado: Date.now(), ultimaCopia: null, cambios: 0, ocultarInstalar: false }
});
const SCHEMA = {
  cats: { id: 'id', nombre: 's', previsto: 'n' },
  gastos: { id: 'id', cat: 'ref', concepto: 's', importe: 'n', notas: 's' },
  pagos: { id: 'id', ref: 'ref', concepto: 's', importe: 'n', fecha: 'd', pagado: 'b', fechaPago: 'd', anticipo: 'b' },
  proveedores: { id: 'id', cat: 'ref', nombre: 's', contacto: 's', tel: 's', email: 's', web: 's', estado: 's', importe: 'n', contrato: 'b', contratoFecha: 'd', archivos: 'files', notas: 's' },
  personas: { id: 'id', de: 'ref', nombre: 's', tel: 's', lado: 's', estado: 's', nino: 'b', alergias: 's', intol: 's', notas: 's', mesa: 'ref' },
  mesas: { id: 'id', nombre: 's', cap: 'n', forma: 's', x: 'n', y: 'n' },
  tareas: { id: 'id', titulo: 's', fecha: 'd', prioridad: 's', resp: 's', hecha: 'b', notas: 's', sug: 's' },
  eventos: { id: 'id', titulo: 's', fecha: 'd', hora: 't', tipo: 's', lugar: 's', notas: 's' },
  crono: { id: 'id', hora: 't', titulo: 's', resp: 's', lugar: 's', notas: 's', hecho: 'b', sug: 'b' },
  contactos: { id: 'id', nombre: 's', rol: 's', tel: 's' },
  planb: { id: 'id', imprevisto: 's', solucion: 's', resp: 's', sug: 'b' },
  fotos: { id: 'id', album: 's', titulo: 's', notas: 's', url: 's', fav: 'b', file: 'ref', creado: 'n' }
};
const okId = v => typeof v === 'string' && /^[\w-]{1,48}$/.test(v);
const CLEAN = {
  id: v => okId(v) ? v : uid(),
  ref: v => okId(v) ? v : '',
  s: v => typeof v === 'string' ? v.slice(0, 4000) : '',
  n: v => typeof v === 'number' && Number.isFinite(v) ? v : null,
  b: v => v === true,
  d: v => parseD(v) ? v : '',
  t: v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '',
  files: v => Array.isArray(v) ? v.filter(f => f && okId(f.id)).map(f => ({ id: f.id, nombre: String(f.nombre || 'archivo').slice(0, 200) })) : []
};
const PREFS = { texto: 'legible', letra: 'normal', aviso: 30, porMesa: 8 };
function cleanConfig(c) {
  if (!c || typeof c !== 'object') return null;
  const p = c.prefs || {};
  return {
    novia: CLEAN.s(c.novia), novio: CLEAN.s(c.novio), fecha: CLEAN.d(c.fecha), lugar: CLEAN.s(c.lugar), presupuesto: CLEAN.n(c.presupuesto),
    hora: CLEAN.t(c.hora), ceremonia: ['civil', 'religiosa'].includes(c.ceremonia) ? c.ceremonia : '',
    prefs: { texto: p.texto === 'rosa' ? 'rosa' : 'legible', letra: p.letra === 'grande' ? 'grande' : 'normal', aviso: [7, 15, 30, 60].includes(+p.aviso) ? +p.aviso : 30, porMesa: Math.min(40, Math.max(1, Math.round(+p.porMesa || PREFS.porMesa))) }
  };
}
function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const st = freshState();
  st.config = cleanConfig(raw.config);
  if (st.config && !st.config.fecha) st.config = null;
  for (const [key, sch] of Object.entries(SCHEMA)) {
    if (!Array.isArray(raw[key])) continue;
    st[key] = raw[key].filter(x => x && typeof x === 'object').map(x => {
      const o = {};
      for (const [f, t] of Object.entries(sch)) o[f] = CLEAN[t](x[f]);
      return o;
    });
  }
  if (!st.cats.some(c => c.id === 'otros')) st.cats.push({ id: 'otros', nombre: 'Otros', previsto: null });
  st.descartadas = Array.isArray(raw.descartadas) ? raw.descartadas.filter(okId) : [];
  const m = raw.meta || {};
  st.meta = { creado: CLEAN.n(m.creado) || Date.now(), ultimaCopia: CLEAN.n(m.ultimaCopia), cambios: CLEAN.n(m.cambios) || 0, ocultarInstalar: m.ocultarInstalar === true };
  return st;
}
let S = freshState();
let saveQueue = Promise.resolve();
function save(count = true) {
  if (count) S.meta.cambios++;
  const snap = JSON.parse(JSON.stringify(S));
  saveQueue = saveQueue.then(() => DB.put('kv', 'state', snap)).catch(() => toast('No se ha podido guardar. Haz una copia de seguridad.'));
  return saveQueue;
}
const byId = (list, id) => S[list].find(x => x.id === id);
function upsert(list, obj) {
  if (!obj.id) { obj.id = uid(); S[list].push(obj); return obj; }
  const old = byId(list, obj.id);
  if (old) return Object.assign(old, obj);
  S[list].push(obj); return obj;
}
const remove = (list, id) => { S[list] = S[list].filter(x => x.id !== id); };
const catName = id => (byId('cats', id) || {}).nombre || 'Otros';
const catOptions = () => S.cats.map(c => [c.id, c.nombre]);

/* Archivos (fotos y contratos) */
async function putFile(blob, name) {
  const id = uid();
  await DB.put('files', id, { type: blob.type || 'application/octet-stream', name: name || '', buf: await blob.arrayBuffer() });
  return id;
}
const urlCache = new Map();
async function fileUrl(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const f = await DB.get('files', id);
  if (!f) return null;
  const u = URL.createObjectURL(new Blob([f.buf], { type: f.type }));
  urlCache.set(id, u);
  return u;
}
async function delFile(id) {
  if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
  await DB.del('files', id);
}

/* ---------- Avisos, hojas y diálogos ---------- */
let toastTimer = 0, toastFn = null;
function toast(msg, action, fn) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button data-act="toast-go">${esc(action)}</button>` : '');
  toastFn = fn || null;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 9000 : 2800);
}

let sheetOpen = false, sheetPushed = false, ignorePop = 0, sheetOnClose = null;
function openSheet(title, html, mount) {
  const v = $('#sheet');
  v.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="round sm" data-act="close" aria-label="Cerrar">${ico('x', 'sm')}</button></header><div class="body">${html}</div></div>`;
  v.hidden = false;
  document.body.style.overflow = 'hidden';
  if (!sheetPushed) { history.pushState({ sheet: 1 }, ''); sheetPushed = true; }
  sheetOpen = true;
  sheetOnClose = null;
  if (mount) mount($('.body', v));
}
function hideSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  $('#sheet').hidden = true; $('#sheet').innerHTML = '';
  document.body.style.overflow = '';
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
}
function closeSheet() {
  hideSheet();
  setTimeout(() => { if (!sheetOpen && sheetPushed) { sheetPushed = false; ignorePop++; history.back(); } }, 0);
}
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop--; return; }
  sheetPushed = false;
  closeDialog(false);
  hideSheet();
});
function go(path) {
  const h = '#/' + path;
  if (sheetPushed) {
    sheetPushed = false; hideSheet();
    history.replaceState(null, '', h);
    render();
  } else if (location.hash === h) render();
  else location.hash = h;
}

let dlgResolve = null;
function closeDialog(val) {
  const d = $('#dlg');
  if (d.hidden) return;
  d.hidden = true; d.innerHTML = '';
  const r = dlgResolve; dlgResolve = null;
  if (r) r(val);
}
function ask({ title, text, ok = 'Aceptar', danger = false }) {
  closeDialog(false);
  return new Promise(res => {
    dlgResolve = res;
    const d = $('#dlg');
    d.innerHTML = `<div class="box" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="btns"><button class="btn line" data-act="dlg-no">Cancelar</button><button class="btn ${danger ? 'bad' : ''}" data-act="dlg-yes">${esc(ok)}</button></div></div>`;
    d.hidden = false;
    $('[data-act=dlg-no]', d).focus();
  });
}

/* ---------- Formularios ---------- */
function fieldHtml(f, v) {
  if (f.type === 'html') return f.html;
  const req = f.required ? ' required' : '';
  if (f.type === 'check') return `<label class="check"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
  if (f.type === 'chips') {
    const val = v || v === '' ? String(v) : String(f.options[0][0]);
    return `<fieldset class="field" data-f="${f.k}"><legend>${esc(f.label)}</legend><div class="seg">${f.options.map(([o, l]) => `<label><input type="radio" name="${f.k}" value="${esc(o)}" ${val === String(o) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></fieldset>`;
  }
  let input;
  if (f.type === 'select') input = `<select name="${f.k}"${req}>${f.options.map(([o, l]) => `<option value="${esc(o)}" ${String(v ?? '') === String(o) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (f.type === 'textarea') input = `<textarea name="${f.k}" placeholder="${esc(f.ph || '')}">${esc(v || '')}</textarea>`;
  else {
    const type = f.type === 'money' || f.type === 'number' ? 'text' : (f.type || 'text');
    const mode = f.type === 'money' ? ' inputmode="decimal"' : f.type === 'number' ? ' inputmode="numeric"' : '';
    const val = f.type === 'money' && typeof v === 'number' ? String(v).replace('.', ',') : (v ?? '');
    const list = f.list ? ` list="dl_${f.k}"` : '';
    const auto = ['text', 'tel', 'email', 'url'].includes(type) ? ' autocomplete="off"' : '';
    input = `<input type="${type}" name="${f.k}" value="${esc(val)}" placeholder="${esc(f.ph || '')}"${mode}${req}${list}${auto}>`;
    if (f.list) input += `<datalist id="dl_${f.k}">${[...new Set(f.list.filter(Boolean))].map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
  }
  return `<label class="field" data-f="${f.k}"><span>${esc(f.label)}</span>${input}</label>`;
}
function readFields(form, fields) {
  const out = {};
  let bad = null;
  $$('.field.err', form).forEach(e => { e.classList.remove('err'); $$('em', e).forEach(m => m.remove()); });
  const fail = (f, msg) => {
    const box = $(`[data-f="${f.k}"]`, form);
    if (box) { box.classList.add('err'); box.insertAdjacentHTML('beforeend', `<em>${esc(msg)}</em>`); }
    bad = bad || box || true;
  };
  for (const f of fields) {
    if (f.type === 'html') continue;
    const el = form.elements[f.k];
    if (!el) continue;
    if (f.type === 'check') { out[f.k] = el.checked; continue; }
    let v = String(el.value || '').trim();
    if (el.validity && el.validity.badInput) { fail(f, 'Revisa este dato'); continue; }
    if (f.required && !v) { fail(f, 'Este dato es necesario'); continue; }
    if (f.type === 'money' || f.type === 'number') {
      const n = parseMoney(v);
      if (Number.isNaN(n)) { fail(f, 'Escribe un número, por ejemplo 1.500'); continue; }
      out[f.k] = n; continue;
    }
    if (f.type === 'date' && v && !parseD(v)) { fail(f, 'Fecha no válida'); continue; }
    out[f.k] = v;
  }
  if (bad && bad.scrollIntoView) bad.scrollIntoView({ block: 'center' });
  return bad ? null : out;
}
function openForm({ title, fields, values = {}, submit = 'Guardar', onSave, onDelete, deleteText, intro = '', mount }) {
  openSheet(title, `${intro}<form novalidate>${fields.map(f => fieldHtml(f, values[f.k])).join('')}<div class="btns"><button type="submit" class="btn block">${esc(submit)}</button></div>${onDelete ? '<div class="center" style="margin-top:8px"><button type="button" class="link red" data-del>Eliminar</button></div>' : ''}</form>`, body => {
    const form = $('form', body);
    let busy = false;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (busy) return;
      const v = readFields(form, fields);
      if (!v) return;
      busy = true;
      try { if (await onSave(v, form) !== false) closeSheet(); }
      finally { busy = false; }
    });
    if (onDelete) $('[data-del]', form).addEventListener('click', async () => {
      if (await ask({ title: 'Eliminar', text: deleteText || '¿Seguro que quieres eliminarlo?', ok: 'Eliminar', danger: true })) { await onDelete(); closeSheet(); }
    });
    if (mount) mount(body, form);
  });
}

/* ---------- Componentes ---------- */
const head = (title, sub, right = '') => `<div class="head"><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${right}</div>`;
const empty = (icon, title, text, act, label) => `<div class="empty">${ico(icon, 'lg')}<h3>${esc(title)}</h3><p>${esc(text)}</p>${act ? `<button class="btn" data-act="${act}">${ico('plus', 'sm')}${esc(label)}</button>` : ''}</div>`;
const fab = (act, label) => `<button class="btn fab" data-act="${act}">${ico('plus', 'sm')}${esc(label)}</button>`;
const chips = (act, options, cur) => `<div class="chips">${options.map(([v, l]) => `<button data-act="${act}" data-v="${esc(v)}" class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
const tabs = (act, options, cur) => `<div class="tabs">${options.map(([v, l]) => `<button data-act="${act}" data-v="${v}" class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
const searchBox = (key, ph, val) => `<label class="search">${ico('search', 'sm')}<input type="search" data-inp="${key}" value="${esc(val)}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" autocomplete="off"></label>`;
const bar = (val, max) => `<div class="bar ${max > 0 && val > max ? 'over' : ''}"><i style="width:${max > 0 ? Math.min(100, val / max * 100) : val > 0 ? 100 : 0}%"></i></div>`;
const contactButtons = (tel, waText) => tel ? `<a class="round sm" href="${esc(telHref(tel))}" aria-label="Llamar">${ico('phone', 'sm')}</a>${waNumber(tel) ? `<a class="round sm" href="${esc(waHref(tel, waText))}" target="_blank" rel="noopener" aria-label="WhatsApp">${ico('chat', 'sm')}</a>` : ''}` : '';

/* ---------- Compartir y descargar ---------- */
function downloadBlob(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// Se entrega en dos pasos porque el iPhone exige un toque directo para compartir
function deliverFile(name, blob, info, done) {
  const file = new File([blob], name, { type: blob.type });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  openSheet('Archivo listo', `<p>${esc(info || name)}</p><p class="note">${esc(name)}</p><div class="btns">${canShare ? `<button class="btn block" data-share>${ico('share', 'sm')}Guardar en Archivos o enviar</button>` : ''}<button class="btn block ${canShare ? 'soft' : ''}" data-down>Descargar</button></div>`, body => {
    const ok = () => { if (done) done(); closeSheet(); };
    if (canShare) $('[data-share]', body).addEventListener('click', async () => {
      try { await navigator.share({ files: [file] }); ok(); }
      catch (e) { if (e.name !== 'AbortError') toast('No se ha podido compartir. Usa «Descargar».'); }
    });
    $('[data-down]', body).addEventListener('click', () => { downloadBlob(name, blob); ok(); });
  });
}
async function shareText(title, text) {
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Texto copiado. Pégalo donde quieras.'); }
  catch { openSheet(title, `<label class="field"><span>Copia este texto</span><textarea rows="12" readonly>${esc(text)}</textarea></label>`); }
}

/* ---------- Rutas y eventos ---------- */
const V = {}, ACT = {}, INP = {}, CHG = {};
let route = { name: '', arg: '' };
const NAV = [['inicio', 'Inicio', 'home'], ['presupuesto', 'Presupuesto', 'wallet'], ['invitados', 'Invitados', 'users'], ['tareas', 'Tareas', 'check'], ['mas', 'Más', 'grid']];
function applyPrefs() {
  const p = (S.config && S.config.prefs) || PREFS;
  document.documentElement.classList.toggle('rosa', p.texto === 'rosa');
  document.documentElement.classList.toggle('grande', p.letra === 'grande');
}
function render() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const next = { name: parts[0] || 'inicio', arg: parts[1] || '' };
  const changed = next.name !== route.name || next.arg !== route.arg;
  const y = window.scrollY;
  route = next;
  applyPrefs();
  const main = $('#main'), nav = $('#nav');
  document.body.classList.toggle('onboarding', !S.config);
  nav.hidden = !S.config;
  const name = !S.config ? 'bienvenida' : V[route.name] && route.name !== 'bienvenida' ? route.name : 'inicio';
  const view = V[name](route.arg);
  main.innerHTML = view.html;
  if (view.mount) view.mount(main);
  if (S.config) {
    const tab = NAV.some(n => n[0] === name) ? name : 'mas';
    nav.innerHTML = NAV.map(([k, l, i]) => `<button data-act="nav" data-v="${k}" class="${k === tab ? 'on' : ''}" ${k === tab ? 'aria-current="page"' : ''}><i>${ico(i)}</i>${l}</button>`).join('');
  }
  window.scrollTo(0, changed ? 0 : y);
}
const commit = msg => { save(); render(); if (msg) toast(msg); };

ACT.close = () => closeSheet();
ACT['dlg-no'] = () => closeDialog(false);
ACT['dlg-yes'] = () => closeDialog(true);
ACT['toast-go'] = () => { $('#toast').hidden = true; if (toastFn) toastFn(); };
ACT.go = el => go(el.dataset.v);
ACT.nav = el => {
  if (el.dataset.v !== 'mas') return go(el.dataset.v);
  const items = [['proveedores', 'Proveedores', 'shop'], ['calendario', 'Calendario', 'calendar'], ['mesas', 'Plano de mesas', 'table'], ['dia', 'Día de la boda', 'clock'], ['inspiracion', 'Inspiración', 'image'], ['config', 'Configuración', 'settings']];
  openSheet('Más secciones', `<div class="menu-grid">${items.map(([k, l, i]) => `<button data-act="go" data-v="${k}">${ico(i, 'lg')}${l}</button>`).join('')}</div>`);
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  const native = e.target.closest('a[href],label,input,select,textarea');
  if (native && (!el || (el !== native && el.contains(native)))) return;
  if (!el) {
    if (e.target.id === 'sheet') closeSheet();
    if (e.target.id === 'dlg') closeDialog(false);
    return;
  }
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('#dlg').hidden) closeDialog(false); else if (sheetOpen) closeSheet(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('input', e => { const f = INP[e.target.dataset.inp]; if (f) f(e.target.value, e.target); });
document.addEventListener('change', e => { const f = CHG[e.target.dataset.chg]; if (f) f(e.target); });
addEventListener('hashchange', () => { if (sheetOpen) { sheetPushed = false; hideSheet(); } render(); });
