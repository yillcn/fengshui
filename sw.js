// 离线缓存（缓存优先 + 后台静默更新）
//
// 设计取舍，针对「国内访问 github.io 不稳定」这个现实：
//   · 缓存优先 = 点开图标瞬间出界面，完全不依赖网络，断网照常用
//   · 后台更新 = 有网时静默拉新版本，下次打开就是新的
//   · 代价 = 改完代码后，手机上要打开两次才能看到新版（可以接受）
//
// 升级版本号（v3 → v4）会让浏览器重新预缓存，所以每次发版我会顺手改。
const CACHE = 'fengshui-v8';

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
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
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

  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    caches.match(e.request).then((hit) => {
      // 后台静默更新：不等它，直接返回缓存
      const refresh = fetch(e.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => null);

      if (hit) return hit;

      // 缓存里没有：只能等网络；网络也挂了就给首页兜底
      return refresh.then((res) => res || caches.match('./index.html'));
    })
  );
});
