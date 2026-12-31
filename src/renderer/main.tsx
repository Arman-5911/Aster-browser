import { StartupReveal } from './components/StartupReveal';
import { ErrorBoundary } from './components/ErrorBoundary';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installWebBridge } from './webBridge';
import './styles.css';
import './features/appearance/studio.css';
import './features/appearance/advanced.css';
import './features/appearance/modern.css';
import './features/appearance/icon-feedback.css';
import './features/appearance/liquid-glass.css';

if (!window.aster) {
  installWebBridge();
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary label="Aster">
      <App />
    </ErrorBoundary>
    <StartupReveal />
  </React.StrictMode>
);
