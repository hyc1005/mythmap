import React, { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initialLocale, loadEnglishContent, LocaleProvider } from './i18n';

function Atlas({ world, initialContent, onCommit }) {
  useLayoutEffect(onCommit, [onCommit]);
  return <LocaleProvider initialContent={initialContent}><App mythWorld={world} /></LocaleProvider>;
}

export async function mountApp(world) {
  const initialContent = initialLocale() === 'en' ? await loadEnglishContent().catch(() => undefined) : undefined;
  await new Promise((resolve, reject) => {
    let committed = false;
    const root = createRoot(document.getElementById('root'), {
      onUncaughtError(error) {
        if (committed) window.reportError(error);
        else reject(error);
      },
    });
    const onCommit = () => {
      committed = true;
      resolve();
    };
    root.render(<React.StrictMode><Atlas world={world} initialContent={initialContent} onCommit={onCommit} /></React.StrictMode>);
  });
}
