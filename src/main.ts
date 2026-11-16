import './style.css'
import { App } from './core/App';
import { PixelFont } from './ui/PixelFont';

// Selbstgebauten Pixel-Art-Font lokal (ohne externe Ressourcen) registrieren
PixelFont.installWebFonts();

// HTML-Grundgerüst injecten
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <canvas id="gameCanvas"></canvas>
  <div id="ui-layer"></div>
`

// App starten
new App();