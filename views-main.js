'use strict';
/* Bienvenida, Inicio, Presupuesto y Proveedores */
const esIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let promptInstalar = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalar = e; if (S.config && route.name === 'inicio') render(); });
ACT.instalar = async () => { if (!promptInstalar) return; const p = promptInstalar; promptInstalar = null; p.prompt(); await p.userChoice; render(); };

const CAMPOS_BODA = [
  { k: 'novia', label: 'Nombre de la novia', required: true },
  { k: 'novio', label: 'Nombre del novio', required: true },
  { k: 'fecha', label: 'Fecha de la boda', type: 'date', required: true },
  { k: 'lugar', label: 'Lugar de celebración', ph: 'Finca, restaurante, iglesia…' },
  { k: 'presupuesto', label: 'Presupuesto inicial (€)', type: 'money', ph: 'Por ejemplo, 18.000' }
];

V.bienvenida = () => ({
  html: `<div class="welcome"><img class="logo" src="icons/icon-192.png" alt=""><h1>♡ ElisaPlanet ♡</h1><p class="tag">Tu boda, organizada hasta el último detalle.</p><h2>Personaliza vuestra boda</h2><p class="note">Vamos a preparar vuestro espacio de organización.</p></div>
  ${esIOS() && !instalada() ? '<div class="card blush" style="margin-top:16px"><b>Antes de empezar, en iPhone</b><p class="note">Pulsa Compartir y «Añadir a pantalla de inicio». Abre ElisaPlanet desde su icono y rellénala allí: el icono guarda sus datos aparte de Safari.</p></div>' : ''}
  <form id="inicioForm" novalidate style="margin-top:18px">${CAMPOS_BODA.map(f => fieldHtml(f, '')).join('')}<div class="btns"><button type="submit" class="btn block">Crear nuestro espacio</button></div></form>
  <p class="center" style="margin-top:14px"><button class="link" data-act="importar">Recuperar una copia de seguridad</button></p>`,
  mount(main) {
    const form = $('#inicioForm', main);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = readFields(form, CAMPOS_BODA);
      if (!v) return;
      S.config = cleanConfig(v);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      save();
      go('inicio');
    });
  }
});

/* ---------- Inicio ---------- */
function portada() {
  const c = S.config, falta = daysBetween(today(), c.fecha);
  let num, txt;
  if (falta > 1) { num = falta; txt = 'días para el gran día'; }
  else if (falta === 1) { num = 1; txt = 'día. ¡Os casáis mañana!'; }
  else if (falta === 0) { num = '¡Hoy!'; txt = 'Es el gran día'; }
  else { num = -falta; txt = falta === -1 ? 'día de casados' : 'días de casados'; }
  const larga = fmtLong(c.fecha);
  return `<section class="cover">${ico('heart', 'heart')}<h1>${esc(c.novia)}<span>&amp;</span>${esc(c.novio)}</h1><p class="when"><b>${esc(mayus(larga))}${c.hora ? ', ' + esc(c.hora) : ''}</b>${esc(c.lugar)}</p><div class="count">${num}</div><p>${txt}</p>${falta === 0 ? '<div class="btns"><button class="btn" data-act="go" data-v="dia">Ver el cronograma</button></div>' : ''}</section>`;
}
function anillo(pct) {
  const L = 2 * Math.PI * 44;
  return `<svg class="ring" viewBox="0 0 104 104" role="img" aria-label="${pct} por ciento organizado"><circle cx="52" cy="52" r="44" fill="none" stroke="#FCE8EF" stroke-width="8"/><circle cx="52" cy="52" r="44" fill="none" stroke="#C75D83" stroke-width="8" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - pct / 100)}" transform="rotate(-90 52 52)" ${pct ? '' : 'opacity="0"'}/><text x="52" y="61" text-anchor="middle">${pct}%</text></svg>`;
}
const filaAgenda = x => `<button class="row" data-act="abrir-${x.tipo}" data-id="${x.id}"><span class="round">${ico(x.tipo === 'pago' ? 'wallet' : x.tipo === 'tarea' ? 'check' : 'calendar', 'sm')}</span><span class="grow"><b>${esc(x.titulo)}</b><small>${esc(x.sub)}${x.hora ? ', ' + esc(x.hora) : ''}</small></span><small class="${x.fecha < today() ? 'red' : ''}">${esc(when(x.fecha))}</small></button>`;
const filaSug = s => `<div class="row"><span class="grow"><b>${esc(s.t)}</b><small class="${s.due < today() ? 'red' : ''}">${esc(plazoSug(s))}</small></span><button class="btn soft sm" data-act="sug-add" data-v="${s.k}">Añadir</button></div>`;

V.inicio = () => {
  const p = progreso(), av = olvidos(), px = proximos(S.config.prefs.aviso), t = totales(), as = asistente();
  const sugs = [...as.atrasadas, ...as.ahora].slice(0, 3);
  const vistos = UI.todosAvisos ? av : av.slice(0, 5);
  const vacio = !S.tareas.length && !S.proveedores.length && !S.personas.length && !S.gastos.length;
  const instalar = !instalada() && !S.meta.ocultarInstalar && (promptInstalar || esIOS());
  return {
    html: `<div class="brand">ElisaPlanet<button data-act="go" data-v="config" aria-label="Configuración">${ico('settings')}</button></div>
    ${portada()}
    ${DB.volatile ? '<div class="card" style="margin-top:14px"><b class="red">No se puede guardar en este navegador</b><p class="note">Sal del modo privado o abre ElisaPlanet desde su icono.</p></div>' : ''}
    ${instalar ? `<div class="card" style="margin-top:14px"><b>Tenla siempre a mano</b><p class="note">${promptInstalar ? 'Instala ElisaPlanet en tu móvil.' : 'En Safari: Compartir y «Añadir a pantalla de inicio». El icono guarda sus datos aparte, así que haz una copia aquí y recupérala allí.'}</p><div class="btns">${promptInstalar ? '<button class="btn sm" data-act="instalar">Instalar</button>' : ''}<button class="btn line sm" data-act="no-instalar">Ahora no</button></div></div>` : ''}
    <section class="sec"><header><h2>Organización completada</h2></header><div class="card ringrow">${anillo(p.pct)}<div class="areas">${p.areas.map(a => `<div><span>${a.n}</span><span>${a.de ? a.ok + ' de ' + a.de : 'sin datos'}</span></div>`).join('')}</div></div></section>
    <section class="sec"><header><h2>Detector de olvidos</h2>${av.length ? `<span class="pill ${av[0].nivel === 'alta' ? 'bad' : 'warn'}">${av.length}</span>` : ''}</header>
      ${av.length ? `<div class="list">${vistos.map((a, i) => `<button class="alert ${a.nivel}" data-act="aviso" data-v="${i}"><i class="dot"></i><span class="grow">${esc(a.texto)}</span>${ico('chevron', 'sm')}</button>`).join('')}</div>${av.length > 5 ? `<p class="center"><button class="link" data-act="mas-avisos">${UI.todosAvisos ? 'Ver menos' : `Ver los ${av.length} avisos`}</button></p>` : ''}` : `<div class="card"><p class="note">${vacio ? 'Cuando añadas tareas, invitados y proveedores, aquí aparecerá lo que se esté quedando atrás.' : 'Todo en orden por ahora.'}</p></div>`}
    </section>
    <section class="sec"><header><h2>Próximos vencimientos</h2><button class="link" data-act="go" data-v="calendario">Calendario</button></header>
      ${px.length ? `<div class="list">${px.slice(0, 6).map(filaAgenda).join('')}</div>${px.length > 6 ? `<p class="center"><button class="link" data-act="go" data-v="calendario">${px.length - 6} más en el calendario</button></p>` : ''}` : `<div class="card"><p class="note">Nada pendiente en los próximos ${S.config.prefs.aviso} días.</p></div>`}
    </section>
    <section class="sec"><header><h2>Presupuesto</h2><button class="link" data-act="go" data-v="presupuesto">Ver detalle</button></header>
      <div class="card" role="button" tabindex="0" data-act="go" data-v="presupuesto">
        ${t.presupuesto != null ? `<p><span class="serif" style="font-size:1.7rem">${eur(t.real)}</span> de ${eur(t.presupuesto)}</p>${bar(t.real, t.presupuesto)}<p class="note" style="margin-top:8px">${t.saldo >= 0 ? 'Disponible: ' + eur(t.saldo) : '<span class="red">Excedido en ' + eur(-t.saldo) + '</span>'}. Pendiente de pago: ${eur(t.pendiente)}.</p>` : `<p><span class="serif" style="font-size:1.7rem">${eur(t.real)}</span> comprometidos</p><p class="note">Añade el presupuesto total para ver cuánto queda.</p>`}
      </div>
    </section>
    <section class="sec"><header><h2>Asistente de organización</h2><button class="link" data-act="ver-asistente">Ver todo</button></header>
      ${sugs.length ? `<div class="list">${sugs.map(filaSug).join('')}</div>` : '<div class="card"><p class="note">No hay sugerencias urgentes.</p></div>'}
    </section>`
  };
};
ACT['no-instalar'] = () => { S.meta.ocultarInstalar = true; save(false); render(); };
ACT['mas-avisos'] = () => { UI.todosAvisos = !UI.todosAvisos; render(); };
ACT.aviso = el => { const a = olvidos()[+el.dataset.v]; if (!a) return; if (a.ui) Object.assign(UI, a.ui); go(a.ir); };
ACT['ver-asistente'] = () => { UI.tareaTab = 'asis'; go('tareas'); };

/* ---------- Pagos ---------- */
function formPago(ref, pago) {
  openForm({
    title: pago ? 'Editar pago' : 'Añadir pago',
    intro: `<p class="note" style="margin-bottom:12px">${esc(nombreRef(ref))}</p>`,
    values: pago || {},
    fields: [
      { k: 'concepto', label: 'Concepto', ph: 'Señal, segundo plazo, pago final…' },
      { k: 'importe', label: 'Importe (€)', type: 'money', required: true },
      { k: 'fecha', label: 'Fecha de pago prevista', type: 'date' },
      { k: 'anticipo', label: 'Es un anticipo o señal', type: 'check' },
      { k: 'pagado', label: 'Ya está pagado', type: 'check' }
    ],
    onSave(v) {
      if (!(v.importe > 0)) { toast('El importe debe ser mayor que cero'); return false; }
      upsert('pagos', { id: pago && pago.id, ref, ...v, fechaPago: v.pagado ? (pago && pago.fechaPago) || today() : '' });
      commit(activarProveedor(ref) || 'Pago guardado');
    },
    onDelete: pago ? () => { remove('pagos', pago.id); commit('Pago eliminado'); } : null
  });
}
// Si hay dinero entregado a un proveedor, pasa a «Contratado»
function activarProveedor(ref) {
  const p = byId('proveedores', ref);
  if (!p || p.estado === 'contratado' || p.estado === 'descartado' || !pagosDe(ref).some(x => x.pagado)) return '';
  p.estado = 'contratado';
  return `${p.nombre} pasa a «Contratado»`;
}
function filaPago(p, conNombre) {
  const vencido = !p.pagado && p.fecha && p.fecha < today();
  const cuando = p.pagado ? (p.fechaPago ? 'Pagado: ' + when(p.fechaPago).toLowerCase() : 'Pagado') : p.fecha ? (vencido ? 'Vencido: ' : 'Vence: ') + when(p.fecha).toLowerCase() : 'Sin fecha';
  return `<div class="row" role="button" tabindex="0" data-act="abrir-pago" data-id="${p.id}"><button class="tick ${p.pagado ? 'on' : ''}" data-act="pago-tick" data-id="${p.id}" aria-label="${p.pagado ? 'Marcar como pendiente' : 'Marcar como pagado'}">${ico('tick', 'sm')}</button><span class="grow"><b>${esc(conNombre ? nombreRef(p.ref) : p.concepto || (p.anticipo ? 'Anticipo' : 'Pago'))}</b><small class="${vencido ? 'red' : ''}">${conNombre && p.concepto ? esc(p.concepto) + '. ' : ''}${esc(cuando)}</small></span><span class="amt">${eur(p.importe)}</span></div>`;
}
ACT['abrir-pago'] = el => { const p = byId('pagos', el.dataset.id); if (p) formPago(p.ref, p); };
ACT['pago-tick'] = el => {
  const p = byId('pagos', el.dataset.id);
  if (!p) return;
  p.pagado = !p.pagado; p.fechaPago = p.pagado ? today() : '';
  const aviso = activarProveedor(p.ref);
  const enHoja = !$('#sheet').hidden;
  save(); render();
  if (enHoja) verGasto(p.ref);
  toast(aviso || (p.pagado ? 'Marcado como pagado' : 'Marcado como pendiente'));
};

/* ---------- Gastos ---------- */
function formGasto(g, cat) {
  openForm({
    title: g ? 'Editar gasto' : 'Añadir gasto',
    values: g || { cat: cat || 'otros' },
    fields: [
      { k: 'concepto', label: 'Concepto', required: true, ph: 'Alianzas, detalles, tasas…' },
      { k: 'cat', label: 'Categoría', type: 'select', options: catOptions() },
      { k: 'importe', label: 'Coste total (€)', type: 'money' },
      ...(g ? [] : [{ k: 'anticipo', label: 'Anticipo ya pagado (€), si lo hay', type: 'money' }]),
      { k: 'notas', label: 'Notas', type: 'textarea' }
    ],
    onSave(v) {
      const { anticipo, ...datos } = v;
      const o = upsert('gastos', { id: g && g.id, ...datos });
      if (anticipo > 0) upsert('pagos', { ref: o.id, concepto: 'Anticipo', importe: anticipo, fecha: today(), pagado: true, fechaPago: today(), anticipo: true });
      commit('Gasto guardado');
    }
  });
}
function verGasto(id) {
  const g = byId('gastos', id);
  if (!g) return;
  const l = lineas().find(x => x.id === id), ps = pagosDe(id);
  openSheet(g.concepto, `<p class="note">${esc(catName(catOf(g.cat)))}</p>
    <div class="figs three" style="margin:12px 0"><div><span>Coste</span><b>${eur(l.importe)}</b></div><div><span>Pagado</span><b>${eur(l.pagado)}</b></div><div><span>Falta</span><b>${eur(r2(l.importe - l.pagado))}</b></div></div>
    ${g.notas ? `<p style="white-space:pre-wrap;margin-bottom:12px">${esc(g.notas)}</p>` : ''}
    ${ps.length ? `<div class="list">${ps.map(p => filaPago(p)).join('')}</div>` : ''}
    <div class="btns"><button class="btn" data-act="pago-nuevo" data-id="${id}">Añadir pago</button><button class="btn soft" data-act="gasto-editar" data-id="${id}">Editar</button></div>
    <p class="center" style="margin-top:8px"><button class="link red" data-act="gasto-borrar" data-id="${id}">Eliminar gasto</button></p>`);
}
ACT['pago-nuevo'] = el => formPago(el.dataset.id);
ACT['gasto-nuevo'] = el => formGasto(null, el.dataset.cat);
ACT['gasto-editar'] = el => formGasto(byId('gastos', el.dataset.id));
ACT['gasto-borrar'] = async el => {
  const id = el.dataset.id;
  if (!await ask({ title: 'Eliminar gasto', text: 'Se borrarán también sus pagos.', ok: 'Eliminar', danger: true })) return;
  remove('gastos', id); S.pagos = S.pagos.filter(p => p.ref !== id);
  closeSheet(); commit('Gasto eliminado');
};
ACT.linea = el => { if (byId('gastos', el.dataset.id)) verGasto(el.dataset.id); else go('proveedor/' + el.dataset.id); };

/* ---------- Presupuesto ---------- */
V.presupuesto = () => {
  const t = totales(), cats = porCategoria(), pend = pagosPendientes();
  const hechos = S.pagos.filter(p => p.pagado && (byId('proveedores', p.ref) || byId('gastos', p.ref))).sort((a, b) => (b.fechaPago || '').localeCompare(a.fechaPago || ''));
  const avisos = olvidos().filter(a => a.ir === 'presupuesto' && a.nivel === 'alta');
  const usadas = cats.filter(c => c.real || c.previsto != null), libres = cats.filter(c => !c.real && c.previsto == null);
  const filaCat = c => `<button class="row" data-act="cat" data-id="${c.id}"><span class="grow"><b>${esc(c.nombre)}</b><small>${c.previsto != null ? eur(c.real) + ' de ' + eur(c.previsto) + ' previstos' : c.real ? 'Sin importe previsto' : 'Sin gastos todavía'}</small>${c.previsto != null || c.real ? bar(c.real, c.previsto || 0) : ''}${c.exceso ? `<small class="red">Se pasa ${eur(c.exceso)}</small>` : ''}</span><span class="amt">${eur(c.real)}</span></button>`;
  return {
    html: `${head('Presupuesto', 'Lo previsto, lo real y lo que falta por pagar')}
    <div class="figs">
      <button data-act="editar-presupuesto"><span>Presupuesto total (tocar para cambiar)</span><b>${t.presupuesto != null ? eur(t.presupuesto) : 'Añadir'}</b></button>
      <div><span>Gastos previstos</span><b>${eur(t.previsto)}</b></div>
      <div><span>Gastos reales</span><b>${eur(t.real)}</b></div>
      <div><span>Anticipos</span><b>${eur(t.anticipos)}</b></div>
      <div><span>Pagos pendientes</span><b>${eur(t.pendiente)}</b></div>
      <div><span>Saldo disponible</span><b class="${t.saldo < 0 ? 'red' : ''}">${t.saldo != null ? eur(t.saldo) : 'Sin total'}</b></div>
    </div>
    ${t.presupuesto ? bar(t.real, t.presupuesto) : ''}
    ${avisos.length ? `<div class="list" style="margin-top:14px">${avisos.map(a => `<div class="alert alta"><i class="dot"></i><span class="grow">${esc(a.texto)}</span></div>`).join('')}</div>` : ''}
    <section class="sec"><header><h2>Por pagar</h2></header>
      ${pend.length ? `<div class="list">${pend.map(p => filaPago(p, true)).join('')}</div>` : '<div class="card"><p class="note">No hay pagos programados. Los plazos se añaden dentro de cada gasto o proveedor.</p></div>'}
      ${hechos.length ? `<p class="center"><button class="link" data-act="ver-pagados">${UI.verPagados ? 'Ocultar pagos realizados' : `Ver pagos realizados (${hechos.length})`}</button></p>${UI.verPagados ? `<div class="list">${hechos.map(p => filaPago(p, true)).join('')}</div>` : ''}` : ''}
    </section>
    <section class="sec"><header><h2>Por categorías</h2></header>
      ${t.presupuesto && !t.previsto ? '<div class="card blush" style="margin-bottom:10px"><p>¿Te ayudo a repartir el presupuesto? Propongo un reparto orientativo que puedes ajustar.</p><div class="btns"><button class="btn sm" data-act="reparto">Proponer reparto</button></div></div>' : ''}
      ${usadas.length ? `<div class="list" style="margin-bottom:10px">${usadas.map(filaCat).join('')}</div>` : ''}
      ${libres.length ? `<div class="list">${libres.map(filaCat).join('')}</div>` : ''}
      <p class="center"><button class="link" data-act="cat-nueva">Añadir categoría</button></p>
    </section>
    ${fab('gasto-nuevo', 'Añadir gasto')}`
  };
};
ACT['ver-pagados'] = () => { UI.verPagados = !UI.verPagados; render(); };
ACT['editar-presupuesto'] = () => openForm({
  title: 'Presupuesto total', values: S.config, fields: [{ k: 'presupuesto', label: 'Presupuesto total (€)', type: 'money' }],
  onSave(v) { S.config.presupuesto = v.presupuesto; commit('Presupuesto actualizado'); }
});
ACT.reparto = async () => {
  if (!await ask({ title: 'Reparto orientativo', text: `Repartiré ${eur(S.config.presupuesto)} entre las categorías con porcentajes habituales. Son solo una guía: ajústalos a vuestros precios reales.`, ok: 'Repartir' })) return;
  const total = S.config.presupuesto;
  for (const [id, , pct] of CATS) { const c = byId('cats', id); if (c && pct) c.previsto = Math.round(total * pct / 100); }
  commit('Reparto aplicado');
};
ACT['cat-nueva'] = () => openForm({
  title: 'Nueva categoría', fields: [{ k: 'nombre', label: 'Nombre', required: true }, { k: 'previsto', label: 'Importe previsto (€)', type: 'money' }],
  onSave(v) { upsert('cats', v); commit('Categoría añadida'); }
});
ACT.cat = el => {
  const c = porCategoria().find(x => x.id === el.dataset.id);
  if (!c) return;
  const propia = !CATS.some(x => x[0] === c.id);
  const usada = S.gastos.some(g => g.cat === c.id) || S.proveedores.some(p => p.cat === c.id);
  openForm({
    title: c.nombre,
    values: c,
    fields: [
      ...(propia ? [{ k: 'nombre', label: 'Nombre', required: true }] : []),
      { k: 'previsto', label: 'Importe previsto (€)', type: 'money' },
      { type: 'html', html: `${c.lineas.length ? `<div class="list" style="margin-bottom:10px">${c.lineas.map(l => `<button type="button" class="row" data-act="linea" data-id="${l.id}"><span class="grow"><b>${esc(l.nombre)}</b><small>Pagado ${eur(l.pagado)}${l.tipo === 'prov' ? ', proveedor' : ''}</small></span><span class="amt">${eur(l.importe)}</span></button>`).join('')}</div>` : ''}<button type="button" class="btn soft block" data-act="gasto-nuevo" data-cat="${c.id}">Añadir gasto en esta categoría</button>` }
    ],
    onSave(v) { Object.assign(byId('cats', c.id), v); commit('Categoría guardada'); },
    onDelete: propia && !usada ? () => { remove('cats', c.id); commit('Categoría eliminada'); } : null
  });
};

/* ---------- Proveedores ---------- */
const ESTADOS_PROV = [['contactado', 'Contactado'], ['presupuesto', 'Con presupuesto'], ['contratado', 'Contratado'], ['descartado', 'Descartado']];
const pillProv = p => `<span class="pill ${p.estado === 'contratado' ? 'ok' : p.estado === 'descartado' ? 'bad' : ''}">${(ESTADOS_PROV.find(e => e[0] === p.estado) || ESTADOS_PROV[0])[1]}</span>`;
function formProveedor(p) {
  openForm({
    title: p ? 'Editar proveedor' : 'Añadir proveedor',
    values: p || { cat: UI.provCat || 'rest', estado: 'contactado' },
    fields: [
      { k: 'nombre', label: 'Nombre o empresa', required: true },
      { k: 'cat', label: 'Tipo', type: 'select', options: catOptions() },
      { k: 'estado', label: 'Situación', type: 'chips', options: ESTADOS_PROV },
      { k: 'contacto', label: 'Persona de contacto' },
      { k: 'tel', label: 'Teléfono', type: 'tel' },
      { k: 'email', label: 'Correo', type: 'email' },
      { k: 'web', label: 'Web o Instagram', type: 'text' },
      { k: 'importe', label: 'Precio presupuestado o acordado (€)', type: 'money' },
      { k: 'contrato', label: 'Contrato firmado', type: 'check' },
      { k: 'contratoFecha', label: 'Fecha del contrato', type: 'date' },
      { k: 'notas', label: 'Notas', type: 'textarea' }
    ],
    onSave(v) {
      const o = upsert('proveedores', { id: p && p.id, archivos: p ? p.archivos : [], ...v });
      save();
      if (p) { render(); toast('Proveedor guardado'); }
      else { toast('Proveedor añadido'); go('proveedor/' + o.id); return false; }
    }
  });
}
ACT['prov-nuevo'] = () => formProveedor();
ACT['prov-editar'] = el => formProveedor(byId('proveedores', el.dataset.id));
ACT['prov-ver'] = el => go('proveedor/' + el.dataset.id);
function listaProveedores() {
  const q = fold(UI.provQ);
  const list = S.proveedores.filter(p => {
    if (UI.provCat && p.cat !== UI.provCat) return false;
    if (UI.provFiltro === 'contratado' && p.estado !== 'contratado') return false;
    if (UI.provFiltro === 'estudio' && !['contactado', 'presupuesto'].includes(p.estado)) return false;
    if (UI.provFiltro === 'sincontrato' && !(p.estado === 'contratado' && !p.contrato)) return false;
    if (UI.provFiltro === 'descartado' && p.estado !== 'descartado') return false;
    return !q || fold([p.nombre, p.contacto, p.tel, catName(p.cat), p.notas].join(' ')).includes(q);
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  if (!list.length) return '<div class="card" style="margin-top:12px"><p class="note">Ningún proveedor coincide con la búsqueda.</p></div>';
  return `<div class="list" style="margin-top:12px">${list.map(p => `<div class="row" role="button" tabindex="0" data-act="prov-ver" data-id="${p.id}"><span class="grow"><b>${esc(p.nombre)}</b><small>${esc(catName(p.cat))}${p.importe != null ? ', ' + eur(p.importe) : ''}</small>${pillProv(p)} ${p.estado === 'contratado' && !p.contrato ? '<span class="pill warn">Sin contrato</span>' : ''}</span>${contactButtons(p.tel)}</div>`).join('')}</div>`;
}
V.proveedores = () => {
  const usadas = S.cats.filter(c => S.proveedores.some(p => p.cat === c.id));
  if (UI.provCat && !usadas.some(c => c.id === UI.provCat)) UI.provCat = '';
  if (!S.proveedores.length) return { html: head('Proveedores', 'Contactos, presupuestos, contratos y pagos') + empty('shop', 'Vuestro equipo', 'Restaurante, fotógrafo, DJ, flores, peluquería, transporte… Apunta cada contacto y compara presupuestos.', 'prov-nuevo', 'Añadir proveedor') };
  return {
    html: `${head('Proveedores', plural(S.proveedores.filter(p => p.estado === 'contratado').length, 'contratado', 'contratados') + ' de ' + S.proveedores.length)}
    ${searchBox('prov', 'Buscar proveedor', UI.provQ)}
    ${chips('prov-filtro', [['todos', 'Todos'], ['contratado', 'Contratados'], ['estudio', 'En estudio'], ['sincontrato', 'Sin contrato'], ['descartado', 'Descartados']], UI.provFiltro)}
    ${usadas.length > 1 ? chips('prov-cat', [['', 'Todos los tipos'], ...usadas.map(c => [c.id, c.nombre])], UI.provCat) : ''}
    <div id="lista">${listaProveedores()}</div>${fab('prov-nuevo', 'Añadir proveedor')}`
  };
};
INP.prov = v => { UI.provQ = v; $('#lista').innerHTML = listaProveedores(); };
ACT['prov-filtro'] = el => { UI.provFiltro = el.dataset.v; render(); };
ACT['prov-cat'] = el => { UI.provCat = el.dataset.v; render(); };

V.proveedor = id => {
  const p = byId('proveedores', id);
  if (!p) return V.proveedores();
  const ps = pagosDe(id).sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
  const pagado = r2(sum(ps.filter(x => x.pagado), x => x.importe));
  const web = safeUrl(p.web);
  return {
    html: `<button class="link" data-act="go" data-v="proveedores">‹ Proveedores</button>${head(p.nombre, catName(p.cat), `<button class="btn soft sm" data-act="prov-editar" data-id="${id}">Editar</button>`)}
    ${p.tel || p.email || web ? `<div class="btns" style="margin:0 0 14px">${p.tel ? `<a class="btn soft" href="${esc(telHref(p.tel))}">${ico('phone', 'sm')}Llamar</a>` : ''}${p.tel && waNumber(p.tel) ? `<a class="btn soft" href="${esc(waHref(p.tel))}" target="_blank" rel="noopener">${ico('chat', 'sm')}WhatsApp</a>` : ''}${p.email ? `<a class="btn soft" href="mailto:${esc(encodeURIComponent(p.email).replace(/%40/g, '@'))}">${ico('mail', 'sm')}Correo</a>` : ''}${web ? `<a class="btn soft" href="${esc(web)}" target="_blank" rel="noopener">${ico('link', 'sm')}Web</a>` : ''}</div>` : ''}
    ${p.contacto || p.tel || p.email ? `<div class="card">${p.contacto ? `<p><b>${esc(p.contacto)}</b></p>` : ''}${p.tel ? `<p>${esc(p.tel)}</p>` : ''}${p.email ? `<p style="overflow-wrap:anywhere">${esc(p.email)}</p>` : ''}</div>` : ''}
    <section class="sec"><header><h2>Situación</h2></header>${chips('prov-estado', ESTADOS_PROV, p.estado || 'contactado').replace(/data-act="prov-estado"/g, `data-act="prov-estado" data-id="${id}"`).replace('class="chips"', 'class="chips wrap"')}</section>
    <section class="sec"><header><h2>Presupuesto y pagos</h2></header>
      <div class="figs three"><div><span>Precio</span><b>${p.importe != null ? eur(p.importe) : 'Sin dato'}</b></div><div><span>Pagado</span><b>${eur(pagado)}</b></div><div><span>Falta</span><b>${eur(Math.max(0, r2(Math.max(p.importe || 0, sum(ps, x => x.importe)) - pagado)))}</b></div></div>
      ${ps.length ? `<div class="list" style="margin-top:10px">${ps.map(x => filaPago(x)).join('')}</div>` : ''}
      <div class="btns"><button class="btn" data-act="pago-nuevo" data-id="${id}">Añadir pago o plazo</button></div>
    </section>
    <section class="sec"><header><h2>Contrato</h2></header>
      <div class="card"><div class="row" style="padding:0;min-height:0"><button class="tick ${p.contrato ? 'on' : ''}" data-act="prov-contrato" data-id="${id}" aria-pressed="${p.contrato}" aria-label="Contrato firmado">${ico('tick', 'sm')}</button><span class="grow"><b>${p.contrato ? 'Contrato firmado' : 'Contrato sin firmar'}</b>${p.contrato && p.contratoFecha ? `<small>${esc(fmtFull(p.contratoFecha))}</small>` : ''}</span></div>
      ${p.archivos.map(f => `<div class="row" style="padding:10px 0 0;min-height:0">${ico('clip', 'sm')}<span class="grow"><small>${esc(f.nombre)}</small></span><button class="btn soft sm" data-act="arch-abrir" data-id="${id}" data-v="${f.id}">Abrir</button><button class="round sm" data-act="arch-borrar" data-id="${id}" data-v="${f.id}" aria-label="Quitar archivo">${ico('x', 'sm')}</button></div>`).join('')}
      <div class="btns"><label class="btn line block">${ico('clip', 'sm')}Adjuntar PDF o foto<input type="file" accept="application/pdf,image/*" data-chg="arch" data-id="${id}" hidden></label></div></div>
    </section>
    ${p.notas ? `<section class="sec"><header><h2>Notas</h2></header><div class="card" style="white-space:pre-wrap">${esc(p.notas)}</div></section>` : ''}
    <p class="center" style="margin-top:20px"><button class="link red" data-act="prov-borrar" data-id="${id}">Eliminar proveedor</button></p>`
  };
};
ACT['prov-estado'] = el => { const p = byId('proveedores', el.dataset.id); p.estado = el.dataset.v; commit(); };
ACT['prov-contrato'] = el => { const p = byId('proveedores', el.dataset.id); p.contrato = !p.contrato; p.contratoFecha = p.contrato ? p.contratoFecha || today() : ''; commit(); };
CHG.arch = async input => {
  const file = input.files[0], p = byId('proveedores', input.dataset.id);
  input.value = '';
  if (!file || !p) return;
  if (file.size > 15 * 1024 * 1024) return toast('El archivo supera los 15 MB');
  try {
    const id = await putFile(file, file.name);
    p.archivos.push({ id, nombre: file.name });
    commit('Archivo guardado');
  } catch { toast('No se ha podido guardar el archivo'); }
};
ACT['arch-abrir'] = async el => {
  const p = byId('proveedores', el.dataset.id), a = p && p.archivos.find(x => x.id === el.dataset.v);
  if (!a) return;
  const f = await DB.get('files', a.id);
  if (!f) return toast('El archivo ya no está disponible');
  deliverFile(a.nombre, new Blob([f.buf], { type: f.type }), 'Archivo adjunto de ' + p.nombre);
};
ACT['arch-borrar'] = async el => {
  const p = byId('proveedores', el.dataset.id);
  if (!await ask({ title: 'Quitar archivo', text: 'El archivo se borrará de ElisaPlanet.', ok: 'Quitar', danger: true })) return;
  p.archivos = p.archivos.filter(x => x.id !== el.dataset.v);
  await delFile(el.dataset.v);
  commit('Archivo quitado');
};
ACT['prov-borrar'] = async el => {
  const p = byId('proveedores', el.dataset.id);
  if (!p || !await ask({ title: 'Eliminar proveedor', text: `Se borrarán ${p.nombre}, sus pagos y sus archivos.`, ok: 'Eliminar', danger: true })) return;
  for (const a of p.archivos) await delFile(a.id);
  S.pagos = S.pagos.filter(x => x.ref !== p.id);
  remove('proveedores', p.id);
  save(); toast('Proveedor eliminado'); go('proveedores');
};
