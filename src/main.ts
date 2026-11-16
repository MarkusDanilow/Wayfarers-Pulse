import './style.css'
import { App } from './core/App';

// HTML-Grundgerüst injecten
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <canvas id="gameCanvas"></canvas>
  <div id="ui-layer"></div>
`

// App starten
new App();