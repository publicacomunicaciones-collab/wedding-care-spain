import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { I18nextProvider } from 'react-i18next';
import i18n from './i18n/config';
import { AppRoutes } from './App';
import { PrerenderMetaContext } from './hooks/useDocumentMeta';
import { getAlternatePath, getLangFromPath, PAGES, blogArticlePath } from './utils/localePaths';

import { blogPostsMeta } from './data/blogPosts';
export const routes = [...Object.values(PAGES).flatMap(p => [p.es,p.en]), ...blogPostsMeta.flatMap(p => [blogArticlePath(p.slug,'es'),blogArticlePath(p.slug,'en')])];

export async function render(path: string) {
  const lang = getLangFromPath(path);
  await i18n.changeLanguage(lang);
  let title = '', description = '';
  const html = renderToString(
    <I18nextProvider i18n={i18n}>
      <StaticRouter location={path}>
        <PrerenderMetaContext.Provider value={(t, d) => { title = t; description = d; }}>
          <AppRoutes />
        </PrerenderMetaContext.Provider>
      </StaticRouter>
    </I18nextProvider>
  );
  const structured: object[] = [{
    '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': 'https://wedding-care.com/#business',
    name: 'WeddingCare Barcelona', url: 'https://wedding-care.com/', telephone: '+34 632 47 65 57',
    email: 'hola@wedding-care.com', address: { '@type': 'PostalAddress', addressLocality: 'Barcelona', addressRegion: 'Cataluña', addressCountry: 'ES', streetAddress: 'Sants' },
    areaServed: ['Barcelona', 'Cataluña'], priceRange: '€€'
  }];
  if (path === '/faq' || path === '/en/faq') {
    const items = i18n.getResourceBundle(lang, 'faq').items as {question:string;answer:string}[];
    structured.push({'@context':'https://schema.org','@type':'FAQPage',mainEntity:items.map(q=>({'@type':'Question',name:q.question,acceptedAnswer:{'@type':'Answer',text:q.answer}}))});
  }
  const post = blogPostsMeta.find(p => blogArticlePath(p.slug,lang) === path);
  if (post) {
    const article = i18n.getResourceBundle(lang,'blogPosts')[post.id];
    structured.push({'@context':'https://schema.org','@type':'Article',headline:article.title,description:article.excerpt,inLanguage:lang,mainEntityOfPage:'https://wedding-care.com'+path});
  }
  return { structured, html, title, description, lang, es: getAlternatePath(path, 'es'), en: getAlternatePath(path, 'en') };
}
