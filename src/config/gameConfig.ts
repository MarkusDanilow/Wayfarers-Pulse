export const PIXEL_UI_FONT = "'TrailPixel', 'Cascadia Mono', 'Consolas', monospace";

export const GAME_CONFIG = {
    terrain: {
        frequency: 0.0018,
        amplitude: 105,
        colorFill: '#18241e',
        colorLine: '#3498db',
        sectorSize: 820,
        pixelSize: 8
    },
    player: {
        color: '#e74c3c',
        minEffort: 0.3,
        maxEffort: 2.0,
        effortStep: 0.1,
        startX: 420,
        baseStamina: 100,
        baseSpeed: 1.00,
        baseDrain: 0.0138,
        slopeInfluence: 0.015,
        maxPhotosPerStage: 8
    },
    ui: {
        textColor: '#e5e9e0',
        barBackground: '#1e2d26',
        barEnergyHigh: '#00d2ff',
        barEnergyMed: '#3a7bd5',
        barEnergyLow: '#5b247a',
        margin: 24,
        maxHudWidth: 1600
    }
};
