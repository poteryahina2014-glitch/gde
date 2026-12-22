// Нужен, чтобы приложение устанавливалось на телефон и открывалось без интернета (данные хранит offline.js).
// Свои файлы — сначала из сети, мимо кэша браузера (GitHub Pages кэширует на 10 минут), без сети — из кэша.
// Запросы к Supabase не трогаем.
const CACHE = 'gde-v5';
const SHELL = ['./', 'index.html', 'style.css', 'errlog.js', 'themes.js', 'app.js', 'config.js', 'offline.js', 'offline-gde.js', 'version.js', 'manifest.json', 'icons/icon-192.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.76.1/dist/umd/supabase.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// Удаляем только свои старые кэши: на этом же адресе живут Задачи, Корзинка и другие — их кэш нужен им без интернета.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('gde-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Связь «есть, но не отвечает»: ждём 4 с и берём из кэша; следующие 15 с остальные файлы — сразу из кэша
// (не висеть на каждом и не смешать старые файлы с новыми).
const WAIT_MS = 4000;
let slowUntil = 0;
async function own(req) {
  const saved = () => caches.match(req, { ignoreSearch: true });
  if (Date.now() < slowUntil) { const c = await saved(); if (c) return c; }
  const web = fetch(req, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  });
  web.catch(() => { });
  try {
    const r = await Promise.race([web, new Promise((ok, no) => setTimeout(() => no(new Error('долго')), WAIT_MS))]);
    if (r.status < 500) return r;
    return (await saved()) || r;
  } catch (err) {
    slowUntil = Date.now() + 15000;
    return (await saved()) || web;
  }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin) {
    e.respondWith(own(e.request));
  } else if (url.hostname === 'cdn.jsdelivr.net' || url.hostname.endsWith('gstatic.com') || url.hostname === 'fonts.googleapis.com') {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res;
    })));
  }
});
