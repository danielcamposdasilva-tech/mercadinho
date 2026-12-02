// Guarda o jogo no aparelho para abrir mesmo sem internet. Ao publicar versão nova, troque a VERSAO.
// Lote 1 (02/12/2026): rede com prazo (cópia guardada em até 3 s), sempre confere o servidor (sem o cache HTTP de 10 min)
// e só guarda resposta válida (um 404/500 nunca entra no cache nem troca uma cópia boa).
const VERSAO = "mercadinho-1.9-lote1";
const PRAZO_REDE = 3000;
const ARQUIVOS = ["./", "index.html", "manifest.webmanifest", "apple-touch-icon.png", "icone-192.png", "icone-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const prazo = ms => new Promise(r => setTimeout(r, ms, null));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.pathname.includes("/baixar/")) return; // página de download e APK não vão pro cache
  if (u.origin !== location.origin) return;
  const navegacao = e.request.mode === "navigate";
  // rede primeiro (pega versão nova); se a rede demorar, falhar ou responder erro, usa a cópia guardada
  const rede = fetch(u.href, { cache: "no-cache", credentials: "same-origin" }).then(r => {
    if (r && r.ok && r.type === "basic") { const c = r.clone(); e.waitUntil(caches.open(VERSAO).then(k => k.put(e.request, c)).catch(() => {})); }
    return r;
  });
  e.waitUntil(rede.catch(() => {}));
  e.respondWith((async () => {
    const guardada = (await caches.match(e.request)) || (navegacao ? await caches.match("index.html") : null);
    if (!guardada) { try { return await rede; } catch (x) { return Response.error(); } }
    const r = await Promise.race([rede.catch(() => null), prazo(PRAZO_REDE)]);
    return r && r.ok ? r : guardada;
  })());
});
