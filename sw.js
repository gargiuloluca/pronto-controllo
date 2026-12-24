// Pronto Controllo: apre l'app anche senza rete. Contiene solo il motore, mai i dati del locale.
const NOME="pronto-controllo-v1",CHIAVE=new URL("app",self.registration.scope).href,ATTESA=4000;
// scarica l'app, controlla che sia davvero lei e la mette da parte
async function scarica(){
  const r=await fetch(new URL("./",self.registration.scope),{cache:"no-cache",credentials:"same-origin"});
  if(!r.ok||new URL(r.url).origin!==self.location.origin)throw Error("App non disponibile");
  const t=await r.text();
  if(!t.includes("<title>Pronto Controllo</title>")||!t.trimEnd().endsWith("</html>"))throw Error("Risposta non valida");
  const nuova=()=>new Response(t,{headers:{"content-type":"text/html; charset=utf-8"}});
  await (await caches.open(NOME)).put(CHIAVE,nuova());
  return nuova();
}
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(scarica())});
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith("pronto-controllo-")&&k!==NOME)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  if(e.request.mode!=="navigate")return;
  const u=new URL(e.request.url),base=new URL("./",self.registration.scope);
  if(u.origin!==base.origin||![base.pathname,base.pathname+"index.html"].includes(u.pathname))return;
  const rete=scarica();e.waitUntil(rete.catch(()=>{}));
  e.respondWith((async()=>{
    const vecchia=await (await caches.open(NOME)).match(CHIAVE);
    if(!vecchia)return rete.catch(()=>fetch(e.request));
    // rete lenta: dopo qualche secondo si apre la versione già salvata, l'aggiornamento prosegue
    return Promise.race([rete.catch(()=>vecchia),new Promise(r=>setTimeout(()=>r(vecchia),ATTESA))]);
  })());
});
