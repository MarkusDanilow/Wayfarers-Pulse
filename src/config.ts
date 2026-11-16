export const PIXEL_UI_FONT = "'TrailPixel', 'Cascadia Mono', 'Consolas', monospace";

export const GAME_CONFIG = {
    terrain: {
        frequency: 0.0018,
        amplitude: 105,
        colorFill: '#18241e',
        colorLine: '#3498db'
    },
    player: {
        color: '#e74c3c',

        minEffort: 0.3,
        maxEffort: 2.0,
        effortStep: 0.1,

        startX: 420,          // Wird in Game.ts dynamisch auf 33% der Screenbreite gesetzt
        baseStamina: 100,
        baseSpeed: 1.00,
        baseDrain: 0.0138,    // Knackig: Auf Level 1 muss man auf Kraft, Puls & Steigungen achten!
        slopeInfluence: 0.015,
    },
    ui: {
        textColor: '#e5e9e0',
        barBackground: '#1e2d26',

        // NEU: Blau/Cyan Skala für Energie (kollidiert nicht mit dem Terrain)
        barEnergyHigh: '#00d2ff', // Kühles, volles Cyan
        barEnergyMed: '#3a7bd5',  // Blau
        barEnergyLow: '#5b247a',  // Dunkles Lila als Warnung
        margin: 24
    }
};