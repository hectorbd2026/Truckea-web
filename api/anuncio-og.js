// Vista previa de un anuncio para Facebook, WhatsApp, Telegram, etc.
// vercel.json manda aquí solo a los robots de vista previa; las personas ven la web normal.
const SB = 'https://rdbwvkzjivknmzadffua.supabase.co';
const CLAVE = 'sb_publishable_Yg1us1mOQsYQ6epIG-qj3g_alSWPQHP'; // pública, la misma que usa la web
const SITE = 'https://www.truckea.es';
const CAT = { camion: 'Camión', tractora: 'Cabeza tractora', remolque: 'Semirremolque', furgoneta: 'Furgoneta', camper: 'Autocaravana / camper' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n).toLocaleString('es-ES');

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '').trim();
  let title = 'Truckea · Compraventa de vehículos industriales';
  let desc = 'Camiones, remolques, furgonetas y campers en toda España. Publicar es gratis.';
  let img = `${SITE}/og-truckea.jpg`;
  let destino = `${SITE}/`;
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    destino = `${SITE}/anuncio/${id}`;
    try {
      const r = await fetch(`${SB}/rest/v1/anuncios?id=eq.${id}&estado=eq.activo&select=categoria,marca,modelo,carroceria,anio,km,precio,provincia,fotos(ruta,orden)`,
        { headers: { apikey: CLAVE } });
      const [a] = r.ok ? await r.json() : [];
      if (a) {
        title = `${a.marca} ${a.modelo} · ${a.precio ? num(a.precio) + ' €' : 'Precio a consultar'} · ${a.provincia}`;
        desc = [CAT[a.categoria] || a.categoria, a.carroceria, a.anio, a.km ? num(a.km) + ' km' : null].filter(Boolean).join(' · ')
          + '. Fotos y contacto con el vendedor en Truckea.';
        const f = (a.fotos || []).sort((x, y) => x.orden - y.orden)[0];
        if (f) img = `${SB}/storage/v1/object/public/fotos/${f.ruta.split('/').map(encodeURIComponent).join('/')}`;
      } else {
        title = 'Anuncio no disponible · Truckea';
        desc = 'Puede que se haya vendido o retirado. Mira otros vehículos en Truckea.';
      }
    } catch (e) { /* si falla, se queda la vista previa general */ }
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.end(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Truckea">
<meta property="og:locale" content="es_ES">
<meta property="og:url" content="${esc(destino)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(destino)}">
<meta http-equiv="refresh" content="0;url=${esc(destino)}">
</head><body><a href="${esc(destino)}">${esc(title)}</a></body></html>`);
};
