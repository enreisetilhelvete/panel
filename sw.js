// Telefona gelen bildirimi gösterir, dokununca paneli açar.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}
  e.waitUntil(self.registration.showNotification(d.title||'Hayat Planı',{body:d.body||'',icon:'simge-192.png',badge:'bildirim.png',tag:d.tag||'panel',data:d.url||'./'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL(e.notification.data||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(w=>w[0]?w[0].focus().then(c=>c.navigate?c.navigate(u):c):self.clients.openWindow(u)))});
