// La página en inglés (/en/): la misma, traducida con shared/en.js. La usan el servidor y tools/build-web.mjs.
import { EN } from '../shared/en.js';
const said = s => EN[s.replace(/\s+/g, ' ').trim()], keep = (s, x) => s.replace(/^(\s*)[^]*?(\s*)$/, (_, a, b) => a + x + b), safe = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
export function english(html) {
  const cut = html.indexOf('<body'); if (cut < 0) throw new Error('la página no tiene <body>');
  const head = html.slice(0, cut).replace('<html lang="es">', '<html lang="en">').replace('"og:locale" content="es_ES"', '"og:locale" content="en_US"').replace('"inLanguage":"es"', '"inLanguage":"en"').replace(/(rel="canonical" href="|"og:url" content="|"url":")(https:\/\/[^/"]+\/)"/g, '$1$2en/"')
    .replace(/<title>([^<]+)<\/title>/, (m, s) => said(s) ? `<title>${said(s)}</title>` : m).replace(/content="([^"]+)"/g, (m, s) => said(s) ? `content="${safe(said(s))}"` : m).replace(/<script type="application\/ld\+json">[^]*?<\/script>/, j => j.replace(/"([^"]+)"/g, (m, s) => said(s) ? JSON.stringify(said(s)) : m));
  const body = html.slice(cut).split(/(<!--[^]*?-->|<(?:script|style)\b[^]*?<\/(?:script|style)>)/).map((p, i) => i % 2 ? p : p.replace(/>([^<]+)</g, (m, s) => said(s) ? `>${keep(s, safe(said(s)))}<` : m).replace(/\b(data-help|aria-label|placeholder|title|alt)="([^"]+)"/g, (m, a, s) => said(s) ? `${a}="${safe(said(s))}"` : m)).join('').replace(/href="[^"]*" data-en="([^"]+)"/g, 'href="$1"'); // data-en: la misma página, en inglés
  return head + body;
}
