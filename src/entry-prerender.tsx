import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { I18nextProvider } from 'react-i18next';
import i18n from './i18n/config';
import { AppRoutes } from './App';
import { PrerenderMetaContext } from './hooks/useDocumentMeta';
import { getAlternatePath, getLangFromPath } from './utils/localePaths';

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
  return { html, title, description, lang, es: getAlternatePath(path, 'es'), en: getAlternatePath(path, 'en') };
}
