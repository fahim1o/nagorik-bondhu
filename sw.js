const CACHE_NAME = 'nagorikbondhu-pwa-v2';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/style.css',
  '/assets/logo.png',
  '/assets/hero-banner.png',
  '/js/tailwind-config.js',
  '/js/validator.js',
  '/js/data.js',
  '/js/i18n.js',
  '/js/store.js',
  '/js/services.js',
  '/js/app.js',
  '/js/chatbot.js',
  '/js/design-motion.js',
  '/404.html'
];

const OFFLINE_SOS_HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>অফলাইন জরুরি SOS — নাগরিকবন্ধু</title>
  <style>
    body{font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;margin:0;padding:20px;display:flex;justify-content:center}
    .box{max-width:460px;width:100%;background:#1e293b;border-radius:18px;padding:22px;border:1px solid #334155}
    h1{color:#f87171;font-size:20px;margin:0 0 8px}
    p{color:#cbd5e1;font-size:13px;margin:0 0 16px}
    a.btn{display:flex;justify-content:space-between;align-items:center;padding:13px 16px;margin-bottom:10px;border-radius:12px;text-decoration:none;color:#fff;font-weight:700;background:#b91c1c}
    a.btn.alt{background:#047857}
    button{width:100%;padding:12px;border-radius:12px;border:none;background:#334155;color:#fff;font-weight:700;cursor:pointer;margin-top:6px}
  </style>
</head>
<body>
  <div class="box">
    <h1>🚨 অফলাইন জরুরি SOS (নাগরিকবন্ধু)</h1>
    <p>ইন্টারনেট সংযোগ নেই। নিচের যেকোনো জরুরি নম্বরে সরাসরি কল করুন:</p>
    <a class="btn" href="tel:999"><span>🚓 পুলিশ / অ্যাম্বুলেন্স / ফায়ার</span><span>৯৯৯</span></a>
    <a class="btn" href="tel:16163"><span>🚒 ফায়ার সার্ভিস ও সিভিল ডিফেন্স</span><span>১৬১৬৩</span></a>
    <a class="btn" href="tel:16263"><span>🚑 স্বাস্থ্য বাতায়ন ও অ্যাম্বুলেন্স</span><span>১৬২৬৩</span></a>
    <a class="btn alt" href="tel:106"><span>⚖️ দুর্নীতি দমন কমিশন (দুদক)</span><span>১০৬</span></a>
    <a class="btn alt" href="tel:16121"><span>🛒 ভোক্তা অধিকার হেল্পলাইন</span><span>১৬১২১</span></a>
    <a class="btn alt" href="tel:16430"><span>🏛️ ফ্রি সরকারি আইনি সহায়তা</span><span>১৬৪৩০</span></a>
    <a class="btn alt" href="tel:333"><span>📞 জাতীয় তথ্য বাতায়ন</span><span>৩৩৩</span></a>
    <button onclick="location.reload()">🔄 পুনরায় চেষ্টা করুন (Retry)</button>
  </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cached = await caches.match('/index.html');
        return cached || new Response(OFFLINE_SOS_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      })
    );
    return;
  }

  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.status === 200 && url.origin === self.location.origin) {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req))
  );
});
