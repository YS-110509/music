/* Rhythm Forge · Service Worker
 * 目的：让「添加到主屏幕」后的游戏可离线启动（shell 级缓存），
 *      在线时优先拿最新页面，离线时回退到上次缓存。
 * 策略：
 *   - 导航请求（index.html / sakura-scene.html）：网络优先，失败回退各自缓存；
 *   - 静态资源（icon / manifest / svg）：缓存优先，后台更新；
 *   - 音频 / 音乐台接口：不缓存（体积大且有时效）。
 * 升级版本时改 CACHE_VERSION 即可让旧缓存自动清理。
 */
const CACHE_VERSION = 'rf-v0.4.21-1';
const SHELL = [
  './',
  './index.html',
  './sakura-scene.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-32.png',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_VERSION)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 只处理同源；跨域音频 / 接口交给浏览器默认行为
  if (url.origin !== location.origin) return;

  // 页面导航：网络优先，离线回退
  if (req.mode === 'navigate') {
    // 桜ノ原駅 场景页单独缓存（不能落进 index.html 的缓存位，也不能回退成 index.html）
    const isScene = /\/sakura-scene\.html$/.test(url.pathname);
    const cacheKey = isScene ? './sakura-scene.html' : './index.html';
    const fallback = isScene ? './sakura-scene.html' : './';
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(cacheKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(cacheKey).then((r) => r || caches.match(fallback)).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // 静态资源：缓存优先
  if (/\.(png|svg|webmanifest|json|ico|css|js)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const fresh = fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        }).catch(() => hit);
        return hit || fresh;
      })
    );
  }
});
