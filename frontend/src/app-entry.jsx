import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initialLocale, loadEnglishContent, LocaleProvider } from './i18n';

export async function mountApp(world) {
  const initialContent = initialLocale() === 'en' ? await loadEnglishContent().catch(() => undefined) : undefined;
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <LocaleProvider initialContent={initialContent}><App mythWorld={world} /></LocaleProvider>
    </React.StrictMode>,
  );
}
