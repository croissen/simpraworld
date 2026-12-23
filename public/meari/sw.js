// 설치 가능하게 하는 최소 서비스워커 (오프라인 캐시는 안 함: 항상 최신)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
