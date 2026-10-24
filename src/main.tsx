import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import './index.css';
import { applyThemeToDocument, DEFAULT_THEME } from './theme/themes';
import { App } from './app/App';

applyThemeToDocument(DEFAULT_THEME);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
