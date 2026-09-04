/* global self, clients */
self.addEventListener('push', (event) => {
  let data = {
    title: 'Quero Cuidar',
    body: 'Voce recebeu uma nova notificacao.',
    url: '/notificacoes',
  };
  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      data: { url: data.url },
      icon: '/favicon.svg',
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data?.url || '/notificacoes'));
});
