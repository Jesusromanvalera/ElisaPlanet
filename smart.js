'use strict';
/* Cálculos de presupuesto, progreso, asistente de organización y detector de olvidos */
const UI = { provFiltro: 'todos', provCat: '', provQ: '', invFiltro: 'todos', invQ: '', tareaFiltro: 'pendientes', tareaQ: '', tareaResp: '', tareaPrio: '', tareaTab: 'mias', mesaTab: 'mesas', diaTab: 'crono', album: 'todas', calMes: '', calDia: '', todosAvisos: false, verPagados: false, verLuego: false };
const r2 = n => Math.round(n * 100) / 100;

/* ---------- Presupuesto ---------- */
const pagosDe = ref => S.pagos.filter(p => p.ref === ref);
const catOf = id => byId('cats', id) ? id : 'otros';
function lineas() {
  const out = [];
  for (const g of S.gastos) {
    const ps = pagosDe(g.id);
    out.push({ id: g.id, tipo: 'gasto', cat: catOf(g.cat), nombre: g.concepto, importe: r2(Math.max(g.importe || 0, sum(ps, p => p.importe))), pagado: r2(sum(ps.filter(p => p.pagado), p => p.importe)) });
  }
  for (const p of S.proveedores) {
    const ps = pagosDe(p.id), pagado = r2(sum(ps.filter(x => x.pagado), x => x.importe));
    const base = { id: p.id, tipo: 'prov', cat: catOf(p.cat), nombre: p.nombre, pagado };
    if (p.estado === 'descartado') { if (pagado > 0) out.push({ ...base, importe: pagado }); }
    else if (p.estado === 'contratado' || ps.length) out.push({ ...base, importe: r2(Math.max(p.importe || 0, sum(ps, x => x.importe))) });
  }
  return out;
}
function totales() {
  const ls = lineas(), vivos = new Set(ls.map(l => l.id));
  const presupuesto = S.config ? S.config.presupuesto : null;
  const real = r2(sum(ls, l => l.importe)), pagado = r2(sum(ls, l => l.pagado));
  return {
    presupuesto, real, pagado,
    previsto: r2(sum(S.cats, c => c.previsto)),
    anticipos: r2(sum(S.pagos.filter(p => p.pagado && p.anticipo && vivos.has(p.ref)), p => p.importe)),
    pendiente: r2(real - pagado),
    saldo: presupuesto == null ? null : r2(presupuesto - real)
  };
}
function porCategoria() {
  const ls = lineas();
  return S.cats.map(c => {
    const mine = ls.filter(l => l.cat === c.id);
    const real = r2(sum(mine, l => l.importe));
    return { ...c, lineas: mine, real, pagado: r2(sum(mine, l => l.pagado)), exceso: c.previsto != null && real > c.previsto ? r2(real - c.previsto) : 0 };
  });
}
const nombreRef = ref => (byId('proveedores', ref) || {}).nombre || (byId('gastos', ref) || {}).concepto || 'Gasto';
const pagosPendientes = () => S.pagos.filter(p => !p.pagado && (byId('proveedores', p.ref) ? byId('proveedores', p.ref).estado !== 'descartado' : byId('gastos', p.ref)))
  .sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));

/* ---------- Personas ---------- */
const invitaciones = () => S.personas.filter(p => !p.de || !byId('personas', p.de));
const acompanantes = id => S.personas.filter(p => p.de === id);
const confirmados = () => S.personas.filter(p => p.estado === 'confirmado');
const enMesa = id => S.personas.filter(p => p.mesa === id);

/* ---------- Porcentaje de organización ---------- */
function progreso() {
  const provs = S.proveedores.filter(p => p.estado !== 'descartado'), inv = invitaciones(), conf = confirmados();
  const areas = [
    { n: 'Tareas', ok: S.tareas.filter(t => t.hecha).length, de: S.tareas.length },
    { n: 'Proveedores', ok: provs.filter(p => p.estado === 'contratado').length, de: provs.length },
    { n: 'Confirmaciones', ok: inv.filter(p => p.estado !== 'pendiente').length, de: inv.length },
    { n: 'Mesas', ok: conf.filter(p => byId('mesas', p.mesa)).length, de: conf.length },
    { n: 'Cronograma revisado', ok: Math.min(S.crono.filter(x => !x.sug).length, 8), de: 8 }
  ];
  return { areas, pct: Math.floor(sum(areas, a => a.de ? a.ok / a.de : 0) / areas.length * 100) };
}

/* ---------- Agenda común: citas, pagos y tareas con fecha ---------- */
function agenda() {
  return [
    ...S.eventos.filter(e => e.fecha).map(e => ({ tipo: 'evento', id: e.id, fecha: e.fecha, hora: e.hora, titulo: e.titulo, sub: TIPOS_CITA[e.tipo] || 'Cita', lugar: e.lugar })),
    ...pagosPendientes().filter(p => p.fecha).map(p => ({ tipo: 'pago', id: p.id, fecha: p.fecha, titulo: `${p.concepto || 'Pago'}: ${nombreRef(p.ref)}`, sub: 'Pago de ' + eur(p.importe), importe: p.importe })),
    ...S.tareas.filter(t => t.fecha && !t.hecha).map(t => ({ tipo: 'tarea', id: t.id, fecha: t.fecha, titulo: t.titulo, sub: 'Tarea' + (t.resp ? ' de ' + t.resp : '') }))
  ].sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
}
const TIPOS_CITA = { prueba: 'Prueba de vestuario', reunion: 'Reunión', pago: 'Pago', cita: 'Cita', entrega: 'Entrega', otro: 'Fecha importante' };
function proximos(dias) {
  const hoy = today(), fin = addDays(hoy, dias);
  return agenda().filter(x => x.fecha <= fin && (x.tipo !== 'evento' || x.fecha >= hoy));
}

/* ---------- Asistente de organización ---------- */
// m = meses antes de la boda (menos de 1 se cuenta en días; negativo = después)
const SUG = [
  ['presu', 'Acordar el presupuesto y quién paga cada parte', 12, 'alta'],
  ['lista', 'Hacer la primera lista de invitados', 12, 'alta'],
  ['banquete', 'Visitar y reservar el lugar del banquete', 12, 'alta'],
  ['civil-lugar', 'Elegir dónde y quién oficiará la boda civil', 11, 'alta', 'civil'],
  ['iglesia', 'Reservar la iglesia y la hora de la ceremonia', 12, 'alta', 'religiosa'],
  ['foto', 'Elegir y reservar fotografía y vídeo', 10, 'media'],
  ['vestido', 'Empezar a ver vestidos de novia', 10, 'media'],
  ['musica', 'Reservar música o DJ', 9, 'media'],
  ['aviso', 'Avisar de la fecha a los invitados', 8, 'media'],
  ['flores', 'Elegir floristería y estilo de decoración', 8, 'media'],
  ['exp-civil', 'Iniciar el expediente matrimonial (Registro Civil o notaría)', 8, 'alta', 'civil'],
  ['cursillo', 'Apuntarse al curso prematrimonial', 8, 'media', 'religiosa'],
  ['exp-parro', 'Abrir el expediente matrimonial en la parroquia', 6, 'alta', 'religiosa'],
  ['bautismo', 'Pedir partidas de bautismo recientes', 5, 'media', 'religiosa'],
  ['transporte', 'Reservar transporte para novios e invitados', 6, 'media'],
  ['aloja', 'Buscar alojamiento para invitados de fuera', 6, 'baja'],
  ['viaje', 'Reservar el viaje de novios y revisar pasaportes', 6, 'media'],
  ['traje', 'Elegir el traje del novio', 5, 'media'],
  ['belleza', 'Reservar peluquería y maquillaje', 5, 'media'],
  ['alianzas', 'Encargar las alianzas', 4, 'media'],
  ['invit', 'Encargar las invitaciones', 4, 'media'],
  ['enviar', 'Enviar las invitaciones y pedir confirmación', 3, 'alta'],
  ['menu', 'Hacer la prueba de menú', 3, 'media'],
  ['prueba-pelo', 'Hacer la prueba de peinado y maquillaje', 2, 'media'],
  ['detalles', 'Encargar los detalles para los invitados', 2, 'baja'],
  ['pruebas', 'Programar las pruebas finales de vestido y traje', 2, 'media'],
  ['confirmar', 'Cerrar confirmaciones y alergias de los invitados', 1, 'alta'],
  ['mesas', 'Montar el plano de mesas', 1, 'alta'],
  ['numero', 'Dar al restaurante el número final y las alergias', 0.7, 'alta'],
  ['crono', 'Preparar el cronograma del día y compartirlo', 0.7, 'media'],
  ['horarios', 'Confirmar horarios con todos los proveedores', 0.5, 'alta'],
  ['recoger', 'Recoger el vestido y el traje', 0.25, 'alta'],
  ['pagos', 'Dejar preparados los pagos finales', 0.25, 'alta'],
  ['kit', 'Preparar el kit de emergencia (costura, tiritas, calzado cómodo)', 0.25, 'baja'],
  ['entrega', 'Confiar alianzas y documentos a una persona responsable', 0.1, 'alta'],
  ['gracias', 'Enviar los agradecimientos', -0.5, 'baja'],
  ['album', 'Elegir las fotos del álbum', -1.5, 'baja']
].map(([k, t, m, p, c]) => ({ k, t, m, p, c: c || '' }));
const fechaSug = (s, boda) => Math.abs(s.m) >= 1 && Number.isInteger(s.m) ? addMonths(boda, -s.m) : addDays(boda, -Math.round(s.m * 30));
function plazoSug(s) {
  if (s.due >= today()) return 'Para: ' + when(s.due).toLowerCase();
  if (s.m < 0) return 'Pendiente desde la boda';
  return 'Suele hacerse ' + (s.m >= 1 ? plural(s.m, 'mes', 'meses') : plural(Math.round(s.m * 30), 'día', 'días')) + ' antes';
}
function asistente() {
  const c = S.config, hoy = today(), falta = daysBetween(hoy, c.fecha), limite = addDays(hoy, 60);
  const usadas = new Set(S.tareas.map(t => t.sug).filter(Boolean));
  const out = { atrasadas: [], ahora: [], luego: [] };
  for (const s of SUG) {
    if (usadas.has(s.k) || S.descartadas.includes(s.k)) continue;
    if (s.c && c.ceremonia && s.c !== c.ceremonia) continue;
    if (falta < 0 && s.m >= 0) continue;
    const due = fechaSug(s, c.fecha);
    const item = { ...s, due };
    if (due < hoy) out.atrasadas.push(item);
    else if (due <= limite) out.ahora.push(item);
    else out.luego.push(item);
  }
  for (const k in out) out[k].sort((a, b) => a.due.localeCompare(b.due));
  return out;
}
function tareaDeSugerencia(s) {
  const hoy = today();
  let fecha = s.due;
  if (fecha < hoy) {
    const antes = addDays(S.config.fecha, -1);
    fecha = addDays(hoy, { alta: 7, media: 14, baja: 21 }[s.p]);
    if (antes >= hoy && fecha > antes) fecha = antes;
  }
  upsert('tareas', { titulo: s.t, fecha, prioridad: s.p, resp: '', hecha: false, notas: '', sug: s.k });
}

/* ---------- Detector de olvidos ---------- */
function olvidos() {
  const out = [], hoy = today(), c = S.config;
  const falta = daysBetween(hoy, c.fecha), antes = falta >= 0;
  const add = (nivel, texto, ir, ui) => out.push({ nivel, texto, ir, ui });
  const pend = pagosPendientes();
  const vencidos = pend.filter(p => p.fecha && p.fecha < hoy);
  if (vencidos.length) add('alta', `${plural(vencidos.length, 'pago vencido', 'pagos vencidos')} por ${eur(sum(vencidos, p => p.importe))}`, 'presupuesto');
  const pronto = pend.filter(p => p.fecha && p.fecha >= hoy && p.fecha <= addDays(hoy, c.prefs.aviso));
  if (pronto.length) add('media', `${plural(pronto.length, 'pago', 'pagos')} en los próximos ${c.prefs.aviso} días: ${eur(sum(pronto, p => p.importe))}`, 'presupuesto');
  const tot = totales();
  const sueltos = lineas().filter(l => l.importe - l.pagado - sum(pend.filter(p => p.ref === l.id), p => p.importe) > 0.005);
  if (sueltos.length && falta <= 60) add('media', `${plural(sueltos.length, 'gasto tiene', 'gastos tienen')} dinero pendiente sin fecha de pago`, 'presupuesto');
  if (tot.saldo != null && tot.saldo < 0) add('alta', `Los gastos superan el presupuesto en ${eur(-tot.saldo)}`, 'presupuesto');
  for (const cat of porCategoria().filter(x => x.exceso)) add('alta', `${cat.nombre}: ${eur(cat.exceso)} por encima de lo previsto`, 'presupuesto');
  if (tot.presupuesto != null && tot.previsto > tot.presupuesto) add('media', `El reparto por categorías suma ${eur(r2(tot.previsto - tot.presupuesto))} más que el presupuesto`, 'presupuesto');

  const tp = S.tareas.filter(t => !t.hecha);
  const tv = tp.filter(t => t.fecha && t.fecha < hoy);
  if (tv.length) add('alta', plural(tv.length, 'tarea vencida', 'tareas vencidas'), 'tareas', { tareaTab: 'mias', tareaFiltro: 'vencidas', tareaResp: '', tareaPrio: '', tareaQ: '' });
  const sr = tp.filter(t => !t.resp);
  if (sr.length) add('media', plural(sr.length, 'tarea sin responsable', 'tareas sin responsable'), 'tareas', { tareaTab: 'mias', tareaFiltro: 'pendientes', tareaResp: '__nadie', tareaPrio: '', tareaQ: '' });

  const contr = S.proveedores.filter(p => p.estado === 'contratado');
  const sinContrato = contr.filter(p => !p.contrato);
  if (sinContrato.length) add(antes && falta <= 60 ? 'alta' : 'media', sinContrato.length === 1 ? `${sinContrato[0].nombre}: contratado sin contrato firmado` : `${sinContrato.length} proveedores contratados sin contrato firmado`, 'proveedores', { provFiltro: 'sincontrato', provCat: '', provQ: '' });
  const sinImporte = contr.filter(p => p.importe == null);
  if (sinImporte.length) add('info', `${plural(sinImporte.length, 'proveedor contratado', 'proveedores contratados')} sin importe anotado`, 'proveedores', { provFiltro: 'contratado', provCat: '', provQ: '' });
  const sinTel = contr.filter(p => !p.tel);
  if (sinTel.length) add('info', `${plural(sinTel.length, 'proveedor contratado', 'proveedores contratados')} sin teléfono`, 'proveedores', { provFiltro: 'contratado', provCat: '', provQ: '' });

  if (antes) {
    const sinConf = invitaciones().filter(p => p.estado === 'pendiente');
    if (sinConf.length) add(falta <= 45 ? 'alta' : 'media', plural(sinConf.length, 'invitación sin confirmar', 'invitaciones sin confirmar'), 'invitados', { invFiltro: 'pendientes', invQ: '' });
    const sinMesa = confirmados().filter(p => !byId('mesas', p.mesa));
    if (sinMesa.length && (S.mesas.length || falta <= 45)) add(falta <= 30 ? 'alta' : 'media', plural(sinMesa.length, 'invitado confirmado sin mesa', 'invitados confirmados sin mesa'), 'mesas', { mesaTab: 'mesas' });
    if (falta <= 30 && !S.crono.length) add('media', 'Falta el cronograma del día de la boda', 'dia', { diaTab: 'crono' });
    if (falta <= 30 && S.crono.some(x => x.sug)) add('media', 'El cronograma sugerido está sin revisar', 'dia', { diaTab: 'crono' });
    if (falta <= 30 && !S.planb.length) add('info', 'No hay plan alternativo para imprevistos', 'dia', { diaTab: 'planb' });
  }
  const llenas = S.mesas.filter(m => enMesa(m.id).length > m.cap);
  if (llenas.length) add('alta', llenas.length === 1 ? `${llenas[0].nombre} tiene más personas que sillas` : `${llenas.length} mesas tienen más personas que sillas`, 'mesas', { mesaTab: 'mesas' });
  if (S.meta.cambios >= 15 && (!S.meta.ultimaCopia || Date.now() - S.meta.ultimaCopia > 14 * 864e5)) add('info', S.meta.ultimaCopia ? 'Hace más de dos semanas de la última copia de seguridad' : 'Todavía no has hecho ninguna copia de seguridad', 'config');
  const peso = { alta: 0, media: 1, info: 2 };
  return out.sort((a, b) => peso[a.nivel] - peso[b.nivel]);
}
