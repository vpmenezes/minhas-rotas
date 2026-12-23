/* Minhas Rotas: funciona sem internet. Troque VERSAO a cada atualização do app. */
const VERSAO = "mr-2026-12-23c";
const ARQUIVOS = ["./", "./index.html", "./app.js", "./manifest.webmanifest", "./fonts/nunito-latin.woff2",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* mostra o que está guardado na hora e, em segundo plano, busca a versão nova para a próxima vez */
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  const u = new URL(r.url);
  const nav = r.mode === "navigate" && (u.pathname.endsWith("/") || u.pathname.endsWith("/index.html"));
  e.respondWith(caches.open(VERSAO).then(async c => {
    const guardado = await c.match(nav ? "./index.html" : r, {ignoreSearch: nav});
    const rede = fetch(r).then(res => { if (res && res.ok && res.type === "basic") c.put(nav ? "./index.html" : r, res.clone()); return res; }).catch(() => null);
    if (guardado) { e.waitUntil(rede); return guardado; }
    return (await rede) || new Response("Sem internet", {status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}});
  }));
});
