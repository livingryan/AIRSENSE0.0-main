import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './styles/fonts.css';
import './index.css';
import './styles/aesthetic.css';
import './styles/typography.css';
import './styles/intelligence.css';
import './styles/methane.css';
import './styles/map-v3.css';
import './styles/mobile.css';
import './styles/layout-v4.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
