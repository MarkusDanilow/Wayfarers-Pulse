export const PIXEL_UI_FONT = "'TrailPixel', 'Cascadia Mono', 'Consolas', monospace";

export type LandscapeTheme = 'FOREST' | 'MEADOW' | 'VILLAGE' | 'CITY' | 'ALPINE';

export function getLandscapeThemeForLevel(level: number): LandscapeTheme {
    const lvl = Math.max(1, Math.floor(level));
    if (lvl === 1) return 'FOREST';
    if (lvl === 2) return 'MEADOW';
    if (lvl === 3) return 'VILLAGE';
    if (lvl === 4) return 'CITY';

    const roll = Math.abs((Math.sin(lvl * 31.7 + 5.1) * 43758.5453) % 1);
    if (lvl >= 60) {
        if (roll < 0.56) return 'ALPINE';
        if (roll < 0.74) return 'VILLAGE';
        if (roll < 0.88) return 'MEADOW';
        return 'CITY';
    }
    if (lvl >= 30) {
        if (roll < 0.34) return 'ALPINE';
        if (roll < 0.54) return 'FOREST';
        if (roll < 0.72) return 'MEADOW';
        if (roll < 0.87) return 'VILLAGE';
        return 'CITY';
    }
    if (roll < 0.30) return 'FOREST';
    if (roll < 0.56) return 'MEADOW';
    if (roll < 0.80) return 'VILLAGE';
    return 'CITY';
}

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