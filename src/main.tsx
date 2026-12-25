import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function App() {
  return <main>
    <header>
      <h1>Holo Studio</h1>
      <p>Engineering workspace · Tideframe exosuit prototype</p>
    </header>
    <section className="viewport" aria-label="Interactive 3D exosuit model">
      <iframe
        title="Tideframe exosuit 3D viewer"
        src="/models/tideframe-exosuit.html"
        allow="fullscreen"
        loading="eager"
      />
    </section>
    <nav>
      <a href="/models/tideframe-exosuit.html" target="_blank" rel="noreferrer">Open standalone viewer</a>
    </nav>
    <p>185 cm concept-scale prototype. Drag to rotate; use the view presets and clay mode inside the viewer. Geometry is illustrative and is not manufacturing-certified.</p>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App/>);
