// Página de un anuncio (/anuncio/id): es la web normal (index.html), pero ya con su dirección, su título y
// los datos del vehículo puestos, para que Google pueda leer cada anuncio por separado.
const fs = require('fs');
const path = require('path');
const SITIO = 'https://www.truckea.es';
const SB = 'https://rdbwvkzjivknmzadffua.supabase.co';
const CLAVE = 'sb_publishable_Yg1us1mOQsYQ6epIG-qj3g_alSWPQHP'; // pública, la misma que usa la web
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pagina = () => fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');

module.exports = async (req, res) => {
  const id = String((req.query && req.query.id) || '').trim().toLowerCase();
  let html = pagina().replace(/<link rel="canonical"[^>]*>\n?/, '').replace('id="hero"', 'id="hero" hidden');
  let estado = 200, cache = 'no-store', a = null, consultado = false;
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
    try {
      const r = await fetch(`${SB}/rest/v1/anuncios?id=eq.${id}&select=marca,modelo,carroceria,anio,km,combustible,precio,provincia,descripcion,fotos(ruta,orden)`, { headers: { apikey: CLAVE }, signal: AbortSignal.timeout(4000) });
      if (r.ok) { [a] = await r.json(); consultado = true; }
    } catch (e) { /* si falla, se envía la web normal y el anuncio lo carga el navegador */ }
  } else consultado = true;

  if (a) {
    const url = `${SITIO}/anuncio/${id}`;
    const nombre = `${a.marca} ${a.modelo}`;
    const precio = a.precio ? `${num(a.precio)} €` : 'Precio a consultar';
    const titulo = `${nombre}${a.anio ? ' ' + a.anio : ''} en venta${a.provincia ? ' en ' + a.provincia : ''} · Truckea`;
    const datos = [a.carroceria, a.anio, a.km != null ? num(a.km) + ' km' : null, a.combustible].filter(Boolean).join(' · ');
    const texto = String(a.descripcion || '').replace(/\s+/g, ' ').trim();
    const desc = `${nombre}${a.carroceria ? ` (${a.carroceria})` : ''}${a.precio ? ` por ${precio}` : ''}${a.provincia ? ' en ' + a.provincia : ''}. ${texto.slice(0, 120)}`.trim();
    const fotos = (a.fotos || []).sort((x, y) => x.orden - y.orden).map(f => `${SB}/storage/v1/object/public/fotos/${f.ruta.split('/').map(encodeURIComponent).join('/')}`);
    // Ficha para Google. Sin precio no se pone, porque Google la daría por incompleta.
    const ficha = a.precio ? {
      '@context': 'https://schema.org', '@type': ['Product', 'Vehicle'], name: nombre + (a.anio ? ' ' + a.anio : ''), description: texto.slice(0, 1000) || desc, url,
      brand: { '@type': 'Brand', name: a.marca }, model: a.modelo, ...(a.carroceria ? { bodyType: a.carroceria } : {}),
      ...(fotos.length ? { image: fotos } : {}), ...(a.anio ? { vehicleModelDate: String(a.anio) } : {}),
      ...(a.km != null ? { mileageFromOdometer: { '@type': 'QuantitativeValue', value: a.km, unitCode: 'KMT' } } : {}),
      offers: { '@type': 'Offer', url, price: a.precio, priceCurrency: 'EUR', availability: 'https://schema.org/InStock' },
    } : null;
    const cabeza = `<link rel="canonical" href="${url}">
${ficha ? `<script type="application/ld+json">${JSON.stringify(ficha).replace(/</g, '\\u003c')}</script>\n` : ''}</head>`;
    const cuerpo = `<main id="vista" tabindex="-1"><section class="seccion"><div class="wrap"><h1>${esc(nombre)}</h1><p>${esc(precio)}${a.provincia ? ' · ' + esc(a.provincia) : ''}</p><p>${esc(datos)}</p>${fotos.length ? `<img src="${esc(fotos[0])}" alt="${esc(nombre)}" style="max-width:100%;max-height:60vh">` : ''}<p style="white-space:pre-line">${esc(a.descripcion)}</p></div></section></main>`;
    // Con funciones, para que un «$» escrito en el anuncio no se interprete
    const meta = (h, prop, v) => h.replace(new RegExp(`<meta property="${prop}"[^>]*>`), () => `<meta property="${prop}" content="${esc(v)}">`);
    html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(titulo)}</title>`)
      .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(desc)}">`);
    html = meta(meta(meta(html, 'og:url', url), 'og:title', titulo), 'og:description', desc);
    if (fotos.length) html = meta(html, 'og:image', fotos[0]).replace(/<meta property="og:image:(width|height)"[^>]*>\n?/g, '');
    html = html.replace('</head>', () => cabeza).replace(/<main id="vista"[\s\S]*?<\/main>/, () => cuerpo);
    cache = 'public, max-age=0, s-maxage=60';
  } else if (consultado) {
    // Vendido, retirado o inexistente: Google lo quita; su dueño lo sigue viendo, porque lo carga el navegador
    estado = 404;
    html = html.replace('</head>', '<meta name="robots" content="noindex">\n</head>');
  }
  res.statusCode = estado;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.end(html);
};
