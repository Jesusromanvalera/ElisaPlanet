'use strict';
/* Invitados y plano de mesas */
const ESTADOS_INV = [['pendiente', 'Pendiente'], ['confirmado', 'Confirmado'], ['rechazado', 'No asiste']];
const LADOS = [['novia', 'Novia'], ['novio', 'Novio'], ['ambos', 'Ambos']];
const pillInv = e => `<span class="pill ${e === 'confirmado' ? 'ok' : e === 'rechazado' ? 'bad' : 'warn'}">${(ESTADOS_INV.find(x => x[0] === e) || ESTADOS_INV[0])[1]}</span>`;
const iniciales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const nombreMesa = id => (byId('mesas', id) || {}).nombre || '';
const tieneAlergia = p => !!(p.alergias || p.intol);

const mensajeConfirmar = nombre => {
  const c = S.config;
  return `¡Hola, ${String(nombre).split(' ')[0]}! Te escribo por la boda de ${c.novia} y ${c.novio}, el ${fmtLong(c.fecha)}${c.lugar ? ' en ' + c.lugar : ''}. ¿Nos confirmas si asistirás, cuántos vendréis y si hay alguna alergia o intolerancia? ¡Gracias!`;
};

/* ---------- Formulario de invitado con acompañantes ---------- */
function bloqueAcomp(a = {}) {
  return `<div class="sub" data-acomp="${esc(a.id || '')}"><label class="field"><span>Nombre del acompañante</span><input data-k="nombre" value="${esc(a.nombre || '')}" placeholder="Si no lo sabes, déjalo vacío" autocomplete="off"></label>
    <label class="field"><span>Alergias</span><input data-k="alergias" value="${esc(a.alergias || '')}" autocomplete="off"></label>
    <label class="field"><span>Intolerancias</span><input data-k="intol" value="${esc(a.intol || '')}" autocomplete="off"></label>
    <label class="check"><input type="checkbox" data-k="nino" ${a.nino ? 'checked' : ''}><span>Es un niño o niña</span></label>
    <button type="button" class="link red" data-quitar>Quitar acompañante</button></div>`;
}
function formInvitado(p) {
  const acomp = p ? acompanantes(p.id) : [];
  const mesas = [['', 'Sin mesa'], ...S.mesas.map(m => [m.id, m.nombre])];
  openForm({
    title: p ? 'Editar invitado' : 'Añadir invitado',
    intro: p && waNumber(p.tel) ? `<div class="btns" style="margin:0 0 14px"><a class="btn soft" href="${esc(waHref(p.tel, mensajeConfirmar(p.nombre)))}" target="_blank" rel="noopener">${ico('chat', 'sm')}Pedir confirmación</a><a class="btn soft" href="${esc(telHref(p.tel))}">${ico('phone', 'sm')}Llamar</a></div>` : '',
    values: p || { lado: 'novia', estado: 'pendiente' },
    fields: [
      { k: 'nombre', label: 'Nombre y apellidos', required: true },
      { k: 'tel', label: 'Teléfono', type: 'tel' },
      { k: 'lado', label: 'Parte de', type: 'chips', options: LADOS },
      { k: 'estado', label: 'Confirmación', type: 'chips', options: ESTADOS_INV },
      { k: 'alergias', label: 'Alergias' },
      { k: 'intol', label: 'Intolerancias' },
      { k: 'nino', label: 'Es un niño o niña', type: 'check' },
      { type: 'html', html: `<div class="field"><span>Acompañantes</span><div id="acomps">${acomp.map(bloqueAcomp).join('')}</div><button type="button" class="btn line block" data-mas>${ico('plus', 'sm')}Añadir acompañante</button></div>` },
      ...(S.mesas.length ? [{ k: 'mesa', label: 'Mesa', type: 'select', options: mesas }] : []),
      { k: 'notas', label: 'Notas', type: 'textarea' }
    ],
    mount(body) {
      body.addEventListener('click', e => {
        if (e.target.closest('[data-mas]')) { $('#acomps', body).insertAdjacentHTML('beforeend', bloqueAcomp()); $('#acomps', body).lastElementChild.querySelector('input').focus(); }
        const q = e.target.closest('[data-quitar]');
        if (q) q.closest('[data-acomp]').remove();
      });
    },
    async onSave(v, form) {
      if (!p && S.personas.some(x => fold(x.nombre) === fold(v.nombre)) && !await ask({ title: 'Nombre repetido', text: `Ya hay alguien llamado «${v.nombre}». ¿Añadirlo igualmente?`, ok: 'Añadir' })) return false;
      const mesaAntes = p ? p.mesa : '';
      const mesa = v.estado === 'rechazado' ? '' : (v.mesa !== undefined ? v.mesa : mesaAntes);
      const main = upsert('personas', { id: p && p.id, de: '', ...v, mesa });
      const quedan = new Set();
      $$('[data-acomp]', form).forEach((b, i) => {
        const val = k => { const el = $(`[data-k=${k}]`, b); return el.type === 'checkbox' ? el.checked : el.value.trim(); };
        const old = byId('personas', b.dataset.acomp);
        // Los acompañantes siguen a la mesa del titular salvo que ya estuvieran en otra
        const suya = v.estado === 'rechazado' ? '' : !old || !old.mesa || old.mesa === mesaAntes ? mesa : old.mesa;
        const a = upsert('personas', { id: old ? old.id : '', de: main.id, nombre: val('nombre') || `Acompañante ${i + 1} de ${v.nombre}`, alergias: val('alergias'), intol: val('intol'), nino: val('nino'), estado: v.estado, lado: v.lado, tel: '', notas: old ? old.notas : '', mesa: suya });
        quedan.add(a.id);
      });
      S.personas = S.personas.filter(x => x.de !== main.id || quedan.has(x.id));
      commit('Invitado guardado');
    },
    onDelete: p ? () => { S.personas = S.personas.filter(x => x.id !== p.id && x.de !== p.id); commit('Invitado eliminado'); } : null,
    deleteText: acomp.length ? 'Se borrará también a sus acompañantes.' : undefined
  });
}
ACT['inv-nuevo'] = () => formInvitado();
ACT['inv-ver'] = el => { const p = byId('personas', el.dataset.id); if (p) formInvitado(p); };
ACT['inv-varios'] = () => openForm({
  title: 'Añadir varios',
  fields: [
    { k: 'nombres', label: 'Un nombre en cada línea', type: 'textarea', required: true, ph: 'Nombre Apellido' },
    { k: 'lado', label: 'Parte de', type: 'chips', options: LADOS }
  ],
  values: { lado: 'novia' },
  submit: 'Añadir a la lista',
  onSave(v) {
    const ya = new Set(S.personas.map(x => fold(x.nombre)));
    let n = 0, rep = 0;
    for (const linea of v.nombres.split(/\n/).map(s => s.trim()).filter(Boolean)) {
      if (ya.has(fold(linea))) { rep++; continue; }
      ya.add(fold(linea));
      upsert('personas', { de: '', nombre: linea.slice(0, 120), tel: '', lado: v.lado, estado: 'pendiente', nino: false, alergias: '', intol: '', notas: '', mesa: '' });
      n++;
    }
    commit(plural(n, 'invitado añadido', 'invitados añadidos') + (rep ? `; ${rep} ya estaban` : ''));
  }
});
function cambiarEstado(id, estado) {
  for (const x of S.personas.filter(x => x.id === id || x.de === id)) { x.estado = estado; if (estado === 'rechazado') x.mesa = ''; }
  commit(estado === 'confirmado' ? 'Confirmado' : 'Anotado: no asiste');
}
ACT['inv-si'] = el => cambiarEstado(el.dataset.id, 'confirmado');
ACT['inv-no'] = el => cambiarEstado(el.dataset.id, 'rechazado');

function listaInvitados() {
  const q = fold(UI.invQ), qn = q.replace(/\s/g, '');
  const pasa = p => ({
    todos: true, confirmados: p.estado === 'confirmado', pendientes: p.estado === 'pendiente', noasisten: p.estado === 'rechazado',
    ninos: p.nino, alergias: tieneAlergia(p), sinmesa: p.estado === 'confirmado' && !byId('mesas', p.mesa)
  }[UI.invFiltro]);
  const list = invitaciones().map(m => ({ m, todos: [m, ...acompanantes(m.id)] })).filter(g =>
    g.todos.some(pasa) && (!q || g.todos.some(p => fold(p.nombre).includes(q) || (p.tel && p.tel.replace(/\s/g, '').includes(qn))))
  ).sort((a, b) => a.m.nombre.localeCompare(b.m.nombre, 'es'));
  if (!list.length) return '<div class="card" style="margin-top:12px"><p class="note">Ningún invitado coincide con la búsqueda.</p></div>';
  return `<div class="list" style="margin-top:12px">${list.map(({ m, todos }) => {
    const n = todos.length - 1;
    const det = [n ? plural(n, 'acompañante', 'acompañantes') : '', nombreMesa(m.mesa), todos.some(x => x.nino) ? 'con niños' : ''].filter(Boolean).join(', ');
    const al = todos.filter(tieneAlergia).map(x => [x.alergias, x.intol].filter(Boolean).join(', ')).join('; ');
    return `<div class="row" role="button" tabindex="0" data-act="inv-ver" data-id="${m.id}" style="flex-wrap:wrap"><span class="round">${esc(iniciales(m.nombre))}</span><span class="grow"><b>${esc(m.nombre)}</b>${det ? `<small>${esc(det)}</small>` : ''}${al ? `<small class="red">${esc(al)}</small>` : ''}</span>${pillInv(m.estado)}
      ${m.estado === 'pendiente' ? `<span style="display:flex;gap:8px;width:100%;padding-left:54px"><button class="btn sm" data-act="inv-si" data-id="${m.id}">Confirma</button><button class="btn line sm" data-act="inv-no" data-id="${m.id}">No asiste</button></span>` : ''}</div>`;
  }).join('')}</div>`;
}
V.invitados = () => {
  if (!S.personas.length) return { html: head('Invitados', 'Confirmaciones, alergias y mesas') + empty('users', 'La lista empieza aquí', 'Añade a cada invitado con sus acompañantes, alergias y teléfono. También puedes pegar muchos nombres de golpe.', 'inv-nuevo', 'Añadir invitado') + '<p class="center" style="margin-top:12px"><button class="btn soft" data-act="inv-varios">Añadir varios a la vez</button></p>' };
  const n = f => S.personas.filter(f).length;
  return {
    html: `${head('Invitados', plural(S.personas.length, 'persona en la lista', 'personas en la lista'))}
    <div class="figs three"><div><span>Confirmados</span><b>${n(p => p.estado === 'confirmado')}</b></div><div><span>Pendientes</span><b>${n(p => p.estado === 'pendiente')}</b></div><div><span>No asisten</span><b>${n(p => p.estado === 'rechazado')}</b></div><div><span>Niños</span><b>${n(p => p.nino && p.estado !== 'rechazado')}</b></div><div><span>Con alergias</span><b>${n(p => tieneAlergia(p) && p.estado !== 'rechazado')}</b></div><div><span>Sin mesa</span><b>${n(p => p.estado === 'confirmado' && !byId('mesas', p.mesa))}</b></div></div>
    <div class="btns" style="margin-bottom:12px"><button class="btn soft sm" data-act="inv-varios">Añadir varios</button><button class="btn soft sm" data-act="inv-resumen">Resumen para el restaurante</button></div>
    ${searchBox('inv', 'Buscar por nombre o teléfono', UI.invQ)}
    ${chips('inv-filtro', [['todos', 'Todos'], ['confirmados', 'Confirmados'], ['pendientes', 'Pendientes'], ['noasisten', 'No asisten'], ['ninos', 'Niños'], ['alergias', 'Alergias'], ['sinmesa', 'Sin mesa']], UI.invFiltro)}
    <div id="lista">${listaInvitados()}</div>${fab('inv-nuevo', 'Añadir invitado')}`
  };
};
INP.inv = v => { UI.invQ = v; $('#lista').innerHTML = listaInvitados(); };
ACT['inv-filtro'] = el => { UI.invFiltro = el.dataset.v; render(); };
ACT['inv-resumen'] = () => {
  const c = S.config, conf = confirmados(), pend = S.personas.filter(p => p.estado === 'pendiente');
  const al = conf.filter(tieneAlergia).map(p => `- ${p.nombre}${nombreMesa(p.mesa) ? ' (' + nombreMesa(p.mesa) + ')' : ''}: ${[p.alergias && 'alergia: ' + p.alergias, p.intol && 'intolerancia: ' + p.intol].filter(Boolean).join('; ')}`);
  const txt = [`Boda de ${c.novia} y ${c.novio}, ${fmtLong(c.fecha)}`, '', `Confirmados: ${conf.length} (${conf.filter(p => !p.nino).length} adultos y ${conf.filter(p => p.nino).length} niños)`, `Pendientes de confirmar: ${pend.length}`, '', al.length ? 'Alergias e intolerancias:' : 'Sin alergias ni intolerancias anotadas.', ...al].join('\n');
  shareText('Resumen de invitados', txt);
};

/* ---------- Mesas ---------- */
const FORMAS = [['redonda', 'Redonda'], ['rectangular', 'Rectangular'], ['presidencial', 'Presidencial']];
function dibujoMesa(m, n) {
  const cap = Math.max(m.cap || 1, n), over = n > m.cap;
  const rs = cap > 20 ? 3.2 : cap > 14 ? 4.4 : 6;
  let asientos = '';
  const rect = m.forma !== 'redonda';
  for (let i = 0; i < cap; i++) {
    const a = -Math.PI / 2 + i * 2 * Math.PI / cap;
    const x = 60 + Math.cos(a) * 46, y = 60 + Math.sin(a) * (rect ? 36 : 46);
    asientos += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rs}" fill="${i < n ? (i >= m.cap ? '#A8294A' : '#C75D83') : '#fff'}" stroke="#D77C9B"/>`;
  }
  const centro = rect ? `<rect x="28" y="40" width="64" height="40" rx="${m.forma === 'presidencial' ? 6 : 10}" fill="#FCE8EF" stroke="#D77C9B"/>` : '<circle cx="60" cy="60" r="30" fill="#FCE8EF" stroke="#D77C9B"/>';
  return `<svg viewBox="0 0 120 120" aria-hidden="true">${centro}${asientos}<text x="60" y="66" text-anchor="middle" font-family="Cardo,serif" font-size="18" fill="${over ? '#A8294A' : '#96385C'}">${n}/${m.cap}</text></svg>`;
}
// Posición en el plano: la guardada o, si no hay, en cuadrícula
function posicion(m, i) {
  if (m.x != null && m.y != null) return [m.x, m.y];
  return [18 + (i % 3) * 32, Math.min(91, 10 + Math.floor(i / 3) * 16)];
}
function formMesa(m) {
  openForm({
    title: m ? 'Editar mesa' : 'Añadir mesas',
    values: m || { nombre: 'Mesa ' + (S.mesas.length + 1), cap: S.config.prefs.porMesa, forma: 'redonda', cuantas: 1 },
    fields: [
      { k: 'nombre', label: 'Nombre', required: true },
      { k: 'cap', label: 'Sillas', type: 'number', required: true },
      { k: 'forma', label: 'Forma', type: 'chips', options: FORMAS },
      ...(m ? [] : [{ k: 'cuantas', label: 'Cuántas mesas iguales crear', type: 'number' }])
    ],
    onSave(v) {
      const cap = Math.min(60, Math.max(1, Math.round(v.cap || 0)));
      if (m) { Object.assign(m, { nombre: v.nombre, cap, forma: v.forma }); return commit('Mesa guardada'); }
      const n = Math.min(40, Math.max(1, Math.round(v.cuantas || 1)));
      const num = /^(.*?)(\d+)$/.exec(v.nombre);
      for (let i = 0; i < n; i++) upsert('mesas', { nombre: n === 1 ? v.nombre : num ? num[1] + (+num[2] + i) : `${v.nombre} ${i + 1}`, cap, forma: v.forma, x: null, y: null });
      commit(n === 1 ? 'Mesa añadida' : `${n} mesas añadidas`);
    }
  });
}
function verMesa(id) {
  const m = byId('mesas', id);
  if (!m) return;
  const ps = enMesa(id);
  const otras = [[id, 'Mover a…'], ...S.mesas.filter(x => x.id !== id).map(x => [x.id, `${x.nombre} (${enMesa(x.id).length}/${x.cap})`]), ['', 'Quitar de la mesa']];
  openSheet(m.nombre, `<p class="${ps.length > m.cap ? 'red' : 'note'}">${ps.length} de ${m.cap} sillas ocupadas</p>
    ${ps.length ? `<div class="list" style="margin-top:10px">${ps.map(p => `<div class="row"><span class="grow"><b>${esc(p.nombre)}</b><small>${esc([p.nino ? 'Niño' : '', p.alergias, p.intol, p.estado === 'pendiente' ? 'sin confirmar' : ''].filter(Boolean).join(', '))}</small></span><span class="field" style="margin:0;width:128px;flex:none"><select data-chg="mover" data-id="${p.id}" data-mesa="${id}" aria-label="Mover a ${esc(p.nombre)}">${otras.map(([v, l]) => `<option value="${v}" ${v === id ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></span></div>`).join('')}</div>` : ''}
    <div class="btns"><button class="btn" data-act="mesa-sentar" data-id="${id}">Sentar invitados</button><button class="btn soft" data-act="mesa-editar" data-id="${id}">Editar mesa</button></div>
    <p class="center" style="margin-top:8px"><button class="link red" data-act="mesa-borrar" data-id="${id}">Eliminar mesa</button></p>`);
}
CHG.mover = sel => {
  const p = byId('personas', sel.dataset.id), de = sel.dataset.mesa;
  if (!p) return;
  p.mesa = sel.value;
  save(); render(); verMesa(de);
  const m = byId('mesas', p.mesa);
  toast(m ? `${p.nombre}, a ${m.nombre}${enMesa(m.id).length > m.cap ? ' (sin sillas libres)' : ''}` : `${p.nombre} queda sin mesa`);
};
ACT['mesa-nueva'] = () => formMesa();
ACT['mesa-ver'] = el => verMesa(el.dataset.id);
ACT['mesa-editar'] = el => formMesa(byId('mesas', el.dataset.id));
ACT['mesa-borrar'] = async el => {
  const id = el.dataset.id;
  if (!await ask({ title: 'Eliminar mesa', text: 'Sus invitados quedarán sin mesa.', ok: 'Eliminar', danger: true })) return;
  S.personas.forEach(p => { if (p.mesa === id) p.mesa = ''; });
  remove('mesas', id); closeSheet(); commit('Mesa eliminada');
};
ACT['mesa-sentar'] = el => {
  const id = el.dataset.id, m = byId('mesas', id);
  const libres = S.personas.filter(p => p.estado !== 'rechazado' && !byId('mesas', p.mesa))
    .sort((a, b) => (byId('personas', a.de) || a).nombre.localeCompare((byId('personas', b.de) || b).nombre, 'es') || (a.de ? 1 : 0) - (b.de ? 1 : 0));
  if (!libres.length) return openSheet('Sentar invitados', `<p>No queda nadie sin mesa.</p><div class="btns"><button class="btn" data-act="mesa-ver" data-id="${id}">Volver a ${esc(m.nombre)}</button></div>`);
  openSheet('Sentar en ' + m.nombre, `<p class="note" id="cuenta"></p>
    <label class="search" style="margin:8px 0">${ico('search', 'sm')}<input type="search" id="buscaLibre" placeholder="Buscar" aria-label="Buscar invitado"></label>
    <form id="sentar">${libres.map(p => `<label class="check" data-n="${esc(fold(p.nombre + ' ' + ((byId('personas', p.de) || {}).nombre || '')))}" style="${p.de ? 'padding-left:26px' : ''}"><input type="checkbox" value="${p.id}" data-de="${p.de}"><span>${esc(p.nombre)}${p.estado === 'pendiente' ? ' <span class="pill warn">Pendiente</span>' : ''}</span></label>`).join('')}
    <div class="btns" style="position:sticky;bottom:-24px;background:var(--paper);padding:8px 0 24px"><button class="btn block" type="submit">Sentar</button></div></form>`, body => {
    const form = $('#sentar', body);
    const cuenta = () => { const n = $$('input:checked', form).length; $('#cuenta', body).textContent = `${enMesa(id).length + n} de ${m.cap} sillas ocupadas`; $('#cuenta', body).className = enMesa(id).length + n > m.cap ? 'red' : 'note'; };
    cuenta();
    form.addEventListener('change', e => {
      const box = e.target;
      // Marcar al titular marca también a sus acompañantes
      if (!box.dataset.de) $$(`input[data-de="${box.value}"]`, form).forEach(x => { x.checked = box.checked; });
      cuenta();
    });
    $('#buscaLibre', body).addEventListener('input', e => { const q = fold(e.target.value); $$('.check', form).forEach(l => { l.hidden = !!q && !l.dataset.n.includes(q); }); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const ids = $$('input:checked', form).map(x => x.value);
      if (!ids.length) return toast('Marca a alguien primero');
      ids.forEach(pid => { byId('personas', pid).mesa = id; });
      save(); render(); verMesa(id);
      toast(plural(ids.length, 'persona sentada', 'personas sentadas'));
    });
  });
};

function montarPlano(main) {
  const floor = $('#floor', main);
  if (!floor) return;
  $$('.t', floor).forEach(el => {
    let start = null, moved = false;
    el.addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; moved = false; try { el.setPointerCapture(e.pointerId); } catch {} });
    el.addEventListener('pointermove', e => {
      if (!start) return;
      if (!moved && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7) return;
      moved = true; el.classList.add('drag');
      const r = floor.getBoundingClientRect();
      el.style.left = Math.min(92, Math.max(8, (e.clientX - r.left) / r.width * 100)) + '%';
      el.style.top = Math.min(95, Math.max(5, (e.clientY - r.top) / r.height * 100)) + '%';
    });
    const end = e => {
      if (!start) return;
      start = null; el.classList.remove('drag');
      if (moved) { const m = byId('mesas', el.dataset.id); m.x = r2(parseFloat(el.style.left)); m.y = r2(parseFloat(el.style.top)); save(); }
      else if (e.type === 'pointerup') setTimeout(() => verMesa(el.dataset.id), 0);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); verMesa(el.dataset.id); } });
  });
}
ACT['plano-orden'] = () => { S.mesas.forEach(m => { m.x = null; m.y = null; }); commit('Mesas ordenadas'); };
ACT['mesa-tab'] = el => { UI.mesaTab = el.dataset.v; render(); };
ACT['mesas-texto'] = () => {
  const txt = S.mesas.map(m => `${m.nombre} (${enMesa(m.id).length}/${m.cap})\n${enMesa(m.id).map(p => '- ' + p.nombre).join('\n') || '- Vacía'}`).join('\n\n');
  shareText('Distribución de mesas', txt);
};
V.mesas = () => {
  if (!S.mesas.length) return { html: head('Plano de mesas', 'Quién se sienta dónde') + empty('table', 'Vuestro salón', 'Crea las mesas, sienta a los invitados y arrástralas para dibujar la distribución.', 'mesa-nueva', 'Añadir mesas') };
  const conf = confirmados(), sent = conf.filter(p => byId('mesas', p.mesa)).length;
  const libres = S.personas.filter(p => p.estado === 'confirmado' && !byId('mesas', p.mesa));
  const cuerpo = UI.mesaTab === 'plano'
    ? `<p class="note" style="margin-bottom:8px">Arrastra las mesas para colocarlas como en el salón. Toca una para ver quién la ocupa.</p>
       <div class="floor" id="floor">${S.mesas.map((m, i) => { const [x, y] = posicion(m, i), n = enMesa(m.id).length; return `<div class="t ${m.forma === 'rectangular' ? 'rect' : m.forma === 'presidencial' ? 'pres' : ''} ${n > m.cap ? 'over' : n === m.cap ? 'full' : ''}" data-id="${m.id}" role="button" tabindex="0" style="left:${x}%;top:${y}%"><b>${esc(m.nombre)}</b><span>${n}/${m.cap}</span></div>`; }).join('')}</div>
       <div class="btns"><button class="btn line sm" data-act="plano-orden">Ordenar en filas</button></div>`
    : `${libres.length ? `<div class="card blush" style="margin-bottom:10px"><b>${plural(libres.length, 'confirmado sin mesa', 'confirmados sin mesa')}</b><p class="note">${esc(libres.slice(0, 6).map(p => p.nombre).join(', '))}${libres.length > 6 ? '…' : ''}</p></div>` : ''}
       <div class="tables">${S.mesas.map(m => `<button class="card" data-act="mesa-ver" data-id="${m.id}">${dibujoMesa(m, enMesa(m.id).length)}<b>${esc(m.nombre)}</b></button>`).join('')}</div>`;
  return {
    html: `${head('Plano de mesas', `${sent} de ${conf.length} confirmados sentados`)}${tabs('mesa-tab', [['mesas', 'Mesas'], ['plano', 'Plano del salón']], UI.mesaTab)}${cuerpo}
    <p class="center"><button class="link" data-act="mesas-texto">Compartir la distribución</button></p>${fab('mesa-nueva', 'Añadir mesa')}`,
    mount: montarPlano
  };
};
