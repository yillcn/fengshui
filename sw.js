// 离线缓存（网络优先，断网时回落到缓存）
//
// 为什么是「网络优先」而不是「缓存优先」：
// 这个 App 会持续更新，缓存优先会导致用户永远看到旧版。
// 网络优先 = 在线时永远是最新版，断网时仍能打开（装到主屏幕后可以离线用）。
const CACHE = 'fengshui-v2';

const ASSETS = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/core.js',
  './js/rules.js',
  './js/search.js',
  './vendor/lunar.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // 在线：拿到最新的同时更新缓存
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => {
        // 断网：回落到缓存
        return caches.match(e.request).then((hit) => hit || caches.match('./index.html'));
      })
  );
});
