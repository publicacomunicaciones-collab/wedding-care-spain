import { readFile, writeFile, mkdir, rm, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { render, routes } from '../.prerender/entry-prerender.js';

const site = 'https://wedding-care.com';
const template = await readFile('dist/index.html', 'utf8');
const paths = routes;
if (paths.length !== 32 || new Set(paths).size !== paths.length) throw new Error('Expected 32 unique sitemap routes');
const escape = (s) => s.replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function getLastmod(lang, ns) {
  try { return execFileSync('git',['log','-1','--format=%cs','--','src/i18n/locales/'+lang+'/'+ns+'.json'],{encoding:'utf8'}).trim(); } catch { return ''; }
}
const sitemapRows = [];
const titles = new Set();
const descriptions = new Set();
for (const path of paths) {
  const page = await render(path);
  if (!page.title || !page.description || !/<h1(?:\s|>)/.test(page.html)) throw new Error('Missing SEO data: ' + path);
  if (page.title.length > 60 || page.description.length > 155) throw new Error('SEO length exceeded: ' + path);
  if ((page.html.match(/<h1(?:\s|>)/g) || []).length !== 1) throw new Error('Expected exactly one H1: ' + path);
  if (titles.has(page.title)) throw new Error('Duplicate title: ' + path);
  titles.add(page.title);
  if (descriptions.has(page.description)) throw new Error('Repeated description: ' + path);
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
  // No invented lastmod: use the last tracked change for the page's actual source files.
  const namespace = path.includes('/blog/') ? 'blogPosts' : ({'/':'home','/en':'home','/servicios':'services','/en/services':'services','/nuestra-historia':'about','/en/our-story':'about','/testimonios':'testimonials','/en/testimonials':'testimonials','/faq':'faq','/en/faq':'faq','/contacto':'contact','/en/contact':'contact','/blog':'blog','/en/blog':'blog'})[path];
  const lastmod = getLastmod(page.lang, namespace);
  sitemapRows.push('<url><loc>'+escape(site+path)+'</loc>'+(lastmod?'<lastmod>'+lastmod+'</lastmod>':'')+[['es',page.es],['en',page.en],['x-default',page.es]].map(([l,p])=>'<xhtml:link rel="alternate" hreflang="'+l+'" href="'+escape(site+p)+'" />').join('')+'</url>');
  let html = template.replace(/<html lang="[^"]*">/, '<html lang="' + page.lang + '">')
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + escape(page.title) + '</title>')
    .replace(/(<meta name="description" content=")[^"]*"/, (_, prefix) => prefix + escape(page.description) + '"')
    .replace(/(<meta property="og:url" content=")[^"]*"/, (_, prefix) => prefix + escape(site + path) + '"')
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*"/g, (_, prefix) => prefix + escape(page.title) + '"')
    .replace(/(<meta (?:property="og:description"|name="twitter:description") content=")[^"]*"/g, (_, prefix) => prefix + escape(page.description) + '"')
    .replace('</head>', () => '  ' + links + '\n' + page.structured.map(data => '<script type="application/ld+json">'+JSON.stringify(data).replace(/</g,'\\u003c')+'</script>').join('\n') + '\n</head>')
    .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>');
  for (const match of body.matchAll(/(?:src|srcSet|srcset)="(\/assets\/[^"]+)"/g)) await access(join('dist', match[1]));
  if (path !== '/') html = html.replace(/<form name="contact" data-netlify="true" hidden>[\s\S]*?<\/form>/, '');
  const dir = join('dist', path);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'index.html'), html);
  console.log(path + ' — ' + page.title);
  if (path === '/servicios' || path === '/en/services') {
    console.log(html.match(/<head>[\s\S]*?<\/head>/)?.[0]);
    console.log(body.match(/<h1(?:\s[^>]*)?>[\s\S]*?<\/h1>/)?.[0]);
  }
}
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+sitemapRows.join('\n')+'\n</urlset>\n';
await writeFile('dist/sitemap.xml',sitemap);
await writeFile('public/sitemap.xml',sitemap);
await rm('.prerender', { recursive: true, force: true });
console.log('Prerendered ' + paths.length + ' routes');
