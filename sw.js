// Lo básico queda guardado al instalar. Los textos y páginas se guardan al abrirlos,
// o todos juntos con el botón "Guardar sin conexión" de cada número.
// Primero la red para la app y el índice, así un número nuevo aparece de inmediato;
// primero lo guardado para textos, páginas, portadas y letras.
const CACHE='haal-1',BASE=["./", "index.html", "hojear.js", "contador.js", "config.js", "manifest.webmanifest", "data/index.json", "data/logo.png", "img/icono-192.png", "fonts/fonts.css", "fonts/atkinsonhyperlegible-0.woff2", "fonts/atkinsonhyperlegible-1.woff2", "fonts/atkinsonhyperlegible-2.woff2", "fonts/atkinsonhyperlegible-3.woff2", "fonts/atkinsonhyperlegible-4.woff2", "fonts/atkinsonhyperlegible-5.woff2", "fonts/cardo-6.woff2", "fonts/cardo-7.woff2", "fonts/cardo-8.woff2", "fonts/cardo-9.woff2", "fonts/cardo-10.woff2", "fonts/cardo-11.woff2", "fonts/libertinusserif-12.woff2", "fonts/libertinusserif-13.woff2", "fonts/libertinusserif-14.woff2", "fonts/libertinusserif-15.woff2", "fonts/libertinusserif-16.woff2", "fonts/libertinusserif-17.woff2", "fonts/libertinusserif-18.woff2", "fonts/libertinusserif-19.woff2", "fonts/montserrat-20.woff2", "fonts/montserrat-21.woff2", "data/cover-1.webp", "data/cover-12.webp", "data/cover-13.webp", "data/cover-14.webp", "data/cover-15.webp", "data/cover-16.webp", "data/cover-17.webp", "data/cover-18.webp", "data/cover-19.webp", "data/cover-2.webp", "data/cover-20.webp", "data/cover-3.webp", "data/cover-4.webp", "data/cover-5.webp"];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:'no-cache'})))))});
// Textos corregidos después de publicarse: se borra la copia guardada para que se vuelva a bajar
const CORREGIDOS=['data/312.json','pages/312.json'];
self.addEventListener('activate',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await Promise.all(CORREGIDOS.map(u=>c.delete(u)));await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 const fijo=/\/(pages|fonts|img)\/|\/data\/(\d+\.json|cover|logo)/.test(u.pathname);
 e.respondWith((async()=>{const c=await caches.open(CACHE),g=await c.match(e.request,{ignoreSearch:true});if(fijo&&g)return g;
  // no-cache: pregunta siempre si hay una versión nueva, sin esperar los 10 minutos de GitHub Pages
  try{const r=await(fijo?fetch(e.request):fetch(e.request.url,{cache:'no-cache'}));if(r.ok)c.put(u.origin+u.pathname,r.clone()).catch(()=>{});return r}catch(x){if(g)return g;throw x}})())});
