import './style.css';
import { App } from './App';
import { PixelFont } from './rendering/font/PixelFont';

// Register self-contained in-memory TrueType pixel webfonts (zero external assets)
PixelFont.installWebFonts();

// Mount root canvas and UI overlay container
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <canvas id="gameCanvas"></canvas>
  <div id="ui-layer"></div>
`;

// Bootstrap application
new App();
