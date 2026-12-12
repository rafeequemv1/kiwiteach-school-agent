// Google Analytics for the app, as on the public site (apps/site/index.html).
// A file, not an inline script, so the app's policy can keep script-src free
// of 'unsafe-inline' (scripts/assemble-assets.mjs).
window.dataLayer = window.dataLayer || [];
function gtag() {
  // biome-ignore lint/complexity/noArguments: gtag.js only recognises commands pushed as Arguments objects, not arrays
  window.dataLayer.push(arguments);
}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', 'G-NHY9ZGJQDW');
