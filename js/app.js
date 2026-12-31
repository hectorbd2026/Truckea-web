// Truckea: web de compraventa de vehículos industriales.
// Todo el texto que viene de la base de datos se escapa con esc() antes de pintarse.
(() => {
'use strict';
const C = window.TRUCKEA_CONFIG;
const hashInicial = location.hash;
const sb = window.supabase.createClient(C.url, C.clave);

/* Contador de visitas a la web: sin cookies ni datos personales. Solo guarda en el navegador la fecha
   de la última visita, para contar a cada visitante una vez al día. */
(() => {
  try {
    if (sessionStorage.getItem('truckea-visita')) return;
    sessionStorage.setItem('truckea-visita', '1');
    const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
    const nuevo = localStorage.getItem('truckea-dia') !== hoy;
    localStorage.setItem('truckea-dia', hoy);
    sb.rpc('contar_visita_web', { p_nuevo: nuevo }).then(() => {}, () => {});
  } catch (e) { /* navegador sin almacenamiento */ }
})();
const $ = id => document.getElementById(id);
const vista = $('vista');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur = n => Number(n).toLocaleString('es-ES') + ' €';
const kmf = n => n == null ? '' : Number(n).toLocaleString('es-ES') + ' km';
const opts = (arr, first) => (first ? `<option value="">${esc(first)}</option>` : '') + arr.map(v => `<option>${esc(v)}</option>`).join('');
const catKeys = Object.keys(CATS);
/* Visor de fotos a pantalla completa (al pinchar en la foto del anuncio) */
function abrirVisor(urls, i, titulo, alCambiar) {
  let d = document.getElementById('visor');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'visor'; d.className = 'visor';
    d.innerHTML = `<img alt=""><button type="button" class="vcerrar" aria-label="Cerrar">✕</button>
      <button type="button" class="vflecha ant" aria-label="Foto anterior">‹</button><button type="button" class="vflecha sig" aria-label="Foto siguiente">›</button><div class="vcont"></div>`;
    document.body.appendChild(d);
  }
  const img = d.querySelector('img'), cont = d.querySelector('.vcont');
  const ir = k => {
    i = (k + urls.length) % urls.length; img.src = urls[i]; img.alt = `${titulo} · foto ${i + 1}`;
    cont.textContent = `${i + 1} / ${urls.length}`; if (alCambiar) alCambiar(i);
  };
  const varias = urls.length > 1;
  d.querySelectorAll('.vflecha').forEach(b => b.hidden = !varias); cont.hidden = !varias;
  d.onclick = e => {
    if (e.target.closest('.ant')) return ir(i - 1);
    if (e.target.closest('.sig')) return ir(i + 1);
    if (e.target.closest('.vcerrar') || e.target === d) d.close();
  };
  d.onkeydown = e => { if (e.key === 'ArrowLeft') ir(i - 1); if (e.key === 'ArrowRight') ir(i + 1); };
  let x0 = null;
  d.ontouchstart = e => { x0 = e.touches[0].clientX; };
  d.ontouchend = e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (varias && Math.abs(dx) > 50) ir(dx < 0 ? i + 1 : i - 1); };
  ir(i); d.showModal();
}
const fotoURL = ruta => sb.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;
const colorDe = id => ['#f4f4f2','#1450d2','#0e1b33','#6c7a86','#e8b21a','#c8321b'][parseInt(String(id).slice(0, 2), 16) % 6];
const ahoraISO = () => new Date().toISOString();
const destacado = a => a.destacado_hasta && new Date(a.destacado_hasta) > new Date();

let usuario = null;
let perfil = null;
let favIds = new Set();
const corazon = id => `<button type="button" class="fav" data-fav="${id}" aria-pressed="${favIds.has(id)}" aria-label="${favIds.has(id) ? 'Quitar de favoritos' : 'Guardar en favoritos'}" title="${favIds.has(id) ? 'Quitar de favoritos' : 'Guardar en favoritos'}">${favIds.has(id) ? '♥' : '♡'}</button>`;
async function cargarFavoritos() {
  favIds = new Set();
  if (!usuario) return;
  const { data } = await sb.from('favoritos').select('anuncio_id');
  (data || []).forEach(f => favIds.add(f.anuncio_id));
}
async function alternarFavorito(id) {
  if (!usuario) { aviso('Entra o crea una cuenta para guardar favoritos.'); requiereSesion(); return; }
  const tenia = favIds.has(id);
  const { error } = tenia
    ? await sb.from('favoritos').delete().eq('anuncio_id', id)
    : await sb.from('favoritos').insert({ anuncio_id: id });
  if (error) { aviso(errorTexto(error)); return; }
  tenia ? favIds.delete(id) : favIds.add(id);
  document.querySelectorAll(`[data-fav="${id}"]`).forEach(b => {
    const on = favIds.has(id); b.setAttribute('aria-pressed', on);
    if (b.classList.contains('fav')) b.textContent = on ? '♥' : '♡';
    else b.textContent = on ? '♥ En favoritos' : '♡ Guardar en favoritos';
    b.title = on ? 'Quitar de favoritos' : 'Guardar en favoritos';
  });
  aviso(tenia ? 'Quitado de favoritos.' : 'Guardado. Te avisaremos si baja de precio o se vende.');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fav]'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); alternarFavorito(b.dataset.fav);
}, true);

function aviso(txt) {
  const el = $('aviso'); el.textContent = txt; el.classList.add('ver');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => el.classList.remove('ver'), 3500);
}
function errorTexto(e) {
  const m = (e && e.message) || String(e);
  if (/Invalid login credentials/i.test(m)) return 'Email o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Todavía no has confirmado tu email. Revisa tu correo (y la carpeta de spam).';
  if (/User already registered/i.test(m)) return 'Ya hay una cuenta con ese email. Prueba a entrar.';
  if (/Password should be/i.test(m)) return 'La contraseña debe tener al menos 8 caracteres.';
  if (/rate limit/i.test(m)) return 'Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.';
  return m;
}
function img(a, fotos) {
  const f = (fotos || []).slice().sort((x, y) => x.orden - y.orden)[0];
  if (f) return `<img src="${esc(fotoURL(f.ruta))}" alt="${esc(a.marca + ' ' + a.modelo)}" loading="lazy">`;
  return art({ c: a.categoria, b: a.carroceria, col: colorDe(a.id) });
}
function requiereSesion() {
  if (usuario) return true;
  sessionStorage.setItem('truckea-volver', location.hash);
  location.hash = '#entrar';
  return false;
}

/* ---------------- Menú ---------------- */
async function pintarMenu() {
  let n = 0, pend = 0;
  if (usuario) {
    const { count } = await sb.from('mensajes').select('id', { count: 'exact', head: true })
      .eq('leido', false).neq('remitente_id', usuario.id).not('conversacion_id', 'is', null);
    n = count || 0;
    if (perfil && perfil.es_admin) {
      const r = await sb.from('denuncias').select('id', { count: 'exact', head: true }).eq('estado', 'pendiente');
      pend = r.count || 0;
    }
  }
  $('menu').innerHTML = usuario
    ? `<a href="/#">Comprar</a><a href="/#favoritos">Favoritos</a><a href="/#mis-anuncios">Mis anuncios</a><a href="/#mensajes">Mensajes${n ? ` (${n})` : ''}</a>${perfil && perfil.es_admin ? `<a href="/#admin">Admin${pend ? ` (${pend})` : ''}</a>` : ''}<a href="/#cuenta">Mi cuenta</a><button class="salir" id="salir" type="button">Salir</button><a href="/#publicar" class="btn">Publicar anuncio</a>`
    : `<a href="/#">Comprar</a><a href="/#entrar">Entrar</a><a href="/#publicar" class="btn">Publicar anuncio</a>`;
  const s = $('salir');
  if (s) s.onclick = async () => { await sb.auth.signOut(); aviso('Has cerrado sesión.'); location.hash = '#'; };
}

/* ---------------- Catálogo ---------------- */
const F = { c: 'todos', q: '', m: '', mo: '', b: [], pr: '', pmin: '', pmax: '', y: '', km: '', f: '', sort: 'rec', pagina: 0 };
const POR_PAGINA = 24;

function brandsFor(c) {
  const set = {};
  (c === 'todos' ? catKeys : [c]).forEach(k => Object.entries(BRANDS[k]).forEach(([b, ms]) => { set[b] = set[b] || new Set(); ms.forEach(m => set[b].add(m)); }));
  return set;
}
function limpiaBusqueda(q) { return q.replace(/[,()%*\\]/g, ' ').trim().slice(0, 60); }

async function vistaCatalogo() {
  $('hero').hidden = false;
  vista.innerHTML = `
  <section id="catalogo"><div class="wrap">
    <div class="tabs" role="tablist" id="tabs"></div>
    <div class="cat">
      <aside id="filters" aria-label="Filtros">
        <h2>Filtros <button class="reset" id="reset" type="button">Borrar todo</button></h2>
        <label>Buscar<input id="fq" type="search" placeholder="Marca, modelo, palabra…"></label>
        <label>Marca<select id="fm"></select></label>
        <label>Modelo<select id="fmo"></select></label>
        <div id="bodyBox"><label id="bodyLabel" style="margin-bottom:6px">Tipo</label><div class="bodies" id="fb"></div></div>
        <label>Provincia<select id="fpr"></select></label>
        <div class="two">
          <label>Precio desde<input id="fpmin" type="number" inputmode="numeric" min="0" step="1000" placeholder="€"></label>
          <label>hasta<input id="fpmax" type="number" inputmode="numeric" min="0" step="1000" placeholder="€"></label>
        </div>
        <div class="two">
          <label>Año desde<select id="fy"></select></label>
          <label id="kmBox">Km máx.<select id="fkm"></select></label>
        </div>
        <label id="fuelBox">Combustible<select id="ff"><option value="">Todos</option><option>Diésel</option><option>GNL</option><option>Eléctrico</option><option>Gasolina</option></select></label>
      </aside>
      <div>
        <div class="bar">
          <h2 id="count">Vehículos</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn alt" id="alerta" type="button" title="Te avisamos por email cuando se publique algo así">🔔 Crear alerta</button>
            <button class="btn alt mob" id="toggleF" type="button" aria-controls="filters" aria-expanded="false">Filtros</button>
            <select id="sort" aria-label="Ordenar">
              <option value="rec">Más recientes</option><option value="pa">Precio: menor a mayor</option>
              <option value="pd">Precio: mayor a menor</option><option value="ya">Año: más nuevos</option><option value="ka">Menos kilómetros</option>
            </select>
          </div>
        </div>
        <div class="zona-dest" id="zonaDest" hidden><h3>Destacados</h3><div class="grid" id="gridDest"></div></div>
        <div class="grid" id="grid"></div>
        <p style="text-align:center;margin-top:20px"><button class="btn alt" id="mas" type="button" hidden>Ver más anuncios</button></p>
      </div>
    </div>
  </div></section>`;

  $('tabs').innerHTML = [['todos', 'Todos']].concat(catKeys.map(k => [k, CATS[k].n]))
    .map(([k, l]) => `<button role="tab" data-c="${k}" aria-selected="${F.c === k}">${esc(l)}</button>`).join('');
  $('fpr').innerHTML = opts(PROV, 'Toda España');
  const yr = new Date().getFullYear();
  $('fy').innerHTML = opts(Array.from({ length: yr - 1989 }, (_, i) => String(yr - i)), 'Cualquiera');
  $('fkm').innerHTML = '<option value="">Sin límite</option>' + [50000, 100000, 200000, 300000, 400000, 500000, 700000].map(k => `<option value="${k}">${kmf(k)}</option>`).join('');
  const ID = { q: 'fq', pr: 'fpr', pmin: 'fpmin', pmax: 'fpmax', y: 'fy', km: 'fkm', f: 'ff', sort: 'sort' };
  Object.entries(ID).forEach(([k, id]) => { $(id).value = F[k]; });

  const filtrosOpciones = () => {
    const br = brandsFor(F.c), names = Object.keys(br).sort((a, b) => a.localeCompare(b, 'es'));
    if (F.m && !br[F.m]) F.m = '';
    $('fm').innerHTML = opts(names, 'Todas las marcas'); $('fm').value = F.m;
    const models = F.m ? [...br[F.m]].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })) : [];
    if (F.mo && !models.includes(F.mo)) F.mo = '';
    $('fmo').innerHTML = opts(models, F.m ? 'Todos los modelos' : 'Elige antes una marca'); $('fmo').value = F.mo; $('fmo').disabled = !F.m;
    const bodies = F.c === 'todos' ? [] : CATS[F.c].bodies;
    F.b = F.b.filter(b => bodies.includes(b));
    $('bodyBox').hidden = !bodies.length;
    $('bodyLabel').textContent = F.c === 'todos' ? '' : CATS[F.c].t;
    $('fb').innerHTML = bodies.map(b => `<button type="button" data-b="${esc(b)}" aria-pressed="${F.b.includes(b)}">${esc(b)}</button>`).join('');
    $('kmBox').hidden = F.c === 'remolque'; $('fuelBox').hidden = F.c === 'remolque';
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.c === F.c));
  };

  let peticion = 0;
  const cargar = async (anadir) => {
    const mia = ++peticion;
    if (!anadir) { F.pagina = 0; $('grid').innerHTML = '<p class="cargando" style="grid-column:1/-1">Buscando…</p>'; }
    const hace1h = new Date(Date.now() - 36e5).toISOString(), ahora = ahoraISO();
    const filtra = q => {
      q = q.eq('estado', 'activo').gt('expira_en', ahora);
      if (F.c !== 'todos') q = q.eq('categoria', F.c);
      if (F.m) q = q.eq('marca', F.m);
      if (F.mo) q = q.eq('modelo', F.mo);
      if (F.b.length) q = q.in('carroceria', F.b);
      if (F.pr) q = q.eq('provincia', F.pr);
      if (F.pmin) q = q.gte('precio', +F.pmin);
      if (F.pmax) q = q.lte('precio', +F.pmax);
      if (F.y) q = q.gte('anio', +F.y);
      if (F.km) q = q.lte('km', +F.km);
      if (F.f) q = q.eq('combustible', F.f);
      const t = limpiaBusqueda(F.q);
      if (t) q = q.or(['marca', 'modelo', 'carroceria', 'provincia', 'descripcion'].map(c => `${c}.ilike.*${t}*`).join(','));
      return q;
    };
    const CAMPOS = 'id,categoria,marca,modelo,carroceria,anio,km,precio,provincia,combustible,destacado_hasta,subido_en,creado_en,fotos(ruta,orden)';
    // Zona de destacados: los que llevan menos de 1 hora subidos (fijados arriba), en orden al azar, máx. 4
    const zona = !anadir && F.sort === 'rec';
    const pFijados = zona ? filtra(sb.from('anuncios').select(CAMPOS)).gt('destacado_hasta', ahora).gt('subido_en', hace1h).limit(40) : null;
    // Lista normal: por último en subir (los fijados no se repiten aquí mientras están arriba)
    let q = filtra(sb.from('anuncios').select(CAMPOS, { count: 'exact' }));
    if (F.sort === 'rec') q = q.or(`destacado_hasta.is.null,destacado_hasta.lte.${ahora},subido_en.lte.${hace1h}`);
    const orden = { rec: ['subido_en', false], pa: ['precio', true], pd: ['precio', false], ya: ['anio', false], ka: ['km', true] }[F.sort];
    q = q.order(orden[0], { ascending: orden[1], nullsFirst: false }).range(F.pagina * POR_PAGINA, F.pagina * POR_PAGINA + POR_PAGINA - 1);
    const [{ data, error, count }, fij] = await Promise.all([q, pFijados || Promise.resolve({ data: [] })]);
    if (mia !== peticion) return;
    if (error) { $('grid').innerHTML = `<p class="error" style="grid-column:1/-1">No se han podido cargar los anuncios. ${esc(error.message)}</p>`; return; }
    const fijados = (fij.data || []).sort(() => Math.random() - .5).slice(0, 4);
    const total = (count || 0) + (zona ? (fij.data || []).length : 0);
    $('count').textContent = `${total} ${total === 1 ? 'vehículo' : 'vehículos'}${F.c !== 'todos' ? ' · ' + CATS[F.c].n.toLowerCase() : ''}`;
    const tarjeta = a => `<a class="card${destacado(a) ? ' destacada' : ''}" href="/anuncio/${a.id}"><div class="pic">${img(a, a.fotos)}${corazon(a.id)}<span class="tag${destacado(a) ? ' dest' : ''}">${destacado(a) ? 'Destacado' : esc(a.carroceria)}</span></div><div class="bd"><h3>${esc(a.marca)} ${esc(a.modelo)}</h3><div class="meta">${esc(CATS[a.categoria].s)} · ${esc(a.carroceria)}</div><div class="meta">${[a.anio, kmf(a.km), a.provincia].filter(Boolean).map(esc).join(' · ')}</div><div class="pr"><b>${eur(a.precio)}</b></div></div></a>`;
    if (!anadir) {
      $('zonaDest').hidden = !fijados.length;
      $('gridDest').innerHTML = fijados.map(tarjeta).join('');
    }
    const html = data.map(tarjeta).join('');
    if (anadir) $('grid').insertAdjacentHTML('beforeend', html);
    else $('grid').innerHTML = html || (fijados.length ? '' : `<div class="empty" style="grid-column:1/-1"><h3 style="font-size:26px">No hay vehículos con estos filtros</h3><p>Prueba a quitar alguno, o sé el primero en anunciar el tuyo.</p><a class="btn" style="display:inline-flex;align-items:center" href="/#publicar">Publicar anuncio</a></div>`);
    $('mas').hidden = (F.pagina + 1) * POR_PAGINA >= (count || 0);
  };

  filtrosOpciones(); cargar();
  $('alerta').onclick = () => crearAlerta();
  let tq;
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { F.c = b.dataset.c; filtrosOpciones(); cargar(); } };
  $('fq').oninput = e => { F.q = e.target.value; clearTimeout(tq); tq = setTimeout(cargar, 350); };
  $('fm').onchange = e => { F.m = e.target.value; F.mo = ''; filtrosOpciones(); cargar(); };
  $('fmo').onchange = e => { F.mo = e.target.value; cargar(); };
  $('fb').onclick = e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.b; F.b = F.b.includes(v) ? F.b.filter(x => x !== v) : F.b.concat(v); b.setAttribute('aria-pressed', F.b.includes(v)); cargar(); };
  [['fpr', 'pr'], ['fy', 'y'], ['fkm', 'km'], ['ff', 'f'], ['sort', 'sort']].forEach(([id, k]) => { $(id).onchange = e => { F[k] = e.target.value; cargar(); }; });
  [['fpmin', 'pmin'], ['fpmax', 'pmax']].forEach(([id, k]) => { $(id).oninput = e => { F[k] = e.target.value; clearTimeout(tq); tq = setTimeout(cargar, 500); }; });
  $('reset').onclick = () => { Object.assign(F, { q: '', m: '', mo: '', b: [], pr: '', pmin: '', pmax: '', y: '', km: '', f: '' }); Object.entries(ID).forEach(([k, id]) => { if (k !== 'sort') $(id).value = ''; }); filtrosOpciones(); cargar(); };
  $('mas').onclick = () => { F.pagina++; cargar(true); };
  $('toggleF').onclick = e => { const o = $('filters').classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); };
}

/* ---------------- Ficha de un anuncio ---------------- */
async function vistaAnuncio(id) {
  const { data: a, error } = await sb.from('anuncios').select('*, fotos(ruta,orden)').eq('id', id).maybeSingle();
  if (error || !a) { vista.innerHTML = `<section class="seccion"><div class="wrap"><h1>Anuncio no disponible</h1><p class="sub">Puede que se haya vendido o retirado.</p><a class="btn" style="display:inline-flex;align-items:center" href="/#">Ver otros vehículos</a></div></section>`; return; }
  document.title = `${a.marca} ${a.modelo}${a.anio ? ' ' + a.anio : ''} en venta${a.provincia ? ' en ' + a.provincia : ''} · Truckea`;
  const md = document.querySelector('meta[name=description]');
  if (md) md.content = `${a.marca} ${a.modelo} (${a.carroceria}) por ${eur(a.precio)}${a.provincia ? ' en ' + a.provincia : ''}. ${String(a.descripcion || '').slice(0, 120)}`;
  const { data: vend } = await sb.from('perfiles').select('nombre,empresa,es_profesional,provincia').eq('id', a.user_id).maybeSingle();
  const fotos = (a.fotos || []).sort((x, y) => x.orden - y.orden);
  const mio = usuario && usuario.id === a.user_id;
  const adm = perfil && perfil.es_admin;
  let convPrevia = null;
  if (usuario && !mio) {
    const { data: cv } = await sb.from('conversaciones').select('id').eq('anuncio_id', a.id).eq('comprador_id', usuario.id).maybeSingle();
    convPrevia = cv ? cv.id : null;
  }
  if (!mio && a.estado === 'activo') {
    const k = 'truckea-visto-' + a.id;
    try { if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); sb.rpc('sumar_visita', { p_id: a.id }).then(() => {}, () => {}); } } catch { /* sin almacenamiento */ }
  }
  const filas = [['Categoría', CATS[a.categoria].s], [CATS[a.categoria].t, a.carroceria], ['Marca', a.marca], ['Modelo', a.modelo], ['Año', a.anio], ['Kilómetros', kmf(a.km)], ['Combustible', a.combustible], ['Provincia', a.provincia]].filter(r => r[1]);
  vista.innerHTML = `<section class="seccion"><div class="wrap">
    <p style="margin:0 0 14px"><a href="/#">← Volver al catálogo</a></p>
    ${adm && !mio ? `<div class="modbar"><b>Administrador</b> · estado: ${esc(a.estado)}${a.retirado_motivo ? ' (' + esc(a.retirado_motivo) + ')' : ''}
      ${a.estado === 'retirado' || a.estado === 'revision' ? `<button class="btn alt" type="button" data-mod="restaurar">Volver a publicar</button>` : ''}
      ${a.estado !== 'retirado' ? `<button class="btn alt" type="button" data-mod="retirar">Retirar anuncio</button>` : ''}
      <button class="btn alt" type="button" data-mod="bloquear">Bloquear vendedor</button></div>` : ''}
    <div class="ficha">
      <div class="galeria">
        <div class="grande" id="grande">${fotos.length ? `<img src="${esc(fotoURL(fotos[0].ruta))}" alt="${esc(a.marca + ' ' + a.modelo)}">` : art({ c: a.categoria, b: a.carroceria, col: colorDe(a.id) })}</div>
        ${fotos.length > 1 ? `<div class="miniaturas" id="minis">${fotos.map((f, i) => `<button type="button" data-i="${i}" aria-current="${i === 0}" aria-label="Foto ${i + 1}"><img src="${esc(fotoURL(f.ruta))}" alt=""></button>`).join('')}</div>` : ''}
      </div>
      <div>
        ${a.estado !== 'activo' ? `<p class="estado ${esc(a.estado)}">${esc(a.estado)}</p>` : ''}
        <h1>${esc(a.marca)} ${esc(a.modelo)}</h1>
        <div class="precio">${eur(a.precio)} <span style="font:500 15px Barlow,sans-serif;color:var(--mute)">${vend && vend.es_profesional ? '+ IVA' : ''}</span></div>
        <div class="fichabar">${mio ? '' : `<button type="button" class="btn alt favbtn" data-fav="${a.id}" aria-pressed="${favIds.has(a.id)}">${favIds.has(a.id) ? '♥ En favoritos' : '♡ Guardar en favoritos'}</button>`}
          <span class="vistas">👁 ${Number(a.visitas || 0).toLocaleString('es-ES')} ${a.visitas === 1 ? 'visita' : 'visitas'}</span></div>
        <dl class="specs">${filas.map(r => `<dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
        <p class="desc">${esc(a.descripcion)}</p>
        <div class="caja">
          <b>${vend ? esc(vend.es_profesional && vend.empresa ? vend.empresa : vend.nombre || 'Vendedor') : 'Vendedor'}</b>
          <span style="color:var(--mute)">${vend && vend.es_profesional ? 'Profesional' : 'Particular'}${a.provincia ? ' · ' + esc(a.provincia) : ''}</span>
          ${a.telefono ? `<p style="margin:0">Teléfono: <a href="tel:${esc(a.telefono.replace(/\s/g, ''))}">${esc(a.telefono)}</a></p>` : ''}
          ${mio ? `<a class="btn" style="display:inline-flex;align-items:center;justify-content:center" href="/#editar/${a.id}">Editar mi anuncio</a>` : `
          ${convPrevia ? `<a class="btn" style="display:inline-flex;align-items:center;justify-content:center" href="/#chat/${convPrevia}">💬 Ver mi conversación con el vendedor</a>` : `
          <form id="cform" class="contact">
            <b>Escribir al vendedor</b>
            <input id="cnombre" placeholder="Tu nombre" required maxlength="80" autocomplete="name">
            <input id="ccontacto" placeholder="Tu teléfono (opcional)" maxlength="120" autocomplete="tel">
            <textarea id="ctexto" rows="3" required maxlength="2000">Hola, me interesa su ${esc(a.marca)} ${esc(a.modelo)}. ¿Sigue disponible?</textarea>
            <button class="btn" type="submit">Enviar mensaje</button>
            <small style="color:var(--mute)">Se abrirá un chat con el vendedor aquí en Truckea. Te avisaremos por email cuando te responda.</small>
            <div id="cok"></div>
          </form>`}`}
        </div>
        <div class="compartir">
          <a class="btn wa" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${a.marca} ${a.modelo}${a.anio ? ' ' + a.anio : ''} · ${eur(a.precio)}${a.provincia ? ' · ' + a.provincia : ''}\n${location.origin}/anuncio/${a.id}`)}">Compartir por WhatsApp</a>
          <button class="btn alt" id="copiar" type="button">Copiar enlace</button>
        </div>
        <p style="margin-top:14px"><button class="link" id="denunciar" type="button">Denunciar este anuncio</button></p>
        <p style="font-size:14px;color:var(--mute)">Consejo: ve el vehículo en persona, comprueba su documentación y su situación en la DGT, y no adelantes dinero sin garantías.</p>
      </div>
    </div>
  </div></section>`;
  const minis = $('minis');
  let actual = 0;
  const altF = esc(a.marca + ' ' + a.modelo);
  const verFoto = i => {
    actual = (i + fotos.length) % fotos.length;
    $('grande').innerHTML = `<img src="${esc(fotoURL(fotos[actual].ruta))}" alt="${altF}">`
      + (fotos.length > 1 ? `<button type="button" class="gflecha ant" aria-label="Foto anterior">‹</button><button type="button" class="gflecha sig" aria-label="Foto siguiente">›</button>` : '')
      + `<button type="button" class="gampliar" aria-label="Ver foto en grande">⤢</button>`;
    if (minis) minis.querySelectorAll('button').forEach((x, k) => x.setAttribute('aria-current', k === actual));
  };
  if (fotos.length) {
    verFoto(0);
    $('grande').onclick = e => {
      if (e.target.closest('.ant')) return verFoto(actual - 1);
      if (e.target.closest('.sig')) return verFoto(actual + 1);
      abrirVisor(fotos.map(f => fotoURL(f.ruta)), actual, a.marca + ' ' + a.modelo, verFoto);
    };
  }
  if (minis) minis.onclick = e => { const b = e.target.closest('button'); if (b) verFoto(+b.dataset.i); };
  const cf = $('cform');
  if (cf) {
    if (perfil && perfil.nombre) $('cnombre').value = perfil.nombre;
    cf.onsubmit = async e => {
      e.preventDefault();
      if (!requiereSesion()) return;
      const btn = cf.querySelector('button'); btn.disabled = true;
      const { data: r, error } = await sb.rpc('iniciar_conversacion', { p_anuncio: a.id, p_texto: $('ctexto').value.trim(), p_nombre: $('cnombre').value.trim(), p_contacto: $('ccontacto').value.trim() });
      btn.disabled = false;
      if (error) { $('cok').innerHTML = `<p class="error">${esc(error.message)}</p>`; return; }
      sb.functions.invoke('avisar-mensaje', { body: { mensaje_id: r.mensaje_id } }).catch(() => {});
      aviso('Mensaje enviado. Te avisaremos por email cuando te responda.');
      location.href = '/#chat/' + r.conversacion_id;
    };
  }
  $('denunciar').onclick = () => abrirDenuncia(a.id);
  $('copiar').onclick = async () => {
    const url = `${location.origin}/anuncio/${a.id}`;
    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent)) { try { await navigator.share({ title: `${a.marca} ${a.modelo} · Truckea`, url }); return; } catch { /* cancelado */ } }
    try { await navigator.clipboard.writeText(url); aviso('Enlace copiado.'); } catch { prompt('Copia el enlace:', url); }
  };
  vista.querySelectorAll('[data-mod]').forEach(b => { b.onclick = () => moderar(b.dataset.mod, a, () => vistaAnuncio(a.id)); });
}

/* ---------------- Alertas de búsqueda ---------------- */
function nombreAlerta(f) {
  const partes = [];
  partes.push(f.c && f.c !== 'todos' ? CATS[f.c].n : 'Vehículos');
  if (f.m) partes.push(f.m + (f.mo ? ' ' + f.mo : ''));
  if (f.b && f.b.length) partes.push(f.b.join(', '));
  if (f.q) partes.push(`«${f.q}»`);
  if (f.pr) partes.push('en ' + f.pr);
  if (f.pmin || f.pmax) partes.push(f.pmin && f.pmax ? `${eur(f.pmin)} – ${eur(f.pmax)}` : f.pmax ? `hasta ${eur(f.pmax)}` : `desde ${eur(f.pmin)}`);
  if (f.y) partes.push(`desde ${f.y}`);
  if (f.km) partes.push(`hasta ${kmf(f.km)}`);
  if (f.f) partes.push(f.f);
  return partes.join(' · ').slice(0, 200);
}
async function crearAlerta() {
  if (!requiereSesion()) return;
  const filtros = { c: F.c, q: F.q.trim(), m: F.m, mo: F.mo, b: F.b.slice(), pr: F.pr, pmin: F.pmin, pmax: F.pmax, y: F.y, km: F.km, f: F.f };
  const nombre = nombreAlerta(filtros);
  $('dlgBody').innerHTML = `<form class="form estrecho" id="aform" style="max-width:none">
    <h2 style="font-size:26px">🔔 Crear alerta</h2>
    <p style="margin:0;color:var(--mute)">Te mandaremos un email cada mañana si se publican vehículos nuevos con estos filtros. Puedes borrarla cuando quieras en «Mi cuenta».</p>
    <label>Nombre de la alerta<input id="anom" maxlength="200" required value="${esc(nombre)}"></label>
    <div style="display:flex;gap:8px"><button class="btn" type="submit">Crear alerta</button><button class="btn alt" type="button" id="acerrar">Cancelar</button></div>
    <div id="ares"></div></form>`;
  $('dlg').showModal();
  $('acerrar').onclick = () => $('dlg').close();
  $('aform').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.from('alertas').insert({ nombre: $('anom').value.trim() || nombre, filtros });
    if (error) { $('ares').innerHTML = `<p class="error">${esc(errorTexto(error))}</p>`; return; }
    $('dlg').close(); aviso('Alerta creada. Te avisaremos por email.');
  };
}

/* ---------------- Favoritos ---------------- */
async function vistaFavoritos() {
  if (!requiereSesion()) return;
  const { data, error } = await sb.rpc('mis_favoritos');
  if (error) { vista.innerHTML = `<section class="seccion"><div class="wrap"><p class="error">${esc(error.message)}</p></div></section>`; return; }
  const foto = f => f.foto ? `<img src="${esc(fotoURL(f.foto))}" alt="" loading="lazy">` : art({ c: f.categoria, b: f.carroceria, col: colorDe(f.anuncio_id) });
  const etiqueta = f => f.situacion === 'vendido' ? '<span class="estado retirado">vendido</span>'
    : f.situacion === 'no_disponible' ? '<span class="estado pausado">no disponible</span>'
    : f.precio_guardado != null && f.precio < f.precio_guardado ? `<span class="estado activo">ha bajado ${eur(f.precio_guardado - f.precio)}</span>` : '';
  vista.innerHTML = `<section class="seccion"><div class="wrap">
    <h1>Mis favoritos</h1>
    <p class="sub">${data.length ? 'Te avisamos por email si alguno baja de precio o se vende.' : 'Todavía no tienes favoritos. Pulsa el ♡ de cualquier anuncio para guardarlo y te avisaremos si baja de precio o se vende.'}</p>
    <div class="lista">${data.map(f => `
      <div class="fila${f.situacion !== 'disponible' ? ' apagada' : ''}">
        ${f.situacion === 'disponible' ? `<a href="/anuncio/${f.anuncio_id}">${foto(f)}</a>` : foto(f)}
        <div>
          <h3>${f.situacion === 'disponible' ? `<a href="/anuncio/${f.anuncio_id}">${esc(f.marca)} ${esc(f.modelo)}</a>` : `${esc(f.marca)} ${esc(f.modelo)}`}</h3>
          <div class="meta" style="color:var(--mute);font-size:14px">${[f.anio, kmf(f.km), f.provincia].filter(Boolean).map(esc).join(' · ')}</div>
          <div style="margin-top:4px"><b>${eur(f.precio)}</b>${f.precio_guardado != null && f.precio !== f.precio_guardado ? ` <s style="color:var(--mute);font-size:14px">${eur(f.precio_guardado)}</s>` : ''} ${etiqueta(f)}</div>
        </div>
        <div class="acciones"><button class="btn alt" type="button" data-fav="${f.anuncio_id}" aria-pressed="true">Quitar</button></div>
      </div>`).join('')}</div>
  </div></section>`;
  vista.querySelectorAll('.acciones [data-fav]').forEach(b => b.addEventListener('click', () => setTimeout(vistaFavoritos, 400)));
}

/* ---------------- Mi cuenta ---------------- */
async function vistaCuenta() {
  if (!requiereSesion()) return;
  const [{ data: al }] = await Promise.all([sb.from('alertas').select('id,nombre,creado_en').order('creado_en', { ascending: false }), cargarPerfil()]);
  const p = perfil || {};
  vista.innerHTML = `<section class="seccion"><div class="wrap cuenta">
    <h1>Mi cuenta</h1>
    <p class="sub">${esc(usuario.email)}</p>

    <form class="form" id="fperfil"><h2>Mis datos</h2>
      <label>Nombre<input id="unombre" maxlength="80" value="${esc(p.nombre || '')}"></label>
      <label>Provincia<select id="uprov">${opts(PROV, 'Sin indicar')}</select></label>
      <label class="check"><input type="checkbox" id="upro" ${p.es_profesional ? 'checked' : ''}> Soy profesional (empresa, concesionario, compraventa)</label>
      <label id="uempBox" ${p.es_profesional ? '' : 'hidden'}>Nombre de la empresa<input id="uemp" maxlength="120" value="${esc(p.empresa || '')}"></label>
      <div><button class="btn" type="submit">Guardar mis datos</button></div>
    </form>

    <form class="form" id="fclave"><h2>Cambiar contraseña</h2>
      <label>Nueva contraseña<input id="uclave" type="password" minlength="8" required autocomplete="new-password"></label>
      <div><button class="btn" type="submit">Cambiar contraseña</button></div>
    </form>

    <div class="form"><h2>Mis alertas de búsqueda</h2>
      ${al && al.length ? `<div id="ualertas">${al.map(x => `<div class="fila-al"><span>🔔 ${esc(x.nombre)}</span><button class="btn alt" type="button" data-borrar="${x.id}">Borrar</button></div>`).join('')}</div>`
        : '<p style="margin:0;color:var(--mute)">No tienes alertas. Para crear una, filtra lo que buscas en el catálogo y pulsa «🔔 Crear alerta».</p>'}
    </div>

    <div class="form"><h2>Mis datos personales</h2>
      <p style="margin:0">Puedes descargar una copia de todos tus datos en Truckea: tu perfil, tus anuncios, tus mensajes y tus alertas.</p>
      <div><button class="btn alt" type="button" id="udescargar">Descargar mis datos</button></div>
    </div>

    <div class="form peligro"><h2>Darme de baja</h2>
      <p style="margin:0">Se borrarán <b>para siempre</b> tu cuenta, tus anuncios con sus fotos, tus mensajes y tus alertas. No se puede deshacer.</p>
      <label>Para confirmar, escribe <b>BORRAR</b><input id="uconf" autocomplete="off"></label>
      <div><button class="btn rojo" type="button" id="ubaja">Borrar mi cuenta</button></div>
    </div>
  </div></section>`;
  $('uprov').value = p.provincia || '';
  $('upro').onchange = () => { $('uempBox').hidden = !$('upro').checked; };
  $('fperfil').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.from('perfiles').update({ nombre: $('unombre').value.trim(), provincia: $('uprov').value || null, es_profesional: $('upro').checked, empresa: $('upro').checked ? ($('uemp').value.trim() || null) : null }).eq('id', usuario.id);
    aviso(error ? errorTexto(error) : 'Datos guardados.'); if (!error) cargarPerfil();
  };
  $('fclave').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('uclave').value });
    aviso(error ? errorTexto(error) : 'Contraseña cambiada.'); if (!error) $('fclave').reset();
  };
  const ua = $('ualertas');
  if (ua) ua.onclick = async e => {
    const b = e.target.closest('[data-borrar]'); if (!b) return;
    const { error } = await sb.from('alertas').delete().eq('id', b.dataset.borrar);
    aviso(error ? errorTexto(error) : 'Alerta borrada.'); vistaCuenta();
  };
  $('udescargar').onclick = async () => {
    const [an, me, rec, al2] = await Promise.all([
      sb.from('anuncios').select('*, fotos(ruta,orden)').eq('user_id', usuario.id),
      sb.from('mensajes').select('*').eq('remitente_id', usuario.id),
      sb.from('mensajes').select('*').neq('remitente_id', usuario.id),
      sb.from('alertas').select('*'),
    ]);
    const datos = { exportado: new Date().toISOString(), cuenta: { email: usuario.email, creada: usuario.created_at }, perfil, anuncios: an.data, mensajes_enviados: me.data, mensajes_recibidos: rec.data, alertas: al2.data };
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
    const enl = document.createElement('a'); enl.href = url; enl.download = 'mis-datos-truckea.json'; enl.click(); URL.revokeObjectURL(url);
  };
  $('ubaja').onclick = async () => {
    if ($('uconf').value.trim() !== 'BORRAR') { aviso('Escribe BORRAR para confirmar.'); return; }
    $('ubaja').disabled = true;
    const { data, error } = await sb.functions.invoke('borrar-cuenta', { body: { confirmacion: 'BORRAR' } });
    if (error || !data || !data.ok) { $('ubaja').disabled = false; aviso((data && data.error) || 'No se ha podido borrar la cuenta. Escríbenos a info@truckea.es'); return; }
    await sb.auth.signOut();
    vista.innerHTML = '<section class="seccion"><div class="wrap"><h1>Cuenta borrada</h1><p class="sub">Hemos borrado tu cuenta y todos tus datos. Gracias por usar Truckea.</p><a class="btn" style="display:inline-flex;align-items:center" href="/#">Ir a la portada</a></div></section>';
  };
}

/* ---------------- Moderación (solo administrador) ---------------- */
const MOTIVOS = ['Fotos inapropiadas o con personas', 'Posible estafa', 'Datos o precio falsos', 'No es un vehículo industrial', 'Anuncio duplicado', 'Otro'];
function moderar(accion, a, despues) {
  if (accion === 'restaurar') {
    sb.rpc('admin_restaurar', { p_anuncio: a.id }).then(({ error }) => { aviso(error ? error.message : 'Anuncio publicado de nuevo.'); despues(); });
    return;
  }
  const bloq = accion === 'bloquear';
  $('dlgBody').innerHTML = `<form class="form estrecho" id="mform" style="max-width:none">
    <h2 style="font-size:26px">${bloq ? 'Bloquear al vendedor' : 'Retirar anuncio'}</h2>
    <p style="margin:0;color:var(--mute)">${bloq ? 'Se retiran todos sus anuncios, no podrá entrar en la web y le llegará un email con el motivo.' : `${esc(a.marca)} ${esc(a.modelo)}. Al vendedor le llegará un email con el motivo.`}</p>
    <label>Motivo<select id="mtipo">${opts(MOTIVOS)}</select></label>
    <label>Explicación para el vendedor<textarea id="mtexto" rows="3" maxlength="1000" placeholder="Ej.: las fotos muestran personas reconocibles"></textarea></label>
    <div style="display:flex;gap:8px"><button class="btn" type="submit">${bloq ? 'Bloquear' : 'Retirar'}</button><button class="btn alt" type="button" id="mcerrar">Cancelar</button></div>
    <div id="mres"></div></form>`;
  $('dlg').showModal();
  $('mcerrar').onclick = () => $('dlg').close();
  $('mform').onsubmit = async e => {
    e.preventDefault();
    const motivo = $('mtipo').value + ($('mtexto').value.trim() ? '. ' + $('mtexto').value.trim() : '');
    const { error } = bloq
      ? await sb.rpc('admin_bloquear', { p_usuario: a.user_id, p_bloquear: true, p_motivo: motivo })
      : await sb.rpc('admin_retirar', { p_anuncio: a.id, p_motivo: motivo });
    if (error) { $('mres').innerHTML = `<p class="error">${esc(error.message)}</p>`; return; }
    $('dlg').close(); aviso(bloq ? 'Vendedor bloqueado y anuncios retirados.' : 'Anuncio retirado. Se ha avisado al vendedor.'); despues();
  };
}

async function vistaAdmin() {
  if (!requiereSesion()) return;
  if (!perfil || !perfil.es_admin) { vista.innerHTML = '<section class="seccion"><div class="wrap"><h1>Sin acceso</h1></div></section>'; return; }
  const [den, rev, ult] = await Promise.all([
    sb.from('denuncias').select('id,anuncio_id,motivo,email,denunciante_id,creado_en,anuncios(id,user_id,marca,modelo,estado,fotos(ruta,orden))').eq('estado', 'pendiente').order('creado_en', { ascending: false }).limit(100),
    sb.from('anuncios').select('id,user_id,marca,modelo,estado,retirado_motivo,categoria,carroceria,fotos(ruta,orden)').in('estado', ['revision', 'retirado']).order('actualizado_en', { ascending: false }).limit(50),
    sb.from('anuncios').select('id,user_id,marca,modelo,estado,precio,provincia,creado_en,categoria,carroceria,fotos(ruta,orden)').order('creado_en', { ascending: false }).limit(60),
  ]);
  const { data: bj } = await sb.from('bajas').select('motivo').gte('creado_en', new Date(Date.now() - 30 * 864e5).toISOString());
  const cuenta = k => (bj || []).filter(x => x.motivo === k).length;
  const resumenBajas = `<h2>Anuncios quitados (últimos 30 días)</h2><div class="stats">
    <div><b>${cuenta('vendido_truckea')}</b><span>vendidos gracias a Truckea</span></div>
    <div><b>${cuenta('vendido_otro')}</b><span>vendidos por otro medio</span></div>
    <div><b>${cuenta('no_vender')}</b><span>ya no lo venden</span></div>
    <div><b>${cuenta('otro')}</b><span>otro motivo</span></div></div>`;
  const { data: cc } = await sb.rpc('admin_como_conocio');
  const { data: vw } = await sb.rpc('admin_visitas_web', { p_dias: 14 });
  const fechaCorta = d => new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const resumenVisitas = `<h2>Visitas a la web (últimos 14 días)</h2>
    ${(vw || []).length ? `<div class="tabla-visitas"><table><thead><tr><th>Día</th><th>Personas</th><th>Visitas</th></tr></thead><tbody>
    ${vw.map(v => `<tr><td>${fechaCorta(v.dia)}</td><td><b>${v.visitantes}</b></td><td>${v.visitas}</td></tr>`).join('')}</tbody></table></div>
    <p class="sub" style="margin-top:6px">Personas: cada navegador cuenta una vez al día. Visitas: cada vez que alguien abre la web.</p>` : '<p class="sub">Todavía no hay visitas contadas.</p>'}`;
  const ORIGENES = { google: 'Google', facebook: 'Facebook', tiktok: 'TikTok', instagram: 'Instagram', whatsapp: 'WhatsApp', conocido: 'Un conocido', cartel: 'Un cartel', otro: 'Otro', sin_respuesta: 'Sin respuesta' };
  const resumenOrigen = `<h2>¿Cómo nos conocieron? (usuarios registrados)</h2><div class="stats">
    ${(cc || []).map(r => `<div><b>${r.usuarios}</b><span>${esc(ORIGENES[r.origen] || r.origen)}${r.ultimos_30_dias ? ` · ${r.ultimos_30_dias} este mes` : ''}</span></div>`).join('') || '<p class="sub">Todavía no hay respuestas.</p>'}</div>`;
  const err = den.error || rev.error || ult.error;
  if (err) { vista.innerHTML = `<section class="seccion"><div class="wrap"><p class="error">${esc(err.message)}</p></div></section>`; return; }
  const todos = new Map();
  [...(rev.data || []), ...(ult.data || []), ...(den.data || []).map(d => d.anuncios).filter(Boolean)].forEach(a => todos.set(a.id, a));
  const miniFotos = a => (a.fotos || []).slice().sort((x, y) => x.orden - y.orden).map(f => `<a href="${esc(fotoURL(f.ruta))}" target="_blank" rel="noopener"><img src="${esc(fotoURL(f.ruta))}" alt="" loading="lazy"></a>`).join('') || '<span style="color:var(--mute);font-size:13px">Sin fotos</span>';
  const botones = a => `<a class="btn alt" style="display:inline-flex;align-items:center" href="/anuncio/${a.id}" target="_blank" rel="noopener">Ver</a>
    ${a.estado === 'retirado' || a.estado === 'revision' ? `<button class="btn alt" data-mod="restaurar" data-id="${a.id}">Volver a publicar</button>` : ''}
    ${a.estado !== 'retirado' ? `<button class="btn alt" data-mod="retirar" data-id="${a.id}">Retirar</button>` : ''}
    <button class="btn alt" data-mod="bloquear" data-id="${a.id}">Bloquear vendedor</button>`;
  const fecha = t => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  vista.innerHTML = `<section class="seccion"><div class="wrap admin">
    <h1>Panel de administrador</h1>
    <p class="sub">Solo lo ves tú. Al retirar un anuncio o bloquear a alguien, le llega un email con el motivo.</p>
    ${resumenVisitas}
    ${resumenOrigen}
    ${resumenBajas}
    <h2>Denuncias pendientes (${den.data.length})</h2>
    ${den.data.length ? den.data.map(d => { const a = d.anuncios; return `<div class="admfila">
      <div><b>${a ? esc(a.marca + ' ' + a.modelo) : 'Anuncio borrado'}</b> <span class="estado ${a ? esc(a.estado) : ''}">${a ? (a.estado === 'revision' ? 'oculto' : esc(a.estado)) : ''}</span>
        <div class="motivo">${esc(d.motivo)}</div>
        <div style="font-size:12px;color:var(--mute)">${fecha(d.creado_en)} · ${d.denunciante_id ? 'usuario registrado' : 'anónimo'}${d.email ? ' · ' + esc(d.email) : ''}</div>
        ${a ? `<div class="minis">${miniFotos(a)}</div>` : ''}</div>
      <div class="acciones">${a ? botones(a) : ''}<button class="btn alt" data-desc="${d.id}">Descartar denuncia</button></div></div>`; }).join('') : '<p style="color:var(--mute)">No hay denuncias pendientes.</p>'}
    <h2>Ocultos y retirados</h2>
    ${rev.data.length ? rev.data.map(a => `<div class="admfila"><div><b>${esc(a.marca + ' ' + a.modelo)}</b> <span class="estado ${esc(a.estado)}">${a.estado === 'revision' ? 'oculto por denuncias' : 'retirado'}</span>
      ${a.retirado_motivo ? `<div class="motivo">${esc(a.retirado_motivo)}</div>` : ''}<div class="minis">${miniFotos(a)}</div></div><div class="acciones">${botones(a)}</div></div>`).join('') : '<p style="color:var(--mute)">Ninguno.</p>'}
    <h2>Últimos anuncios publicados</h2>
    ${ult.data.map(a => `<div class="admfila"><div><b>${esc(a.marca + ' ' + a.modelo)}</b> <span class="estado ${esc(a.estado)}">${esc(a.estado)}</span>
      <div style="font-size:12px;color:var(--mute)">${fecha(a.creado_en)} · ${eur(a.precio)} · ${esc(a.provincia)}</div><div class="minis">${miniFotos(a)}</div></div><div class="acciones">${botones(a)}</div></div>`).join('')}
  </div></section>`;
  vista.querySelectorAll('[data-mod]').forEach(b => { b.onclick = () => moderar(b.dataset.mod, todos.get(b.dataset.id), vistaAdmin); });
  vista.querySelectorAll('[data-desc]').forEach(b => { b.onclick = async () => {
    const { error } = await sb.rpc('admin_descartar_denuncia', { p_id: b.dataset.desc });
    aviso(error ? error.message : 'Denuncia descartada.'); vistaAdmin(); pintarMenu();
  }; });
}

function abrirDenuncia(anuncioId) {
  $('dlgBody').innerHTML = `<form class="form estrecho" id="dform" style="max-width:none">
    <h2 style="font-size:28px">Denunciar anuncio</h2>
    <label>¿Qué pasa?<select id="dtipo">${opts(['Fotos inapropiadas o con personas', 'Posible estafa', 'Datos o precio falsos', 'Vehículo robado o con cargas', 'No es un vehículo industrial', 'Anuncio duplicado', 'Otro'])}</select></label>
    <label>Explícalo <small>(opcional)</small><textarea id="dmotivo" rows="3" maxlength="1900" placeholder="Cualquier detalle que nos ayude a revisarlo"></textarea></label>
    <label>Tu email <small>(opcional, para avisarte de lo que decidamos)</small><input id="demail" type="email" maxlength="200"></label>
    <div style="display:flex;gap:8px"><button class="btn" type="submit">Enviar denuncia</button><button class="btn alt" type="button" id="dcerrar">Cancelar</button></div>
    <div id="dres"></div></form>`;
  $('dlg').showModal();
  $('dcerrar').onclick = () => $('dlg').close();
  $('dform').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.from('denuncias').insert({ anuncio_id: anuncioId, motivo: ($('dtipo').value + ($('dmotivo').value.trim() ? ': ' + $('dmotivo').value.trim() : '')), email: $('demail').value.trim() || null });
    if (error && /duplicate|unique/i.test(error.message)) { $('dlg').close(); aviso('Ya habías denunciado este anuncio. Lo estamos revisando.'); return; }
    if (error) { $('dres').innerHTML = `<p class="error">${esc(errorTexto(error))}</p>`; return; }
    $('dlg').close(); aviso('Gracias. Revisaremos el anuncio lo antes posible.');
  };
}

/* ---------------- Publicar / editar ---------------- */
function redimensionar(file) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const max = 1600, k = Math.min(1, max / Math.max(im.width, im.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cv.toBlob(b => b ? ok(b) : mal(new Error('No se pudo procesar la foto')), 'image/jpeg', 0.82);
    };
    im.onerror = () => { URL.revokeObjectURL(url); mal(new Error('Formato de foto no válido')); };
    im.src = url;
  });
}

async function vistaPublicar(editId) {
  if (!requiereSesion()) return;
  let a = null, fotosExist = [];
  if (editId) {
    const r = await sb.from('anuncios').select('*, fotos(id,ruta,orden)').eq('id', editId).eq('user_id', usuario.id).maybeSingle();
    if (!r.data) { vista.innerHTML = '<section class="seccion"><div class="wrap"><h1>No encontramos ese anuncio</h1></div></section>'; return; }
    a = r.data; fotosExist = (a.fotos || []).sort((x, y) => x.orden - y.orden);
  }
  const maxF = perfil && perfil.plan === 'profesional' ? C.maxFotosPro : C.maxFotos;
  let nuevas = []; // {blob, url}
  let borrar = [];
  vista.innerHTML = `<section class="seccion"><div class="wrap">
    <h1>${a ? 'Editar anuncio' : 'Publicar anuncio'}</h1>
    <p class="sub">${a ? 'Cambia lo que necesites y guarda.' : `Gratis para particulares, con hasta ${maxF} fotos. Tu anuncio estará activo 90 días y podrás renovarlo.`}</p>
    <form class="form" id="pform">
      <label>Categoría<select id="pc" required>${catKeys.map(k => `<option value="${k}">${esc(CATS[k].s)}</option>`).join('')}</select></label>
      <label>Marca<select id="pm" required></select></label>
      <label>Modelo<select id="pmo" required></select></label>
      <label id="pmOL" hidden>¿Qué marca es?<input id="pmO" maxlength="40" placeholder="Escribe la marca"></label>
      <label id="pmoOL" hidden>¿Qué modelo es?<input id="pmoO" maxlength="60" placeholder="Escribe el modelo"></label>
      <label id="pbL">Carrocería<select id="pb" required></select></label>
      <label>Año<input id="py" type="number" min="1950" max="${new Date().getFullYear() + 1}" required placeholder="2019"></label>
      <label id="pkmL">Kilómetros<input id="pkm" type="number" min="0" step="1000" placeholder="350000"></label>
      <label>Precio (€)<input id="pp" type="number" min="0" step="100" required placeholder="45000"></label>
      <label>Provincia<select id="ppr" required>${opts(PROV, 'Elige provincia')}</select></label>
      <label id="pfL">Combustible<select id="pf"><option value="">—</option><option>Diésel</option><option>GNL</option><option>Eléctrico</option><option>Gasolina</option></select></label>
      <label>Teléfono de contacto <small>(opcional, se mostrará en el anuncio)</small><input id="ptel" type="tel" maxlength="20" placeholder="600 000 000" autocomplete="tel"></label>
      <label class="full">Descripción<textarea id="pd" rows="5" maxlength="4000" placeholder="Estado, equipamiento, ITV, revisiones, neumáticos…"></textarea></label>
      <div class="full"><b>Fotos</b> <small id="fcount"></small><div class="fotos" id="fotos" style="margin-top:8px"></div></div>
      <div class="full" id="pres"></div>
      <div class="full" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="submit" id="pguardar">${a ? 'Guardar cambios' : 'Publicar anuncio'}</button>${a ? `<a class="btn alt" style="display:inline-flex;align-items:center" href="/#mis-anuncios">Cancelar</a>` : ''}</div>
      <p class="full" style="margin:0;font-size:13px;color:var(--mute)">Al publicar aceptas las <a href="/legal/condiciones.html">condiciones de uso</a>.</p>
    </form></div></section>`;

  const cascada = nivel => {
    const c = $('pc').value, br = BRANDS[c];
    if (nivel < 1) {
      $('pm').innerHTML = opts(Object.keys(br).sort((x, y) => x.localeCompare(y, 'es')), 'Elige marca') + '<option value="__otra">Otra marca…</option>';
      $('pb').innerHTML = opts(CATS[c].bodies, 'Elige');
      $('pbL').firstChild.textContent = CATS[c].t;
      $('pkmL').hidden = c === 'remolque'; $('pfL').hidden = c === 'remolque';
    }
    const m = $('pm').value, otra = m === '__otra';
    $('pmo').innerHTML = otra ? '<option value="__otro">Otro modelo…</option>'
      : opts(m ? (br[m] || []) : [], m ? 'Elige modelo' : 'Elige antes la marca') + (m ? '<option value="__otro">Otro modelo…</option>' : '');
    otroModelo();
  };
  const otroModelo = () => {
    const otra = $('pm').value === '__otra', otro = $('pmo').value === '__otro';
    $('pmOL').hidden = !otra; $('pmO').required = otra;
    $('pmoOL').hidden = !otro; $('pmoO').required = otro;
  };
  $('pmo').onchange = otroModelo;
  $('pc').onchange = () => cascada(0);
  $('pm').onchange = () => cascada(1);
  if (a) {
    $('pc').value = a.categoria; cascada(0);
    if (![...$('pm').options].some(o => o.value === a.marca)) $('pm').insertAdjacentHTML('beforeend', `<option>${esc(a.marca)}</option>`);
    $('pm').value = a.marca; cascada(1);
    if (![...$('pmo').options].some(o => o.value === a.modelo)) $('pmo').insertAdjacentHTML('beforeend', `<option>${esc(a.modelo)}</option>`);
    $('pmo').value = a.modelo;
    if (a.carroceria && ![...$('pb').options].some(o => o.value === a.carroceria)) $('pb').insertAdjacentHTML('beforeend', `<option>${esc(a.carroceria)}</option>`);
    $('pb').value = a.carroceria;
    $('py').value = a.anio ?? ''; $('pkm').value = a.km ?? ''; $('pp').value = a.precio; $('ppr').value = a.provincia;
    $('pf').value = a.combustible ?? ''; $('ptel').value = a.telefono ?? ''; $('pd').value = a.descripcion ?? '';
  } else {
    cascada(0);
    if (perfil && perfil.provincia) $('ppr').value = perfil.provincia;
  }

  const pintarFotos = () => {
    const quedan = fotosExist.filter(f => !borrar.includes(f.id));
    const total = quedan.length + nuevas.length;
    $('fcount').textContent = `(${total} de ${maxF}; la primera es la principal)`;
    $('fotos').innerHTML = quedan.map((f, i) => `<figure><img src="${esc(fotoURL(f.ruta))}" alt="">${i === 0 ? '<span class="principal">Principal</span>' : ''}<button type="button" data-e="${f.id}" aria-label="Quitar foto">✕</button></figure>`).join('')
      + nuevas.map((f, i) => `<figure><img src="${f.url}" alt="">${quedan.length === 0 && i === 0 ? '<span class="principal">Principal</span>' : ''}<button type="button" data-n="${i}" aria-label="Quitar foto">✕</button></figure>`).join('')
      + (total < maxF ? `<label class="subir">+ Añadir fotos<input type="file" id="pfile" accept="image/jpeg,image/png,image/webp" multiple></label>` : '');
    const inp = $('pfile');
    if (inp) inp.onchange = async () => {
      const libres = maxF - (fotosExist.filter(f => !borrar.includes(f.id)).length + nuevas.length);
      const files = [...inp.files].slice(0, libres);
      if (inp.files.length > libres) aviso(`Solo caben ${maxF} fotos por anuncio.`);
      for (const file of files) {
        try { const blob = await redimensionar(file); nuevas.push({ blob, url: URL.createObjectURL(blob) }); }
        catch (err) { aviso(err.message); }
      }
      pintarFotos();
    };
  };
  $('fotos').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.e) borrar.push(b.dataset.e);
    if (b.dataset.n) { URL.revokeObjectURL(nuevas[+b.dataset.n].url); nuevas.splice(+b.dataset.n, 1); }
    pintarFotos();
  };
  pintarFotos();

  $('pform').onsubmit = async e => {
    e.preventDefault();
    const c = $('pc').value;
    const datos = {
      categoria: c, marca: $('pm').value === '__otra' ? $('pmO').value.trim() : $('pm').value, modelo: $('pmo').value === '__otro' ? $('pmoO').value.trim() : $('pmo').value, carroceria: $('pb').value,
      anio: +$('py').value || null, km: c === 'remolque' || $('pkm').value === '' ? null : +$('pkm').value,
      precio: +$('pp').value, provincia: $('ppr').value, combustible: c === 'remolque' ? null : ($('pf').value || null),
      telefono: $('ptel').value.trim() || null, descripcion: $('pd').value.trim()
    };
    const btn = $('pguardar'); btn.disabled = true; btn.textContent = 'Guardando…'; $('pres').innerHTML = '';
    try {
      let anuncioId = a && a.id;
      if (a) {
        const { error } = await sb.from('anuncios').update(datos).eq('id', a.id); if (error) throw error;
      } else {
        const { data, error } = await sb.from('anuncios').insert({ ...datos, user_id: usuario.id }).select('id').single(); if (error) throw error;
        anuncioId = data.id;
      }
      for (const fid of borrar) {
        const f = fotosExist.find(x => x.id === fid);
        await sb.from('fotos').delete().eq('id', fid);
        if (f) await sb.storage.from('fotos').remove([f.ruta]);
      }
      let orden = fotosExist.filter(f => !borrar.includes(f.id)).length;
      for (const [i, f] of nuevas.entries()) {
        btn.textContent = `Subiendo foto ${i + 1} de ${nuevas.length}…`;
        const ruta = `${usuario.id}/${anuncioId}/${Date.now()}-${i}.jpg`;
        const up = await sb.storage.from('fotos').upload(ruta, f.blob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        const ins = await sb.from('fotos').insert({ anuncio_id: anuncioId, ruta, orden: orden++ });
        if (ins.error) { await sb.storage.from('fotos').remove([ruta]); throw ins.error; }
      }
      aviso(a ? 'Cambios guardados.' : '¡Anuncio publicado!');
      location.href = '/anuncio/' + anuncioId;
    } catch (err) {
      $('pres').innerHTML = `<p class="error">${esc(errorTexto(err))}</p>`;
      btn.disabled = false; btn.textContent = a ? 'Guardar cambios' : 'Publicar anuncio';
    }
  };
}

/* ---------------- Mis anuncios ---------------- */
async function vistaMisAnuncios() {
  if (!requiereSesion()) return;
  const [{ data, error }, { data: fv }] = await Promise.all([
    sb.from('anuncios').select('*, fotos(ruta,orden)').eq('user_id', usuario.id).order('creado_en', { ascending: false }),
    sb.rpc('favoritos_de_mis_anuncios'),
  ]);
  const nFav = new Map((fv || []).map(x => [x.anuncio_id, x.total]));
  if (error) { vista.innerHTML = `<section class="seccion"><div class="wrap"><p class="error">${esc(error.message)}</p></div></section>`; return; }
  const caducado = a => new Date(a.expira_en) <= new Date();
  const proxSubida = a => a.subido_gratis_en ? new Date(new Date(a.subido_gratis_en).getTime() + 864e5) : null;
  const subirBtn = a => { const p = proxSubida(a);
    return p && p > new Date()
      ? `<button class="btn alt" disabled title="Podrás volver a subirlo el ${p.toLocaleString('es-ES', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}">Subir (de nuevo ${p.toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit' })})</button>`
      : `<button class="btn" data-acc="subir" data-id="${a.id}">Subir al primer puesto</button>`; };
  vista.innerHTML = `<section class="seccion"><div class="wrap">
    <h1>Mis anuncios</h1>
    <p class="sub">${data.length ? `Tienes ${data.length} ${data.length === 1 ? 'anuncio' : 'anuncios'}. Puedes subir cada anuncio al primer puesto gratis una vez cada 24 horas.` : 'Todavía no has publicado ningún anuncio.'}</p>
    <div class="lista" id="lista">${data.map(a => `
      <div class="fila">
        <a href="/anuncio/${a.id}">${img(a, a.fotos)}</a>
        <div>
          <h3>${esc(a.marca)} ${esc(a.modelo)}</h3>
          <div class="meta" style="color:var(--mute);font-size:14px">${eur(a.precio)} · ${esc(a.provincia)} · 👁 ${Number(a.visitas || 0).toLocaleString('es-ES')} visitas · ♥ ${nFav.get(a.id) || 0} en favoritos</div>
          <span class="estado ${caducado(a) && a.estado === 'activo' ? 'pausado' : esc(a.estado)}">${caducado(a) && a.estado === 'activo' ? 'caducado' : a.estado === 'revision' ? 'en revisión' : esc(a.estado)}</span>
          ${destacado(a) ? '<span class="estado" style="background:var(--yel)">destacado</span>' : ''}
          <span style="font-size:13px;color:var(--mute)"> · ${caducado(a) ? 'caducó' : 'caduca'} el ${new Date(a.expira_en).toLocaleDateString('es-ES')}</span>
        </div>
        <div class="acciones">
          ${a.estado === 'retirado' ? `<span style="font-size:13px;color:var(--mute)">Retirado: ${esc(a.retirado_motivo || 'incumplir las condiciones de uso')}. Si crees que es un error, escribe a info@truckea.es.</span>` : a.estado === 'revision' ? '<span style="font-size:13px;color:var(--mute)">Oculto mientras revisamos unas denuncias. Te avisaremos por email.</span>' : `
          <a class="btn alt" style="display:inline-flex;align-items:center" href="/#editar/${a.id}">Editar</a>
          ${a.estado === 'activo' && !caducado(a) ? subirBtn(a) : ''}
          ${a.estado === 'activo' && !caducado(a) ? `<button class="btn alt" data-acc="pausar" data-id="${a.id}">Pausar</button>` : ''}
          ${a.estado === 'pausado' ? `<button class="btn alt" data-acc="activar" data-id="${a.id}">Activar</button>` : ''}
          ${caducado(a) || a.estado === 'activo' ? `<button class="btn alt" data-acc="renovar" data-id="${a.id}">Renovar 90 días</button>` : ''}
          `}
          <button class="btn alt" data-acc="quitar" data-id="${a.id}">${a.estado === 'vendido' ? 'Borrar' : 'Quitar anuncio'}</button>
        </div>
      </div>`).join('')}</div>
    <p style="margin-top:20px"><a class="btn" style="display:inline-flex;align-items:center" href="/#publicar">Publicar otro anuncio</a></p>
  </div></section>`;
  $('lista').onclick = async e => {
    const b = e.target.closest('button[data-acc]'); if (!b) return;
    const id = b.dataset.id, acc = b.dataset.acc, a = data.find(x => x.id === id);
    if (acc === 'quitar') { cuestionarioBaja(a); return; }
    if (acc === 'borrar') {
      $('dlgBody').innerHTML = `<div class="form estrecho" style="max-width:none"><h2 style="font-size:28px">¿Borrar este anuncio?</h2><p style="margin:0">Se borrarán el anuncio de ${esc(a.marca)} ${esc(a.modelo)} y sus fotos. No se puede deshacer.</p><div style="display:flex;gap:8px"><button class="btn" id="sib">Sí, borrar</button><button class="btn alt" id="nob">Cancelar</button></div></div>`;
      $('dlg').showModal();
      $('nob').onclick = () => $('dlg').close();
      $('sib').onclick = async () => {
        const rutas = (a.fotos || []).map(f => f.ruta);
        const { error } = await sb.from('anuncios').delete().eq('id', id);
        if (!error && rutas.length) await sb.storage.from('fotos').remove(rutas);
        $('dlg').close(); aviso(error ? errorTexto(error) : 'Anuncio borrado.'); vistaMisAnuncios();
      };
      return;
    }
    if (acc === 'subir') {
      b.disabled = true;
      const { error } = await sb.rpc('subir_anuncio', { p_id: id });
      aviso(error ? error.message : 'Anuncio subido al primer puesto. Podrás volver a subirlo dentro de 24 horas.');
      vistaMisAnuncios(); return;
    }
    const cambio = { pausar: { estado: 'pausado' }, activar: { estado: 'activo' }, vendido: { estado: 'vendido' },
      renovar: { estado: 'activo', expira_en: new Date(Date.now() + 90 * 864e5).toISOString() } }[acc];
    const { error } = await sb.from('anuncios').update(cambio).eq('id', id);
    aviso(error ? errorTexto(error) : { pausar: 'Anuncio pausado.', activar: 'Anuncio activado.', vendido: '¡Enhorabuena por la venta!', renovar: 'Anuncio renovado 90 días.' }[acc]);
    vistaMisAnuncios();
  };
}

/* ---------------- Quitar un anuncio (cuestionario) ---------------- */
function cuestionarioBaja(a) {
  const yaVendido = a.estado === 'vendido';
  const op = [['vendido_truckea', 'Lo he vendido gracias a Truckea 🎉'], ['vendido_otro', 'Lo he vendido por otro medio'], ['no_vender', 'Ya no lo quiero vender'], ['otro', 'Otro motivo']];
  $('dlgBody').innerHTML = `<form class="form estrecho" id="qform" style="max-width:none">
    <h2 style="font-size:26px">${yaVendido ? 'Borrar el anuncio' : 'Quitar el anuncio'}</h2>
    <p style="margin:0;color:var(--mute)">${esc(a.marca)} ${esc(a.modelo)} · ${eur(a.precio)}</p>
    ${yaVendido ? '<input type="hidden" name="m" value="vendido_otro">' : `<fieldset style="border:0;padding:0;margin:0;display:grid;gap:8px"><legend style="font-weight:600;margin-bottom:6px">¿Por qué lo quitas?</legend>
      ${op.map(([v, t]) => `<label class="opcion"><input type="radio" name="m" value="${v}" required> ${t}</label>`).join('')}</fieldset>`}
    <label>¿Algo que nos quieras contar? <small>(opcional)</small><textarea id="qcom" rows="2" maxlength="500" placeholder="Nos ayuda a mejorar Truckea"></textarea></label>
    <p id="qnota" style="margin:0;font-size:14px;color:var(--mute)">${yaVendido ? 'Se borrarán el anuncio y sus fotos. No se puede deshacer.' : ''}</p>
    <div style="display:flex;gap:8px"><button class="btn" type="submit">${yaVendido ? 'Borrar' : 'Quitar anuncio'}</button><button class="btn alt" type="button" id="qno">Cancelar</button></div>
    <div id="qres"></div></form>`;
  $('dlg').showModal();
  $('qno').onclick = () => $('dlg').close();
  $('qform').onchange = () => {
    const v = ($('qform').querySelector('[name=m]:checked') || {}).value;
    if (!v || yaVendido) return;
    $('qnota').textContent = v.startsWith('vendido') ? 'El anuncio quedará como vendido y dejará de verse. Avisaremos a quien lo tenga en favoritos.' : 'Se borrarán el anuncio y sus fotos. No se puede deshacer. Si solo quieres ocultarlo un tiempo, usa «Pausar».';
  };
  $('qform').onsubmit = async e => {
    e.preventDefault();
    const m = ($('qform').querySelector('[name=m]:checked') || $('qform').querySelector('[name=m]')).value;
    const { data: hacer, error } = await sb.rpc('quitar_anuncio', { p_anuncio: a.id, p_motivo: m, p_comentario: $('qcom').value.trim() });
    if (error) { $('qres').innerHTML = `<p class="error">${esc(error.message)}</p>`; return; }
    if (hacer === 'borrar' || yaVendido) {
      const rutas = (a.fotos || []).map(f => f.ruta);
      const { error: e2 } = await sb.from('anuncios').delete().eq('id', a.id);
      if (!e2 && rutas.length) await sb.storage.from('fotos').remove(rutas);
      $('dlg').close(); aviso(e2 ? errorTexto(e2) : 'Anuncio borrado.');
    } else {
      $('dlg').close(); aviso(m === 'vendido_truckea' ? '¡Enhorabuena por la venta! Gracias por confiar en Truckea.' : '¡Enhorabuena por la venta!');
    }
    vistaMisAnuncios();
  };
}

/* ---------------- Mensajes (chat) ---------------- */
async function vistaMensajes() {
  if (!requiereSesion()) return;
  const [{ data: convs, error }, { data: pend }] = await Promise.all([
    sb.from('conversaciones').select('id,anuncio_id,comprador_id,vendedor_id,ultimo_en,ultimo_texto,anuncios(marca,modelo,categoria,carroceria,fotos(ruta,orden))').order('ultimo_en', { ascending: false }).limit(200),
    sb.from('mensajes').select('conversacion_id').eq('leido', false).neq('remitente_id', usuario.id).not('conversacion_id', 'is', null),
  ]);
  if (error) { vista.innerHTML = `<section class="seccion"><div class="wrap"><p class="error">${esc(error.message)}</p></div></section>`; return; }
  const noLeidos = new Map(); (pend || []).forEach(m => noLeidos.set(m.conversacion_id, (noLeidos.get(m.conversacion_id) || 0) + 1));
  const otros = [...new Set(convs.map(c => c.comprador_id === usuario.id ? c.vendedor_id : c.comprador_id))];
  const { data: pf } = otros.length ? await sb.from('perfiles').select('id,nombre,empresa,es_profesional').in('id', otros) : { data: [] };
  const nombre = new Map((pf || []).map(p => [p.id, p.es_profesional && p.empresa ? p.empresa : p.nombre || 'Usuario']));
  const cuando = t => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); };
  vista.innerHTML = `<section class="seccion"><div class="wrap" style="max-width:860px">
    <h1>Mensajes</h1>
    <p class="sub">${convs.length ? 'Tus conversaciones con compradores y vendedores.' : 'Aún no tienes conversaciones. Cuando escribas a un vendedor o alguien te escriba por un anuncio tuyo, aparecerán aquí.'}</p>
    <div class="convs">${convs.map(c => { const an = c.anuncios || {}; const soyV = c.vendedor_id === usuario.id; const n = noLeidos.get(c.id) || 0;
      return `<a class="conv${n ? ' nuevo' : ''}" href="/#chat/${c.id}">
        <span class="cfoto">${an.marca ? img(an, an.fotos) : ''}</span>
        <span class="cinfo"><b>${esc(nombre.get(soyV ? c.comprador_id : c.vendedor_id) || 'Usuario')}</b> <span class="crol">${soyV ? 'interesado en tu' : 'vendedor del'} ${esc((an.marca || '') + ' ' + (an.modelo || ''))}</span>
          <span class="cult">${esc(c.ultimo_texto || '')}</span></span>
        <span class="chora">${cuando(c.ultimo_en)}${n ? `<i>${n}</i>` : ''}</span></a>`; }).join('')}</div>
  </div></section>`;
}

let chatTimer = null;
async function vistaChat(id) {
  if (!requiereSesion()) return;
  clearInterval(chatTimer);
  const { data: c } = await sb.from('conversaciones').select('id,anuncio_id,comprador_id,vendedor_id,anuncios(id,marca,modelo,precio,estado,categoria,carroceria,fotos(ruta,orden))').eq('id', id).maybeSingle();
  if (!c) { vista.innerHTML = '<section class="seccion"><div class="wrap"><h1>Conversación no encontrada</h1><a href="/#mensajes">Volver a mensajes</a></div></section>'; return; }
  const soyV = c.vendedor_id === usuario.id, otro = soyV ? c.comprador_id : c.vendedor_id, an = c.anuncios || {};
  const { data: po } = await sb.from('perfiles').select('nombre,empresa,es_profesional').eq('id', otro).maybeSingle();
  const nomOtro = po ? (po.es_profesional && po.empresa ? po.empresa : po.nombre || 'Usuario') : 'Usuario';
  vista.innerHTML = `<section class="seccion"><div class="wrap chat">
    <p style="margin:0 0 10px"><a href="/#mensajes">← Todas las conversaciones</a></p>
    <div class="chead">${an.marca ? `<a class="cfoto" href="/anuncio/${an.id}">${img(an, an.fotos)}</a>` : ''}
      <div><b>${esc(nomOtro)}</b><br><span style="color:var(--mute);font-size:14px">${soyV ? 'Interesado en tu' : 'Vendedor del'} <a href="/anuncio/${an.id}">${esc((an.marca || '') + ' ' + (an.modelo || ''))}</a>${an.precio != null ? ' · ' + eur(an.precio) : ''}${an.estado && an.estado !== 'activo' ? ` · <span class="estado ${esc(an.estado)}">${esc(an.estado)}</span>` : ''}</span></div></div>
    <div class="burbujas" id="burbujas" aria-live="polite"></div>
    <form class="cenviar" id="cenviar"><textarea id="ctx" rows="2" maxlength="2000" placeholder="Escribe un mensaje…" required></textarea><button class="btn" type="submit">Enviar</button></form>
    <p style="font-size:13px;color:var(--mute);margin:8px 0 0">Consejo: no envíes dinero por adelantado sin ver el vehículo y su documentación.</p>
  </div></section>`;
  let ultimoN = -1;
  const pintar = async () => {
    const { data: ms } = await sb.from('mensajes').select('id,remitente_id,texto,contacto,creado_en,leido').eq('conversacion_id', id).order('creado_en').limit(500);
    if (!ms || ms.length === ultimoN) return;
    const abajo = $('burbujas').scrollHeight - $('burbujas').scrollTop - $('burbujas').clientHeight < 60 || ultimoN < 0;
    ultimoN = ms.length;
    $('burbujas').innerHTML = ms.map(m => { const mioM = m.remitente_id === usuario.id;
      return `<div class="burbuja${mioM ? ' mia' : ''}"><p>${esc(m.texto)}</p>${m.contacto ? `<p class="bcont">Contacto: ${esc(m.contacto)}</p>` : ''}<span>${new Date(m.creado_en).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${mioM && m.leido ? ' · leído' : ''}</span></div>`; }).join('');
    if (abajo) $('burbujas').scrollTop = $('burbujas').scrollHeight;
    if (ms.some(m => !m.leido && m.remitente_id !== usuario.id)) { await sb.rpc('marcar_leida', { p_conversacion: id }); pintarMenu(); }
  };
  await pintar();
  chatTimer = setInterval(() => { if (!location.hash.startsWith('#chat/' + id)) { clearInterval(chatTimer); return; } if (!document.hidden) pintar(); }, 8000);
  const enviar = async () => {
    const t = $('ctx').value.trim(); if (!t) return;
    const btn = $('cenviar').querySelector('button'); btn.disabled = true;
    const { data: r, error } = await sb.rpc('enviar_mensaje', { p_conversacion: id, p_texto: t });
    btn.disabled = false;
    if (error) { aviso(error.message); return; }
    $('ctx').value = ''; ultimoN = -2; await pintar(); $('burbujas').scrollTop = $('burbujas').scrollHeight;
    sb.functions.invoke('avisar-mensaje', { body: { mensaje_id: r.mensaje_id } }).catch(() => {});
  };
  $('cenviar').onsubmit = e => { e.preventDefault(); enviar(); };
  $('ctx').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !/Android|iPhone|iPad/i.test(navigator.userAgent)) { e.preventDefault(); enviar(); } };
}

/* ---------------- Acceso ---------------- */
function vistaEntrar(modo) {
  const reg = modo === 'registro';
  vista.innerHTML = `<section class="seccion"><div class="wrap">
    <h1>${reg ? 'Crear cuenta' : 'Entrar'}</h1>
    <p class="sub">${reg ? 'Gratis. Con tu cuenta publicas y gestionas tus anuncios.' : 'Entra para publicar y gestionar tus anuncios.'}</p>
    <form class="form estrecho" id="aform">
      ${reg ? '<label>Nombre o empresa<input id="anombre" required maxlength="80" autocomplete="name"></label>' : ''}
      <label>Email<input id="aemail" type="email" required autocomplete="email"></label>
      <label>Contraseña<input id="aclave" type="password" required minlength="8" autocomplete="${reg ? 'new-password' : 'current-password'}"></label>
      ${reg ? `<label>¿Cómo conociste Truckea?<select id="aorigen" required>
        <option value="">Elige una opción</option>
        <option value="google">Buscando en Google</option>
        <option value="facebook">Facebook</option>
        <option value="tiktok">TikTok</option>
        <option value="instagram">Instagram</option>
        <option value="whatsapp">Me lo pasaron por WhatsApp</option>
        <option value="otro">Otro</option>
      </select></label>` : ''}
      ${reg ? '<label style="display:flex;gap:8px;align-items:flex-start;font-weight:400"><input type="checkbox" id="acepto" required style="width:auto;min-height:auto;margin-top:4px"> <span>He leído y acepto las <a href="/legal/condiciones.html">condiciones de uso</a> y la <a href="/legal/privacidad.html">política de privacidad</a>.</span></label>' : ''}
      <div id="ares"></div>
      <button class="btn" type="submit">${reg ? 'Crear cuenta' : 'Entrar'}</button>
      <p style="margin:0">${reg ? '¿Ya tienes cuenta? <a href="/#entrar">Entra aquí</a>' : '¿No tienes cuenta? <a href="/#registro">Créala gratis</a> · <button type="button" class="link" id="olvido">He olvidado la contraseña</button>'}</p>
    </form></div></section>`;
  const res = $('ares');
  $('aform').onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    const email = $('aemail').value.trim(), password = $('aclave').value;
    if (reg) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { nombre: $('anombre').value.trim(), como_conocio: $('aorigen').value }, emailRedirectTo: location.origin + '/' } });
      btn.disabled = false;
      if (error) { res.innerHTML = `<p class="error">${esc(errorTexto(error))}</p>`; return; }
      if (!data.session) { res.innerHTML = `<p class="ok">Te hemos enviado un email a ${esc(email)}. Pulsa el enlace para confirmar tu cuenta y después entra.</p>`; return; }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      btn.disabled = false;
      if (error) { res.innerHTML = `<p class="error">${esc(errorTexto(error))}</p>`; return; }
    }
    const volver = sessionStorage.getItem('truckea-volver'); sessionStorage.removeItem('truckea-volver');
    location.hash = volver || '#mis-anuncios';
  };
  const olv = $('olvido');
  if (olv) olv.onclick = async () => {
    const email = $('aemail').value.trim();
    if (!email) { res.innerHTML = '<p class="error">Escribe primero tu email arriba.</p>'; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
    res.innerHTML = error ? `<p class="error">${esc(errorTexto(error))}</p>` : '<p class="ok">Si hay una cuenta con ese email, te llegará un enlace para poner una contraseña nueva.</p>';
  };
}

function vistaNuevaClave() {
  if (!usuario) {
    vista.innerHTML = `<section class="seccion"><div class="wrap"><h1>Enlace no válido</h1><p class="sub">Para cambiar la contraseña, abre el enlace del último correo de recuperación que te hayamos enviado. Si ha caducado, pide otro.</p><a class="btn" style="display:inline-flex;align-items:center" href="/#entrar">Ir a entrar</a></div></section>`;
    return;
  }
  vista.innerHTML = `<section class="seccion"><div class="wrap"><h1>Nueva contraseña</h1>
    <p class="sub">Elige la contraseña nueva para ${esc(usuario.email)}.</p>
    <form class="form estrecho" id="nform"><label>Contraseña nueva <small>(mínimo 8 caracteres)</small><input id="nclave" type="password" required minlength="8" autocomplete="new-password"></label><div id="nres"></div><button class="btn" type="submit">Guardar</button></form></div></section>`;
  $('nform').onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('nclave').value });
    if (error) { $('nres').innerHTML = `<p class="error">${esc(errorTexto(error))}</p>`; return; }
    aviso('Contraseña cambiada.'); location.hash = '#mis-anuncios';
  };
}

/* ---------------- Enrutado ---------------- */
async function router() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (/error_description=/.test(h)) {
    const caducado = /expired|invalid/i.test(h);
    history.replaceState(null, '', '/');
    $('hero').hidden = true;
    vista.innerHTML = `<section class="seccion"><div class="wrap"><h1>${caducado ? 'El enlace ha caducado' : 'El enlace no es válido'}</h1>
      <p class="sub">Los enlaces de los correos solo valen una vez y durante un tiempo limitado. Pide uno nuevo.</p>
      <a class="btn" style="display:inline-flex;align-items:center" href="/#entrar">Ir a entrar</a></div></section>`;
    return;
  }
  if (/access_token=/.test(h)) return; // lo gestiona Supabase al volver del email
  // Direcciones antiguas #anuncio/id → /anuncio/id
  const vieja = h.match(/^anuncio\/([0-9a-f-]{36})$/i);
  if (vieja) { location.replace('/anuncio/' + vieja[1]); return; }
  // Página de anuncio con dirección propia: /anuncio/id
  const pm = location.pathname.match(/^\/anuncio\/([0-9a-f-]{36})\/?$/i);
  if (pm && !h) { $('hero').hidden = true; window.scrollTo(0, 0); vista.innerHTML = '<p class="cargando">Cargando…</p>'; return vistaAnuncio(pm[1]); }
  if (location.pathname !== '/') { history.replaceState(null, '', '/' + location.hash); }
  const [ruta, id] = h.split('/');
  $('hero').hidden = true;
  document.title = 'Truckea · Compraventa de camiones, remolques, furgonetas y autocaravanas en España';
  window.scrollTo(0, 0);
  if (!ruta || catKeys.includes(ruta)) { if (catKeys.includes(ruta)) F.c = ruta; return vistaCatalogo(); }
  vista.innerHTML = '<p class="cargando">Cargando…</p>';
  if (ruta === 'anuncio' && id) return vistaAnuncio(id);
  if (ruta === 'publicar') return vistaPublicar();
  if (ruta === 'editar' && id) return vistaPublicar(id);
  if (ruta === 'mis-anuncios') return vistaMisAnuncios();
  if (ruta === 'mensajes') return vistaMensajes();
  if (ruta === 'admin') return vistaAdmin();
  if (ruta === 'cuenta') return vistaCuenta();
  if (ruta === 'favoritos') return vistaFavoritos();
  if (ruta === 'chat' && id) return vistaChat(id);
  if (ruta === 'entrar') return usuario ? (location.hash = '#mis-anuncios') : vistaEntrar('entrar');
  if (ruta === 'registro') return vistaEntrar('registro');
  if (ruta === 'nueva-clave') return vistaNuevaClave();
  vistaCatalogo();
}

async function cargarPerfil() {
  perfil = null;
  await cargarFavoritos();
  if (usuario) { const { data } = await sb.from('perfiles').select('id,nombre,provincia,es_profesional,empresa,logo_url,plan,plan_hasta,es_admin,bloqueado').eq('id', usuario.id).maybeSingle(); perfil = data; }
}

/* Portada: botones de categoría y buscador */
$('heroCats').innerHTML = catKeys.map(k => `<button type="button" data-c="${k}">${esc(CATS[k].n)}<small id="hc-${k}">&nbsp;</small></button>`).join('');
Promise.all(catKeys.map(k => sb.from('anuncios').select('id', { count: 'exact', head: true }).eq('estado', 'activo').gt('expira_en', ahoraISO()).eq('categoria', k)))
  .then(rs => rs.forEach((r, i) => { const n = r.count || 0; const el = $('hc-' + catKeys[i]); if (el) el.textContent = n === 1 ? '1 anuncio' : `${n.toLocaleString('es-ES')} anuncios`; }))
  .catch(() => {});
$('heroCats').onclick = e => { const b = e.target.closest('button'); if (!b) return; F.c = b.dataset.c; vistaCatalogo().then(() => $('catalogo').scrollIntoView({ behavior: 'smooth' })); };
$('heroForm').onsubmit = e => { e.preventDefault(); F.q = $('heroQ').value; if (location.hash && location.hash !== '#') location.hash = '#'; vistaCatalogo().then(() => $('catalogo').scrollIntoView({ behavior: 'smooth' })); };
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });

let iniciado = false;
sb.auth.onAuthStateChange(async (evento, sesion) => {
  usuario = sesion ? sesion.user : null;
  setTimeout(async () => {
    await cargarPerfil(); await pintarMenu();
    if (evento === 'PASSWORD_RECOVERY' || (sesion && /type=recovery/.test(hashInicial) && !iniciado)) {
      iniciado = true; history.replaceState(null, '', '/#nueva-clave'); router(); return;
    }
    if (!iniciado) { iniciado = true; if (/access_token=/.test(location.hash)) history.replaceState(null, '', '/'); router(); }
    else if (evento === 'SIGNED_OUT') router();
  }, 0);
});
addEventListener('hashchange', router);
})();

/* Felicitación de Año Nuevo: se quita sola después de Reyes */
{ const f = document.getElementById('fiesta'); if (f && Date.now() < Date.parse('2027-01-07T00:00:00+01:00')) f.hidden = false; }
