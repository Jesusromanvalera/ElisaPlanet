'use strict';
/* Tareas, calendario, día de la boda, inspiración y configuración */
const PRIOS = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
const PESO = { alta: 0, media: 1, baja: 2 };
const responsables = () => [...new Set([S.config.novia, S.config.novio, ...S.tareas.map(t => t.resp), ...S.crono.map(t => t.resp)].filter(Boolean))];

/* ---------- Tareas ---------- */
function formTarea(t) {
  openForm({
    title: t ? 'Editar tarea' : 'Añadir tarea',
    values: t || { prioridad: 'media' },
    fields: [
      { k: 'titulo', label: 'Tarea', required: true },
      { k: 'fecha', label: 'Fecha límite', type: 'date' },
      { k: 'prioridad', label: 'Prioridad', type: 'chips', options: PRIOS },
      { k: 'resp', label: 'Responsable', list: responsables(), ph: 'Quién se encarga' },
      { k: 'notas', label: 'Notas', type: 'textarea' },
      { k: 'hecha', label: 'Completada', type: 'check' }
    ],
    onSave(v) { upsert('tareas', { id: t && t.id, sug: t ? t.sug : '', ...v }); commit('Tarea guardada'); },
    onDelete: t ? () => { remove('tareas', t.id); commit('Tarea eliminada'); } : null
  });
}
ACT['tarea-nueva'] = () => formTarea();
ACT['abrir-tarea'] = el => { const t = byId('tareas', el.dataset.id); if (t) formTarea(t); };
ACT['tarea-tick'] = el => { const t = byId('tareas', el.dataset.id); t.hecha = !t.hecha; commit(t.hecha ? 'Tarea completada' : 'Tarea pendiente otra vez'); };
function listaTareas() {
  const q = fold(UI.tareaQ), hoy = today();
  const list = S.tareas.filter(t => {
    if (UI.tareaFiltro === 'pendientes' && t.hecha) return false;
    if (UI.tareaFiltro === 'completadas' && !t.hecha) return false;
    if (UI.tareaFiltro === 'vencidas' && !(!t.hecha && t.fecha && t.fecha < hoy)) return false;
    if (UI.tareaResp === '__nadie' ? t.resp : UI.tareaResp && t.resp !== UI.tareaResp) return false;
    if (UI.tareaPrio && t.prioridad !== UI.tareaPrio) return false;
    return !q || fold(t.titulo + ' ' + t.resp + ' ' + t.notas).includes(q);
  }).sort((a, b) => (a.hecha - b.hecha) || (a.fecha || '9999').localeCompare(b.fecha || '9999') || PESO[a.prioridad] - PESO[b.prioridad]);
  if (!list.length) return '<div class="card" style="margin-top:12px"><p class="note">No hay tareas con estos filtros.</p></div>';
  return `<div class="list" style="margin-top:12px">${list.map(t => {
    const tarde = !t.hecha && t.fecha && t.fecha < hoy;
    return `<div class="row ${t.hecha ? 'done' : ''}" role="button" tabindex="0" data-act="abrir-tarea" data-id="${t.id}"><button class="tick ${t.hecha ? 'on' : ''}" data-act="tarea-tick" data-id="${t.id}" aria-label="${t.hecha ? 'Marcar pendiente' : 'Marcar completada'}">${ico('tick', 'sm')}</button><span class="grow"><b>${esc(t.titulo)}</b><small><span class="${tarde ? 'red' : ''}">${esc(when(t.fecha))}</span>, ${esc(t.resp || 'sin responsable')}</small></span>${t.prioridad === 'alta' && !t.hecha ? '<span class="pill bad">Alta</span>' : ''}</div>`;
  }).join('')}</div>`;
}
function panelAsistente() {
  const a = asistente(), c = S.config;
  const grupo = (titulo, items) => items.length ? `<section class="sec"><header><h2>${titulo}</h2></header><div class="list">${items.map(s => `<div class="row" style="flex-wrap:wrap"><span class="grow" style="flex-basis:100%"><b>${esc(s.t)}</b><small>${esc(plazoSug(s))}</small></span><button class="btn soft sm" data-act="sug-add" data-v="${s.k}">Añadir</button><button class="link" data-act="sug-no" data-v="${s.k}">No aplica</button></div>`).join('')}</div></section>` : '';
  const falta = daysBetween(today(), c.fecha);
  const urgentes = a.atrasadas.length + a.ahora.length;
  return `<div class="card blush"><p>${falta >= 0 ? `Quedan ${plural(falta, 'día', 'días')}. Esto es lo que recomiendo según el tiempo que falta.` : 'Ya estáis casados. Quedan estos remates.'}</p>
    <label class="field" style="margin:10px 0 0"><span>Tipo de ceremonia</span><select data-chg="ceremonia"><option value="">Sin decidir</option><option value="civil" ${c.ceremonia === 'civil' ? 'selected' : ''}>Civil</option><option value="religiosa" ${c.ceremonia === 'religiosa' ? 'selected' : ''}>Religiosa</option></select></label>
    ${urgentes > 1 ? `<div class="btns"><button class="btn" data-act="sug-todas">Añadir las ${urgentes} urgentes</button></div>` : ''}</div>
    ${grupo('Conviene hacerlas ya', a.atrasadas)}${grupo('En los próximos dos meses', a.ahora)}
    ${a.luego.length ? `<p class="center"><button class="link" data-act="ver-luego">${UI.verLuego ? 'Ocultar las de más adelante' : `Ver las de más adelante (${a.luego.length})`}</button></p>${UI.verLuego ? grupo('Más adelante', a.luego) : ''}` : ''}
    ${!urgentes && !a.luego.length ? '<div class="card"><p class="note">No quedan sugerencias.</p></div>' : ''}
    ${S.descartadas.length ? `<p class="center"><button class="link" data-act="sug-recuperar">Recuperar ${plural(S.descartadas.length, 'sugerencia descartada', 'sugerencias descartadas')}</button></p>` : ''}`;
}
V.tareas = () => {
  const pend = S.tareas.filter(t => !t.hecha).length;
  let cuerpo;
  if (UI.tareaTab === 'asis') cuerpo = panelAsistente();
  else if (!S.tareas.length) cuerpo = empty('check', 'Paso a paso', 'Crea tus tareas o deja que el asistente proponga las que tocan según la fecha.', 'tarea-nueva', 'Añadir tarea') + '<p class="center" style="margin-top:12px"><button class="btn soft" data-act="tarea-tab" data-v="asis">Ver sugerencias</button></p>';
  else {
    const resp = [...new Set(S.tareas.map(t => t.resp).filter(Boolean))];
    if (UI.tareaResp && UI.tareaResp !== '__nadie' && !resp.includes(UI.tareaResp)) UI.tareaResp = '';
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
    cuerpo = `${searchBox('tarea', 'Buscar tarea', UI.tareaQ)}
      ${chips('tarea-filtro', [['pendientes', 'Pendientes'], ['vencidas', 'Vencidas'], ['completadas', 'Completadas'], ['todas', 'Todas']], UI.tareaFiltro)}
      <div class="two" style="margin-top:8px"><span class="field" style="margin:0"><select data-chg="tarea-resp" aria-label="Responsable">${opt('', 'Todos los responsables', UI.tareaResp)}${opt('__nadie', 'Sin responsable', UI.tareaResp)}${resp.map(r => opt(r, r, UI.tareaResp)).join('')}</select></span><span class="field" style="margin:0"><select data-chg="tarea-prio" aria-label="Prioridad">${opt('', 'Cualquier prioridad', UI.tareaPrio)}${PRIOS.map(([v, l]) => opt(v, 'Prioridad ' + l.toLowerCase(), UI.tareaPrio)).join('')}</select></span></div>
      <div id="lista">${listaTareas()}</div>`;
  }
  return { html: `${head('Tareas', S.tareas.length ? `${plural(pend, 'pendiente', 'pendientes')}, ${plural(S.tareas.length - pend, 'completada', 'completadas')}` : 'Fechas límite, prioridades y responsables')}${tabs('tarea-tab', [['mias', 'Mis tareas'], ['asis', 'Asistente']], UI.tareaTab)}${cuerpo}${fab('tarea-nueva', 'Añadir tarea')}` };
};
INP.tarea = v => { UI.tareaQ = v; $('#lista').innerHTML = listaTareas(); };
CHG['tarea-resp'] = el => { UI.tareaResp = el.value; render(); };
CHG['tarea-prio'] = el => { UI.tareaPrio = el.value; render(); };
CHG.ceremonia = el => { S.config.ceremonia = el.value; commit(); };
ACT['tarea-tab'] = el => { UI.tareaTab = el.dataset.v; render(); };
ACT['tarea-filtro'] = el => { UI.tareaFiltro = el.dataset.v; render(); };
ACT['ver-luego'] = () => { UI.verLuego = !UI.verLuego; render(); };
const buscarSug = k => { const a = asistente(); return [...a.atrasadas, ...a.ahora, ...a.luego].find(s => s.k === k); };
ACT['sug-add'] = el => { const s = buscarSug(el.dataset.v); if (!s) return; tareaDeSugerencia(s); commit('Añadida a tus tareas'); };
ACT['sug-no'] = el => { S.descartadas.push(el.dataset.v); commit('Sugerencia descartada'); };
ACT['sug-todas'] = () => { const a = asistente(), l = [...a.atrasadas, ...a.ahora]; l.forEach(tareaDeSugerencia); commit(plural(l.length, 'tarea añadida', 'tareas añadidas')); };
ACT['sug-recuperar'] = () => { S.descartadas = []; commit('Sugerencias recuperadas'); };

/* ---------- Calendario ---------- */
function ics(items) {
  const t = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
  const sello = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ElisaPlanet//ES', 'CALSCALE:GREGORIAN'];
  for (const x of items) {
    const dia = x.fecha.replace(/-/g, '');
    out.push('BEGIN:VEVENT', `UID:${x.id}@elisaplanet`, 'DTSTAMP:' + sello);
    if (x.hora) out.push(`DTSTART:${dia}T${x.hora.replace(':', '')}00`, 'DURATION:PT1H');
    else out.push('DTSTART;VALUE=DATE:' + dia, 'DTEND;VALUE=DATE:' + addDays(x.fecha, 1).replace(/-/g, ''));
    out.push('SUMMARY:' + t(x.titulo));
    if (x.lugar) out.push('LOCATION:' + t(x.lugar));
    if (x.sub) out.push('DESCRIPTION:' + t(x.sub));
    out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t(x.titulo), x.hora ? 'TRIGGER:-P1D' : 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT');
  }
  out.push('END:VCALENDAR');
  return new Blob([out.join('\r\n') + '\r\n'], { type: 'text/calendar' });
}
const itemBoda = () => ({ tipo: 'boda', id: 'boda', fecha: S.config.fecha, hora: S.config.hora, titulo: `Boda de ${S.config.novia} y ${S.config.novio}`, sub: 'El gran día', lugar: S.config.lugar });
ACT['ics-todo'] = () => {
  const l = [itemBoda(), ...agenda()].filter(x => x.fecha >= today());
  if (!l.length) return toast('No hay fechas futuras que exportar');
  deliverFile('ElisaPlanet.ics', ics(l), `${plural(l.length, 'fecha', 'fechas')} para tu calendario, con aviso el día antes. Ábrelo con la app Calendario.`);
};
function formEvento(e, fecha) {
  openForm({
    title: e ? 'Editar cita' : 'Añadir cita o fecha',
    values: e || { tipo: 'cita', fecha: fecha || '' },
    fields: [
      { k: 'titulo', label: 'Título', required: true },
      { k: 'tipo', label: 'Tipo', type: 'select', options: Object.entries(TIPOS_CITA) },
      { k: 'fecha', label: 'Fecha', type: 'date', required: true },
      { k: 'hora', label: 'Hora', type: 'time' },
      { k: 'lugar', label: 'Lugar' },
      { k: 'notas', label: 'Notas', type: 'textarea' },
      ...(e ? [{ type: 'html', html: `<button type="button" class="btn soft block" data-act="ics-uno" data-id="${e.id}">Pasar al calendario del móvil</button>` }] : [])
    ],
    onSave(v) {
      upsert('eventos', { id: e && e.id, ...v });
      UI.calDia = v.fecha; UI.calMes = v.fecha.slice(0, 7);
      commit('Guardado en el calendario');
    },
    onDelete: e ? () => { remove('eventos', e.id); commit('Cita eliminada'); } : null
  });
}
ACT['ics-uno'] = el => { const x = agenda().find(a => a.tipo === 'evento' && a.id === el.dataset.id); if (x) deliverFile('cita-elisaplanet.ics', ics([x]), x.titulo); };
ACT['evento-nuevo'] = () => formEvento(null, UI.calDia);
ACT['abrir-evento'] = el => { const e = byId('eventos', el.dataset.id); if (e) formEvento(e); };
ACT['abrir-boda'] = () => go('dia');
V.calendario = () => {
  const mes = UI.calMes || today().slice(0, 7);
  const [y, m] = mes.split('-').map(Number);
  const primero = new Date(y, m - 1, 1, 12), huecos = (primero.getDay() + 6) % 7, dias = new Date(y, m, 0).getDate();
  const todo = [itemBoda(), ...agenda()];
  let celdas = 'LMXJVSD'.split('').map(d => `<span class="dow">${d}</span>`).join('') + '<span></span>'.repeat(huecos);
  for (let d = 1; d <= dias; d++) {
    const f = `${mes}-${pad(d)}`, n = todo.filter(x => x.fecha === f);
    celdas += `<button data-act="cal-dia" data-v="${f}" class="${f === today() ? 'today ' : ''}${f === S.config.fecha ? 'wed ' : ''}${f === UI.calDia ? 'sel' : ''}" aria-label="${esc(fmtLong(f))}${n.length ? ', ' + plural(n.length, 'anotación', 'anotaciones') : ''}">${d}<i>${'<b></b>'.repeat(Math.min(3, n.length))}</i></button>`;
  }
  const lista = UI.calDia ? todo.filter(x => x.fecha === UI.calDia) : todo.filter(x => x.fecha >= today()).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 15);
  const titulo = UI.calDia ? fmt(UI.calDia, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Próximas fechas';
  return {
    html: `${head('Calendario', 'Pruebas, reuniones, pagos y entregas')}
    <div class="card"><div class="monthbar"><button class="round sm" data-act="cal-mes" data-v="-1" aria-label="Mes anterior">${ico('left', 'sm')}</button><h2>${esc(mayus(fmt(mes + '-01', { month: 'long', year: 'numeric' })))}</h2><button class="round sm" data-act="cal-mes" data-v="1" aria-label="Mes siguiente">${ico('chevron', 'sm')}</button></div><div class="month">${celdas}</div></div>
    <section class="sec"><header><h2>${esc(mayus(titulo))}</h2>${UI.calDia ? '<button class="link" data-act="cal-dia" data-v="">Ver próximas</button>' : ''}</header>
      ${lista.length ? `<div class="list">${lista.map(x => x.tipo === 'boda' ? `<button class="row" data-act="abrir-boda"><span class="round">${ico('heart', 'sm')}</span><span class="grow"><b>${esc(x.titulo)}</b><small>${esc(x.lugar || 'El gran día')}</small></span><small>${esc(when(x.fecha))}</small></button>` : filaAgenda(x)).join('')}</div>` : '<div class="card"><p class="note">Nada anotado.</p></div>'}
      <div class="btns"><button class="btn line" data-act="ics-todo">Pasar fechas al calendario del móvil</button></div>
    </section>${fab('evento-nuevo', 'Añadir cita')}`
  };
};
ACT['cal-mes'] = el => {
  const mes = UI.calMes || today().slice(0, 7);
  UI.calMes = addMonths(mes + '-01', +el.dataset.v).slice(0, 7); UI.calDia = ''; render();
};
ACT['cal-dia'] = el => { UI.calDia = el.dataset.v === UI.calDia ? '' : el.dataset.v; render(); };

/* ---------- Día de la boda ---------- */
const orden = h => (h && h < '05:00' ? '1' : '0') + (h || '99:99');
const PLANTILLA = [[-300, 'Desayuno tranquilo y preparativos'], [-270, 'Peluquería y maquillaje'], [-150, 'Llega el fotógrafo'], [-120, 'Vestirse'], [-60, 'Entrega del ramo y las flores'], [-40, 'Salida del transporte'], [-30, 'Llegada del novio y los invitados'], [0, 'Ceremonia'], [60, 'Salida y fotos de familia'], [90, 'Cóctel'], [180, 'Banquete'], [300, 'Tarta y brindis'], [330, 'Primer baile y fiesta'], [480, 'Recena'], [600, 'Fin de fiesta y vuelta']];
const PLANB = [['Lluvia en la ceremonia o el cóctel', 'Confirmar con el lugar un espacio cubierto y tener paraguas preparados'], ['Un proveedor no llega', 'Llamar a su teléfono directo y tener un contacto de sustitución'], ['El transporte se retrasa', 'Avisar en la ceremonia y tener un coche de reserva'], ['Descosido o mancha en el vestido o el traje', 'Kit con aguja, hilo, imperdibles y toallitas'], ['Alguien se indispone', 'Agua, sombra y, si hace falta, llamar al 112'], ['Se olvidan las alianzas', 'Las lleva una persona responsable y se comprueba antes de salir'], ['Falla la música o el sonido', 'Lista de canciones en un móvil y un altavoz de reserva']];
function formMomento(x) {
  openForm({
    title: x ? 'Editar momento' : 'Añadir momento',
    values: x || {},
    fields: [
      { k: 'hora', label: 'Hora', type: 'time', required: true },
      { k: 'titulo', label: 'Qué ocurre', required: true },
      { k: 'resp', label: 'Responsable', list: responsables() },
      { k: 'lugar', label: 'Lugar' },
      { k: 'notas', label: 'Notas', type: 'textarea' }
    ],
    onSave(v) { upsert('crono', { id: x && x.id, hecho: x ? x.hecho : false, ...v, sug: false }); commit('Cronograma actualizado'); },
    onDelete: x ? () => { remove('crono', x.id); commit('Momento eliminado'); } : null
  });
}
function formContacto(x) {
  openForm({
    title: x ? 'Editar contacto' : 'Añadir contacto',
    values: x || {},
    fields: [{ k: 'nombre', label: 'Nombre', required: true }, { k: 'rol', label: 'Papel ese día', ph: 'Madrina, coordinadora, chófer…' }, { k: 'tel', label: 'Teléfono', type: 'tel', required: true }],
    onSave(v) { upsert('contactos', { id: x && x.id, ...v }); commit('Contacto guardado'); },
    onDelete: x ? () => { remove('contactos', x.id); commit('Contacto eliminado'); } : null
  });
}
function formPlanB(x) {
  openForm({
    title: x ? 'Editar plan' : 'Añadir imprevisto',
    values: x || {},
    fields: [{ k: 'imprevisto', label: 'Si ocurre esto…', required: true }, { k: 'solucion', label: 'Hacemos esto', type: 'textarea', required: true }, { k: 'resp', label: 'Responsable', list: responsables() }],
    onSave(v) { upsert('planb', { id: x && x.id, ...v, sug: false }); commit('Plan guardado'); },
    onDelete: x ? () => { remove('planb', x.id); commit('Plan eliminado'); } : null
  });
}
ACT['momento-nuevo'] = () => formMomento();
ACT['momento-ver'] = el => formMomento(byId('crono', el.dataset.id));
ACT['momento-tick'] = el => { const x = byId('crono', el.dataset.id); x.hecho = !x.hecho; commit(); };
ACT['contacto-nuevo'] = () => formContacto();
ACT['contacto-ver'] = el => formContacto(byId('contactos', el.dataset.id));
ACT['planb-nuevo'] = () => formPlanB();
ACT['planb-ver'] = el => formPlanB(byId('planb', el.dataset.id));
ACT['crono-plantilla'] = () => openForm({
  title: 'Cronograma sugerido',
  intro: '<p style="margin-bottom:12px">Creo una propuesta alrededor de la hora de la ceremonia. Queda marcada como «Sugerido» hasta que la revises.</p>',
  values: { hora: S.config.hora || '12:00' },
  fields: [{ k: 'hora', label: 'Hora de la ceremonia', type: 'time', required: true }],
  submit: 'Crear cronograma',
  onSave(v) {
    const [h, m] = v.hora.split(':').map(Number);
    S.config.hora = v.hora;
    for (const [min, titulo] of PLANTILLA) {
      if (S.crono.some(x => fold(x.titulo) === fold(titulo))) continue;
      const t = ((h * 60 + m + min) % 1440 + 1440) % 1440;
      upsert('crono', { hora: `${pad(Math.floor(t / 60))}:${pad(t % 60)}`, titulo, resp: '', lugar: '', notas: '', hecho: false, sug: true });
    }
    commit('Cronograma creado. Revisa las horas.');
  }
});
ACT['crono-revisado'] = () => { S.crono.forEach(x => { x.sug = false; }); commit('Cronograma revisado'); };
ACT['planb-frecuentes'] = () => {
  let n = 0;
  for (const [imprevisto, solucion] of PLANB) if (!S.planb.some(x => fold(x.imprevisto) === fold(imprevisto))) { upsert('planb', { imprevisto, solucion, resp: '', sug: true }); n++; }
  commit(n ? 'Añadidos. Adáptalos a vuestra boda.' : 'Ya estaban todos');
};
const cronoOrdenado = () => [...S.crono].sort((a, b) => orden(a.hora).localeCompare(orden(b.hora)));
ACT['crono-compartir'] = () => {
  const c = S.config;
  const txt = [`Boda de ${c.novia} y ${c.novio}, ${fmtLong(c.fecha)}`, c.lugar, '', ...cronoOrdenado().map(x => `${x.hora}  ${x.titulo}${x.lugar ? ' (' + x.lugar + ')' : ''}${x.resp ? ', ' + x.resp : ''}`)].filter((l, i) => l || i === 2).join('\n');
  shareText('Cronograma de la boda', txt);
};
ACT['dia-tab'] = el => { UI.diaTab = el.dataset.v; render(); };
V.dia = () => {
  let cuerpo, boton;
  if (UI.diaTab === 'tel') {
    const provs = S.proveedores.filter(p => p.tel && p.estado === 'contratado').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    cuerpo = `<section class="sec" style="margin-top:0"><header><h2>Proveedores</h2></header>${provs.length ? `<div class="list">${provs.map(p => `<div class="row"><span class="grow"><b>${esc(p.nombre)}</b><small>${esc([catName(p.cat), p.contacto].filter(Boolean).join(', '))}</small></span>${contactButtons(p.tel)}</div>`).join('')}</div>` : '<div class="card"><p class="note">Aquí aparecen solos los proveedores contratados que tengan teléfono.</p></div>'}</section>
      <section class="sec"><header><h2>Otros contactos</h2></header>${S.contactos.length ? `<div class="list">${S.contactos.map(x => `<div class="row" role="button" tabindex="0" data-act="contacto-ver" data-id="${x.id}"><span class="grow"><b>${esc(x.nombre)}</b><small>${esc(x.rol || x.tel)}</small></span>${contactButtons(x.tel)}</div>`).join('')}</div>` : '<div class="card"><p class="note">Padrinos, coordinadora, familiares de apoyo…</p></div>'}</section>`;
    boton = fab('contacto-nuevo', 'Añadir contacto');
  } else if (UI.diaTab === 'planb') {
    cuerpo = S.planb.length
      ? `<div class="list">${S.planb.map(x => `<button class="row" data-act="planb-ver" data-id="${x.id}"><span class="grow"><b>${esc(x.imprevisto)}</b><small>${esc(x.solucion)}</small>${x.resp ? `<small>Se encarga: ${esc(x.resp)}</small>` : ''}${x.sug ? '<span class="pill warn">Sugerido, revisar</span>' : ''}</span></button>`).join('')}</div><p class="center"><button class="link" data-act="planb-frecuentes">Añadir imprevistos frecuentes</button></p>`
      : empty('alert', 'Por si acaso', 'Deja escrito qué hacer si llueve, se retrasa el coche o falla un proveedor.', 'planb-nuevo', 'Añadir imprevisto') + '<p class="center" style="margin-top:12px"><button class="btn soft" data-act="planb-frecuentes">Añadir imprevistos frecuentes</button></p>';
    boton = fab('planb-nuevo', 'Añadir imprevisto');
  } else {
    const l = cronoOrdenado(), esHoy = today() === S.config.fecha, ahora = new Date().toTimeString().slice(0, 5);
    const actual = esHoy ? [...l].reverse().find(x => orden(x.hora) <= orden(ahora)) : null;
    cuerpo = l.length
      ? `${l.some(x => x.sug) ? '<div class="card blush" style="margin-bottom:12px"><p>Las horas marcadas como «Sugerido» son una propuesta. Tócalas para ajustarlas.</p><div class="btns"><button class="btn sm" data-act="crono-revisado">Todo revisado</button></div></div>' : ''}
        <div class="timeline">${l.map(x => `<div class="tl ${actual === x ? 'now' : ''}"><time>${esc(x.hora)}</time><div class="card" role="button" tabindex="0" data-act="momento-ver" data-id="${x.id}"><span style="flex:1;min-width:0" class="${x.hecho ? 'done' : ''}"><b style="display:block;overflow-wrap:anywhere">${esc(x.titulo)}</b>${x.resp || x.lugar ? `<small class="note" style="display:block">${esc([x.resp, x.lugar].filter(Boolean).join(', '))}</small>` : ''}${x.sug ? '<span class="pill warn">Sugerido</span>' : ''}${actual === x ? ' <span class="pill">Ahora</span>' : ''}</span><button class="tick ${x.hecho ? 'on' : ''}" data-act="momento-tick" data-id="${x.id}" aria-label="Marcar como hecho">${ico('tick', 'sm')}</button></div></div>`).join('')}</div>
        <div class="btns"><button class="btn soft" data-act="crono-compartir">${ico('share', 'sm')}Compartir cronograma</button></div>`
      : empty('clock', 'Minuto a minuto', 'Ordena el gran día para que todos sepan dónde estar y cuándo.', 'momento-nuevo', 'Añadir momento') + '<p class="center" style="margin-top:12px"><button class="btn soft" data-act="crono-plantilla">Usar cronograma sugerido</button></p>';
    boton = fab('momento-nuevo', 'Añadir momento');
  }
  return { html: `${head('Día de la boda', mayus(fmtLong(S.config.fecha)))}${tabs('dia-tab', [['crono', 'Cronograma'], ['tel', 'Teléfonos'], ['planb', 'Plan B']], UI.diaTab)}${cuerpo}${boton}` };
};

/* ---------- Inspiración ---------- */
const ALBUMES = [['vestidos', 'Vestidos'], ['deco', 'Decoración'], ['flores', 'Flores'], ['peinados', 'Peinados'], ['invit', 'Invitaciones'], ['ref', 'Referencias']];
const nombreAlbum = a => (ALBUMES.find(x => x[0] === a) || ALBUMES[5])[1];
async function comprimir(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('sin imagen')); img.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.84));
    if (!blob) throw new Error('sin imagen');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
ACT['foto-nueva'] = () => {
  const cur = ALBUMES.some(a => a[0] === UI.album) ? UI.album : 'vestidos';
  openSheet('Añadir inspiración', `<label class="field"><span>Álbum</span><select id="albumNuevo">${ALBUMES.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="btn block">${ico('image', 'sm')}Elegir fotos del móvil<input type="file" id="fotos" accept="image/*" multiple hidden></label>
    <div class="btns"><button class="btn soft block" data-act="enlace-nuevo">${ico('link', 'sm')}Guardar un enlace</button></div>`, body => {
    $('#fotos', body).addEventListener('change', async e => {
      const files = [...e.target.files], album = $('#albumNuevo', body).value;
      if (!files.length) return;
      closeSheet(); toast('Guardando fotos…');
      let n = 0;
      for (const f of files) {
        try {
          const id = await putFile(await comprimir(f), 'foto.jpg');
          upsert('fotos', { album, titulo: '', notas: '', url: '', fav: false, file: id, creado: Date.now() + n });
          n++;
        } catch (err) { console.warn(err); }
      }
      UI.album = album;
      save(); if (route.name === 'inspiracion') render();
      toast(n === files.length ? plural(n, 'foto guardada', 'fotos guardadas') : `Guardadas ${n} de ${files.length}. Alguna no se ha podido leer.`);
    });
  });
};
ACT['enlace-nuevo'] = () => openForm({
  title: 'Guardar un enlace',
  values: { album: ALBUMES.some(a => a[0] === UI.album) ? UI.album : 'ref' },
  fields: [{ k: 'url', label: 'Dirección (Pinterest, Instagram, tienda…)', type: 'url', required: true }, { k: 'titulo', label: 'Título', required: true }, { k: 'album', label: 'Álbum', type: 'select', options: ALBUMES }],
  onSave(v) {
    const url = safeUrl(v.url);
    if (!url) { toast('Esa dirección no parece válida'); return false; }
    upsert('fotos', { ...v, url, notas: '', fav: false, file: '', creado: Date.now() });
    UI.album = v.album;
    commit('Enlace guardado');
  }
});
ACT['foto-ver'] = async el => {
  const f = byId('fotos', el.dataset.id);
  if (!f) return;
  const src = f.file ? await fileUrl(f.file) : null;
  const url = safeUrl(f.url);
  openForm({
    title: nombreAlbum(f.album),
    intro: `${src ? `<img class="full-img" src="${src}" alt="${esc(f.titulo || 'Foto de inspiración')}">` : ''}${url ? `<div class="btns" style="margin:0 0 14px"><a class="btn soft block" href="${esc(url)}" target="_blank" rel="noopener">${ico('link', 'sm')}Abrir enlace</a></div>` : ''}${f.file ? `<div class="btns" style="margin:0 0 14px"><button type="button" class="btn soft block" data-act="foto-compartir" data-id="${f.id}">${ico('share', 'sm')}Enviar o guardar foto</button></div>` : ''}`,
    values: f,
    fields: [{ k: 'titulo', label: 'Título' }, { k: 'album', label: 'Álbum', type: 'select', options: ALBUMES }, { k: 'notas', label: 'Notas', type: 'textarea', ph: 'Qué os gusta de esta idea' }, { k: 'fav', label: 'Favorita', type: 'check' }],
    onSave(v) { Object.assign(f, v); commit('Guardado'); },
    onDelete: async () => { remove('fotos', f.id); if (f.file) await delFile(f.file); commit('Eliminado'); }
  });
};
ACT['foto-compartir'] = async el => {
  const f = byId('fotos', el.dataset.id), d = f && await DB.get('files', f.file);
  if (d) deliverFile(`inspiracion-${f.id}.jpg`, new Blob([d.buf], { type: d.type }), f.titulo || 'Foto de inspiración');
};
ACT.album = el => { UI.album = el.dataset.v; render(); };
V.inspiracion = () => {
  const list = S.fotos.filter(f => UI.album === 'todas' || (UI.album === 'fav' ? f.fav : f.album === UI.album)).sort((a, b) => (b.creado || 0) - (a.creado || 0));
  return {
    html: `${head('Inspiración', 'Vestidos, decoración, flores y peinados')}
    ${chips('album', [['todas', 'Todas'], ['fav', 'Favoritas'], ...ALBUMES], UI.album)}
    <div style="margin-top:12px">${list.length ? `<div class="gallery">${list.map(f => `<button data-act="foto-ver" data-id="${f.id}">${f.file ? `<img data-file="${f.file}" alt="${esc(f.titulo || nombreAlbum(f.album))}">` : `<span class="cap" style="padding-top:18px">${ico('link')}</span>`}${f.titulo || !f.file ? `<span class="cap">${esc(f.titulo || f.url)}</span>` : ''}${f.fav ? `<span class="fav">${ico('heart', 'sm')}</span>` : ''}</button>`).join('')}</div>` : empty('image', 'Vuestro estilo', 'Guarda fotos del móvil o enlaces de lo que os inspire.', 'foto-nueva', 'Añadir')}</div>
    ${fab('foto-nueva', 'Añadir')}`,
    mount(main) {
      $$('img[data-file]', main).forEach(async img => { const u = await fileUrl(img.dataset.file); if (u) img.src = u; });
    }
  };
};

/* ---------- Copia de seguridad y exportación ---------- */
function aBase64(buf) {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
const deBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const archivosUsados = st => [...st.fotos.map(f => f.file), ...st.proveedores.flatMap(p => p.archivos.map(a => a.id))].filter(Boolean);
async function crearCopia() {
  const files = [];
  for (const id of archivosUsados(S)) {
    const f = await DB.get('files', id);
    if (f) files.push({ id, type: f.type, name: f.name, data: aBase64(f.buf) });
  }
  return { app: 'ElisaPlanet', formato: 1, fecha: new Date().toISOString(), state: S, files };
}
ACT.exportar = async () => {
  try {
    const copia = await crearCopia();
    const blob = new Blob([JSON.stringify(copia)], { type: 'application/json' });
    deliverFile(`ElisaPlanet-copia-${today()}.json`, blob, 'Copia con todos los datos, fotos y contratos. Guárdala fuera de la app.', () => {
      S.meta.ultimaCopia = Date.now(); S.meta.cambios = 0; save(false); render();
    });
  } catch (e) { console.warn(e); toast('No se ha podido crear la copia'); }
};
ACT.importar = () => { const i = $('#imp'); i.value = ''; i.click(); };
async function restaurar(file) {
  let data, st;
  try {
    data = JSON.parse(await file.text());
    if (data.app !== 'ElisaPlanet' || !(st = sanitize(data.state)) || !st.config) throw new Error('formato');
  } catch { return toast('Ese archivo no es una copia de ElisaPlanet'); }
  const c = st.config;
  if (!await ask({ title: 'Recuperar copia', text: `Boda de ${c.novia} y ${c.novio}, ${fmtFull(c.fecha)}, con ${plural(st.personas.length, 'invitado', 'invitados')} y ${plural(st.proveedores.length, 'proveedor', 'proveedores')}. ${S.config ? 'Sustituirá todo lo que hay ahora en este móvil.' : ''}`, ok: 'Recuperar', danger: !!S.config })) return;
  try {
    const nuevos = (Array.isArray(data.files) ? data.files : []).filter(f => f && okId(f.id) && typeof f.data === 'string')
      .map(f => [f.id, { type: String(f.type || ''), name: String(f.name || ''), buf: deBase64(f.data) }]);
    for (const [id, f] of nuevos) await DB.put('files', id, f);
    const viejos = await DB.keys('files'), usados = new Set(archivosUsados(st));
    for (const id of viejos) if (!usados.has(id)) await delFile(id);
    urlCache.clear();
    S = st;
    await save(false);
    toast('Copia recuperada');
    go('inicio');
  } catch (e) { console.warn(e); toast('No se ha podido recuperar la copia'); }
}
function csv(rows) {
  const cel = v => {
    let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
    if (/^[=@\t]|^[+-](?![\d\s])/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return new Blob(['\ufeff' + rows.map(r => r.map(cel).join(';')).join('\r\n')], { type: 'text/csv' });
}
ACT.csv = el => {
  const tipo = el.dataset.v;
  const si = b => b ? 'Sí' : 'No';
  const estadoInv = e => (ESTADOS_INV.find(x => x[0] === e) || ESTADOS_INV[0])[1];
  const filas = {
    invitados: () => [['Nombre', 'Acompaña a', 'Parte de', 'Confirmación', 'Niño', 'Alergias', 'Intolerancias', 'Teléfono', 'Mesa', 'Notas'], ...S.personas.map(p => [p.nombre, (byId('personas', p.de) || {}).nombre || '', (LADOS.find(x => x[0] === p.lado) || ['', ''])[1], estadoInv(p.estado), si(p.nino), p.alergias, p.intol, p.tel, nombreMesa(p.mesa), p.notas])],
    presupuesto: () => [['Categoría', 'Concepto', 'Coste', 'Pagado', 'Pendiente', 'Previsto de la categoría'], ...porCategoria().flatMap(c => c.lineas.length ? c.lineas.map(l => [c.nombre, l.nombre, l.importe, l.pagado, r2(l.importe - l.pagado), c.previsto ?? '']) : c.previsto != null ? [[c.nombre, '', 0, 0, 0, c.previsto]] : [])],
    proveedores: () => [['Nombre', 'Tipo', 'Situación', 'Contacto', 'Teléfono', 'Correo', 'Web', 'Precio', 'Contrato firmado', 'Notas'], ...S.proveedores.map(p => [p.nombre, catName(p.cat), (ESTADOS_PROV.find(x => x[0] === p.estado) || ESTADOS_PROV[0])[1], p.contacto, p.tel, p.email, p.web, p.importe ?? '', si(p.contrato), p.notas])],
    tareas: () => [['Tarea', 'Fecha límite', 'Prioridad', 'Responsable', 'Completada', 'Notas'], ...S.tareas.map(t => [t.titulo, t.fecha, t.prioridad, t.resp, si(t.hecha), t.notas])]
  }[tipo]();
  if (filas.length < 2) return toast('Todavía no hay datos que exportar');
  deliverFile(`${tipo}-${slug(S.config.novia + '-' + S.config.novio) || 'boda'}.csv`, csv(filas), 'Se abre con Excel, Numbers o Google Sheets.');
};

/* ---------- Configuración ---------- */
const CAMPOS_CONFIG = () => [...CAMPOS_BODA.slice(0, 3), { k: 'hora', label: 'Hora de la ceremonia', type: 'time' }, CAMPOS_BODA[3], { ...CAMPOS_BODA[4], label: 'Presupuesto total (€)' }, { k: 'ceremonia', label: 'Tipo de ceremonia', type: 'select', options: [['', 'Sin decidir'], ['civil', 'Civil'], ['religiosa', 'Religiosa']] }];
V.config = () => {
  const c = S.config, p = c.prefs;
  const sel = (k, label, opts) => `<label class="field"><span>${label}</span><select data-chg="pref" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(p[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
  return {
    html: `${head('Configuración', 'Vuestra boda, preferencias y datos')}
    <section class="sec" style="margin-top:0"><header><h2>La boda</h2></header><form id="cfg" class="card" novalidate>${CAMPOS_CONFIG().map(f => fieldHtml(f, c[f.k])).join('')}<button class="btn block" type="submit">Guardar cambios</button></form></section>
    <section class="sec"><header><h2>Preferencias</h2></header><div class="card">
      ${sel('texto', 'Color de la letra', [['legible', 'Ciruela, más legible'], ['rosa', 'Todo en rosa #D77C9B']])}
      ${sel('letra', 'Tamaño de la letra', [['normal', 'Normal'], ['grande', 'Grande']])}
      ${sel('aviso', 'Avisar de vencimientos con', [[7, '7 días'], [15, '15 días'], [30, '30 días'], [60, '60 días']])}
      <label class="field"><span>Sillas por mesa al crear una nueva</span><input type="text" inputmode="numeric" data-chg="pref" data-k="porMesa" value="${p.porMesa}"></label></div></section>
    <section class="sec"><header><h2>Copia de seguridad</h2></header><div class="card"><p class="note">Los datos se guardan solos en este móvil. Si se pierde o se borra el navegador, solo una copia los devuelve. ${S.meta.ultimaCopia ? 'Última copia: ' + esc(fmtFull(iso(new Date(S.meta.ultimaCopia)))) + '.' : 'Aún no has hecho ninguna.'}</p><div class="btns"><button class="btn" data-act="exportar">Guardar copia</button><button class="btn soft" data-act="importar">Recuperar copia</button></div></div></section>
    <section class="sec"><header><h2>Exportar para Excel</h2></header><div class="card"><div class="btns" style="margin-top:0">${[['invitados', 'Invitados'], ['presupuesto', 'Presupuesto'], ['proveedores', 'Proveedores'], ['tareas', 'Tareas']].map(([k, l]) => `<button class="btn soft sm" data-act="csv" data-v="${k}">${l}</button>`).join('')}</div></div></section>
    <section class="sec"><header><h2>Instalar en el móvil</h2></header><div class="card"><p><b>iPhone:</b> abre en Safari, pulsa Compartir y «Añadir a pantalla de inicio».</p><p style="margin-top:8px"><b>Android:</b> abre en Chrome, pulsa el menú ⋮ y «Instalar aplicación».</p>${promptInstalar ? '<div class="btns"><button class="btn" data-act="instalar">Instalar ahora</button></div>' : ''}</div></section>
    <p class="center" style="margin-top:26px"><button class="link red" data-act="borrar-todo">Borrar todos los datos</button></p>
    <p class="center note">ElisaPlanet ${VERSION}</p>`,
    mount(main) {
      const form = $('#cfg', main);
      form.addEventListener('submit', e => {
        e.preventDefault();
        const v = readFields(form, CAMPOS_CONFIG());
        if (!v) return;
        S.config = cleanConfig({ ...S.config, ...v });
        commit('Cambios guardados');
      });
    }
  };
};
CHG.pref = el => { S.config.prefs[el.dataset.k] = el.value; S.config = cleanConfig(S.config); commit('Preferencia guardada'); };
ACT['borrar-todo'] = async () => {
  if (!await ask({ title: 'Borrar todo', text: 'Se eliminarán la boda, invitados, pagos, fotos y contratos de este móvil. No se puede deshacer.', ok: 'Continuar', danger: true })) return;
  if (!await ask({ title: '¿Seguro del todo?', text: 'Si no tienes una copia de seguridad, los datos se perderán.', ok: 'Borrar definitivamente', danger: true })) return;
  await saveQueue;
  await DB.clear('kv'); await DB.clear('files'); urlCache.clear();
  S = freshState();
  Object.assign(UI, { calDia: '', calMes: '', album: 'todas' });
  go('inicio');
};

/* ---------- Arranque ---------- */
async function arrancar() {
  await DB.open();
  try { S = sanitize(await DB.get('kv', 'state')) || freshState(); }
  catch (e) {
    console.warn(e);
    $('#main').innerHTML = '<div class="card"><p>No se han podido leer los datos. Cierra ElisaPlanet y vuelve a abrirla.</p></div>';
    return;
  }
  $('#imp').addEventListener('change', e => { if (e.target.files[0]) restaurar(e.target.files[0]); });
  if (S.config && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  window.__listo = true;
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const habia = !!navigator.serviceWorker.controller;
    let recargar = false;
    navigator.serviceWorker.register('sw.js').then(reg => {
      const ofrecer = w => { if (w && habia) toast('Hay una versión nueva', 'Actualizar', () => { recargar = true; w.postMessage('saltar'); }); };
      const vigilar = w => {
        if (!w) return;
        const mirar = () => { if (w.state === 'installed') ofrecer(w); };
        w.addEventListener('statechange', mirar);
        mirar();
      };
      vigilar(reg.waiting); vigilar(reg.installing);
      reg.addEventListener('updatefound', () => vigilar(reg.installing));
    }).catch(e => console.warn(e));
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (recargar) location.reload(); });
  }
  // Al volver a la app otro día, la cuenta atrás se actualiza
  let dia = today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dia !== today()) { dia = today(); if ($('#sheet').hidden) render(); } });
}
arrancar();
