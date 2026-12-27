import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import './astryx/app.css';
import './astryx/mobile.css';
import App from './App.tsx';

const el = document.getElementById('root');
if (!el) {
  document.body.innerHTML = '<div style="color:red;padding:40px">NO #root</div>';
} else {
  try {
    createRoot(el).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  } catch (e) {
    const err = e as { stack?: string } | null;
    document.body.innerHTML = '<pre style="color:red;padding:20px">MOUNT: '
      + String(err?.stack || e) + '</pre>';
  }
}
