const V='geby-1.0',F=['./','index.html','app.js','core.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.oninstall=e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)));
self.onactivate=e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('geby-')&&x!==V).map(x=>caches.delete(x)))));
self.onfetch=e=>{if(e.request.method==='GET')e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))};
