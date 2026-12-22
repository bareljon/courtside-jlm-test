/* Self-contained public app shell. Never intercept calendar feeds or external requests. */
const CACHE='courtside-jlm-test-shell-v1.2.1-r1', PREFIX='courtside-jlm-test-shell-';
const ROOT=new URL('./',self.registration.scope);
const SHELL=new URL('index.html',ROOT).href;
const ASSETS=['icon-d1-192.png','icon-d1-512.png','icon-d1-maskable-512.png','favicon-d1-32.png','apple-touch-d1-180.png','icon-192.png','icon-512.png','manifest.webmanifest'].map(p=>new URL(p,ROOT).href);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll([new Request(SHELL,{cache:'reload'}),...ASSETS]);await self.skipWaiting();})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim()})());
});
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
  if(req.mode==='navigate'&&(u.pathname===ROOT.pathname||u.pathname===new URL(SHELL).pathname)){
    event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req,{cache:'no-cache'});if(response.ok){await cache.put(SHELL,response.clone());return response}const cached=await cache.match(SHELL);return cached||response}catch(err){const cached=await cache.match(SHELL);if(cached)return cached;throw err}})());return;
  }
  if(ASSETS.includes(u.href))event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(req);if(cached)return cached;const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response})());
});
