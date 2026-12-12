self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('HotTakes',{
  body:'You have new activity.',tag:'hottakes-activity'
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow('/#activity'));
});
