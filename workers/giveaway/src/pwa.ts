export function webManifest(): Record<string, unknown> {
  return {
    name: "Trades-Runtime",
    short_name: "Trades",
    description: "Local-first trades operations demo. No tenant data on this Worker.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#121410",
    theme_color: "#121410",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }]
  };
}

export function appIconSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#121410"/>
  <path d="M18 40 V24 h8 l6 8 6-8 h8 v16 h-6 V32 l-6 8-6-8 v8 z" fill="#c47a3a"/>
</svg>
`;
}

export function serviceWorkerJs(): string {
  return `self.addEventListener("install", (event) => { event.waitUntil(self.skipWaiting()); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});
`;
}

export const PWA_HEAD = `<link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">`;
