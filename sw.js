// Churrikos W&A: la app completa vive en el teléfono. Abre igual con internet, con poca señal o sin nada.
const CACHE = 'churrikos-v18.1';      // subir este número en CADA cambio de index.html
const FOTOS = 'churrikos-fotos-1';    // las fotos no se vuelven a bajar (si cambia una foto, ponerle otro nombre)
const ENCARGO = 'churrikos-encargo';  // ventas que faltan por subir; las deja index.html
const PAGINA = './index.html';
const FIJOS = /\/(letras\/[^/]+|logo\.jpg|icono-192\.png|icono\.svg|manifest\.json)$/;

// Solo la página es obligatoria para instalar; con poca señal lo demás se va guardando después, de a uno.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add(new Request(PAGINA, { cache: 'no-cache' }))).then(() => self.skipWaiting()));
});

// Lo que ya bajó la versión anterior se aprovecha. Solo se tocan las cajas de esta app: en la misma dirección hay otras.
self.addEventListener('activate', e => e.waitUntil((async () => {
  const fotos = await caches.open(FOTOS), app = await caches.open(CACHE);
  for (const k of await caches.keys()) {
    if (!k.startsWith('churrikos-') || [CACHE, FOTOS, ENCARGO].includes(k)) continue;
    const vieja = await caches.open(k);
    for (const req of await vieja.keys()) {
      const ruta = new URL(req.url).pathname, donde = ruta.includes('/fotos/') ? fotos : FIJOS.test(ruta) ? app : null;
      if (!donde || await donde.match(req.url, { ignoreVary: true })) continue;
      const r = await vieja.match(req); if (r && r.ok) await donde.put(req.url, r);
    }
    await caches.delete(k);
  }
  await self.clients.claim();
})()));

async function pedir(url, opc, tope) {   // con mala señal no se queda esperando para siempre
  const ct = new AbortController(), id = setTimeout(() => ct.abort(), tope);
  try { return await fetch(url, { ...opc, signal: ct.signal }); } finally { clearTimeout(id); }
}
async function delTelefono(url, nombre) {   // primero la copia del teléfono; si no está, se baja y se guarda
  const c = await caches.open(nombre), ya = await c.match(url, { ignoreVary: true }); if (ya) return ya;
  const r = await fetch(url); if (r.ok) await c.put(url, r.clone()).catch(() => {}); return r;
}
async function pagina(e) {   // la página abre al instante desde el teléfono y se pone al día por detrás, para la próxima vez
  const c = await caches.open(CACHE), ya = await c.match(PAGINA, { ignoreVary: true });
  const nueva = pedir(PAGINA, { cache: 'no-cache' }, ya ? 25000 : 90000).then(async r => { if (r.ok) await c.put(PAGINA, r.clone()); return r; });
  if (!ya) return nueva;
  e.waitUntil(nueva.catch(() => {}));
  return ya;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin !== location.origin) {   // las fotos que suben los dueños también se guardan; ventas y tasa van siempre a la red
    if (u.pathname.includes('/storage/v1/object/public/')) e.respondWith(delTelefono(u.href, FOTOS).catch(() => fetch(e.request)));
    return;
  }
  if (u.pathname.endsWith('/sw.js')) return;
  if (e.request.mode === 'navigate') return e.respondWith(pagina(e));
  e.respondWith(delTelefono(u.origin + u.pathname, u.pathname.includes('/fotos/') ? FOTOS : CACHE));
});

// Volvió el internet y la app está cerrada: el teléfono sube solo las ventas guardadas (el servidor nunca repite una).
self.addEventListener('sync', e => { if (e.tag === 'ventas') e.waitUntil(subirVentas()); });
async function subirVentas() {
  const c = await caches.open(ENCARGO), r = await c.match('ventas'); if (!r) return;
  const { url, key, pin, ventas } = await r.json();
  for (const v of ventas) {
    const x = await pedir(url, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_pin: pin, p_venta: v }) }, 30000);
    if (x.status >= 500) throw new Error('se intenta luego');
  }
  await c.delete('ventas');
}
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
