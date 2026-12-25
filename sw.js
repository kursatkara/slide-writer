/* Keeps the app on the device, so that it opens without a network. All files of a version are stored together or not at all,
   and pages only get files of one version. For a new version raise V here together with the ?v= numbers in index.html. */
const V = 15, NAME = 'slide-writer-' + V;
const FILES = [...['style.css', 'js/ink-shapes.js', 'js/eq.js', 'js/aero.js', 'js/learn.js', 'js/wake.js', 'js/play.js', 'js/pdf.js', 'js/app.js'].map(f => `${f}?v=${V}`), 'manifest.webmanifest', 'icon.png',
  'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'vendor/pdf-lib.min.js', 'vendor/mathjax.js',
  ...['FoxitDingbats.pfb', 'FoxitFixed.pfb', 'FoxitFixedBold.pfb', 'FoxitFixedBoldItalic.pfb', 'FoxitFixedItalic.pfb', 'FoxitSerif.pfb', 'FoxitSerifBold.pfb', 'FoxitSerifBoldItalic.pfb', 'FoxitSerifItalic.pfb', 'FoxitSymbol.pfb', 'LiberationSans-Bold.ttf', 'LiberationSans-BoldItalic.ttf', 'LiberationSans-Italic.ttf', 'LiberationSans-Regular.ttf'].map(f => 'vendor/standard_fonts/' + f)];
const HOME = new URL('./', self.location).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NAME), page = await fetch(`./?v=${V}`, { cache: 'reload' }), html = await page.clone().text();
  if (!page.ok || !html.includes(`js/app.js?v=${V}"`)) throw new Error('The page and this file are of different versions');   // half deployed: try again later
  await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); await c.put(HOME, page);
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('slide-writer-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'use') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(HOME)) return;
  const home = e.request.mode === 'navigate' && /\/(index\.html)?$/.test(u.pathname);
  e.respondWith((async () => (await (await caches.open(NAME)).match(home ? HOME : e.request)) || fetch(e.request))());
});
