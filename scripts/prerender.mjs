import { readFile, writeFile, mkdir, rm, access } from 'node:fs/promises';
import { join } from 'node:path';
import { render } from '../.prerender/entry-prerender.js';

const site = 'https://wedding-care.com';
const template = await readFile('dist/index.html', 'utf8');
const sitemap = await readFile('dist/sitemap.xml', 'utf8');
const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => {
  const url = new URL(m[1]);
  if (url.origin !== site) throw new Error('Unexpected sitemap origin: ' + url.origin);
  return url.pathname;
});
if (paths.length !== 32 || new Set(paths).size !== paths.length) throw new Error('Expected 32 unique sitemap routes');
const escape = (s) => s.replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titles = new Set();
const descriptions = new Set();
for (const path of paths) {
  const page = await render(path);
  if (!page.title || !page.description || !/<h1(?:\s|>)/.test(page.html)) throw new Error('Missing SEO data: ' + path);
  if (titles.has(page.title)) throw new Error('Duplicate title: ' + path);
  titles.add(page.title);
  if (descriptions.has(page.description)) console.warn('Repeated description: ' + path);
  descriptions.add(page.description);
  // Static content must remain readable without waiting for motion animations.
  // The client continues to mount normally and retains the original interactions.
  const body = page.html.replace(/style="([^"]*)"/g, (all, css) => {
    if (!/(^|;)opacity:0(?:;|$)/.test(css)) return all;
    return 'style="' + css.replace(/(^|;)opacity:0(?=;|$)/, '$1opacity:1').replace(/(^|;)transform:[^;]*/g, '$1') + '"';
  });
  const links = [
    '<link rel="canonical" href="' + escape(site + path) + '">',
    ...[['es', page.es], ['en', page.en], ['x-default', page.es]].map(([lang, url]) => '<link rel="alternate" hreflang="' + lang + '" href="' + escape(site + url) + '">')
  ].join('\n  ');
  let html = template.replace(/<html lang="[^"]*">/, '<html lang="' + page.lang + '">')
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + escape(page.title) + '</title>')
    .replace(/(<meta name="description" content=")[^"]*"/, (_, prefix) => prefix + escape(page.description) + '"')
    .replace(/(<meta property="og:url" content=")[^"]*"/, (_, prefix) => prefix + escape(site + path) + '"')
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*"/g, (_, prefix) => prefix + escape(page.title) + '"')
    .replace(/(<meta (?:property="og:description"|name="twitter:description") content=")[^"]*"/g, (_, prefix) => prefix + escape(page.description) + '"')
    .replace('</head>', () => '  ' + links + '\n</head>')
    .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>');
  for (const match of body.matchAll(/(?:src|srcSet|srcset)="(\/assets\/[^"]+)"/g)) await access(join('dist', match[1]));
  const dir = join('dist', path);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'index.html'), html);
  console.log(path + ' — ' + page.title);
  if (path === '/servicios' || path === '/en/services') {
    console.log(html.match(/<head>[\s\S]*?<\/head>/)?.[0]);
    console.log(body.match(/<h1(?:\s[^>]*)?>[\s\S]*?<\/h1>/)?.[0]);
  }
}
await rm('.prerender', { recursive: true, force: true });
console.log('Prerendered ' + paths.length + ' routes');
