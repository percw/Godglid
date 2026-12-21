import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageProvider } from './src/lib/i18n';

const root = createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <LanguageProvider>
        <React.Suspense fallback={null}>
          <App />
        </React.Suspense>
      </LanguageProvider>
    </ErrorBoundary>
  </React.StrictMode>
);

// Production only: a cached shell would hide changes during development
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Offline mode is unavailable:', err);
    });
  });
}
