export type LandscapeTheme = 'FOREST' | 'MEADOW' | 'VILLAGE' | 'CITY' | 'ALPINE';

export interface BiomeConfig {
    name: string;
    theme: LandscapeTheme;
    freqMult: number;
    ampMult: number;
    jaggedness: number;
    treeDensity: number;
    hasSnowCaps: boolean;
    hasSnowPatches: boolean;
    farPeakCol: string;
    farSnowCol: string;
    midHillCol: string;
    nearMeadowCol: string;
    deepGroundCol: string;
    crustCol: string;
    rockCol: string;
}

export function getLandscapeThemeForLevel(level: number): LandscapeTheme {
    const lvl = Math.max(1, Math.floor(level));
    if (lvl === 1) return 'FOREST';
    if (lvl === 2) return 'MEADOW';
    if (lvl === 3) return 'VILLAGE';
    if (lvl === 4) return 'CITY';
    if (lvl === 50 || lvl === 100) return 'ALPINE';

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

export function buildBiomeConfig(level: number): BiomeConfig {
    const theme = getLandscapeThemeForLevel(level);
    const baseFreq = level >= 50 ? 1.10 : (level >= 25 ? 1.04 : (level >= 10 ? 1.00 : 0.96));
    const baseAmp = level >= 50 ? 1.04 : (level >= 25 ? 0.92 : (level >= 10 ? 0.78 : 0.66));
    const baseJag = level >= 50 ? 1.20 : (level >= 25 ? 1.12 : (level >= 10 ? 1.04 : 0.96));

    if (theme === 'CITY') {
        return {
            name: 'ALTSTADT & STADTPARK',
            theme: 'CITY',
            freqMult: baseFreq * 0.92,
            ampMult: baseAmp * 0.76,
            jaggedness: baseJag * 0.88,
            treeDensity: 0.16,
            hasSnowCaps: level >= 45,
            hasSnowPatches: false,
            farPeakCol: '#17202b',
            farSnowCol: '#9eb2c4',
            midHillCol: '#1f2833',
            nearMeadowCol: '#29382e',
            deepGroundCol: '#090b0e',
            crustCol: '#262b30',
            rockCol: '#59636e'
        };
    }

    if (theme === 'VILLAGE') {
        return {
            name: 'DÖRFER & FACHWERK-WEG',
            theme: 'VILLAGE',
            freqMult: baseFreq,
            ampMult: baseAmp * 0.88,
            jaggedness: baseJag * 0.94,
            treeDensity: 0.36,
            hasSnowCaps: level >= 35,
            hasSnowPatches: false,
            farPeakCol: '#13242b',
            farSnowCol: '#c8dce3',
            midHillCol: '#1c3328',
            nearMeadowCol: '#2e5438',
            deepGroundCol: '#080b09',
            crustCol: '#262e23',
            rockCol: '#52574f'
        };
    }

    if (theme === 'MEADOW') {
        return {
            name: 'SONNIGE WIESEN & ALM',
            theme: 'MEADOW',
            freqMult: baseFreq * 0.98,
            ampMult: baseAmp * 0.94,
            jaggedness: baseJag * 0.92,
            treeDensity: 0.22,
            hasSnowCaps: level >= 35,
            hasSnowPatches: false,
            farPeakCol: '#11262e',
            farSnowCol: '#d5e6eb',
            midHillCol: '#1d4029',
            nearMeadowCol: '#31633b',
            deepGroundCol: '#080c08',
            crustCol: '#1f3622',
            rockCol: '#475948'
        };
    }

    if (theme === 'ALPINE') {
        return {
            name: level >= 55 ? 'GLETSCHER-GRAT & HOCHTAL' : 'ALPIN-PANORAMA',
            theme: 'ALPINE',
            freqMult: baseFreq,
            ampMult: baseAmp,
            jaggedness: baseJag,
            treeDensity: level >= 55 ? 0.38 : 0.50,
            hasSnowCaps: true,
            hasSnowPatches: level >= 50,
            farPeakCol: '#122230',
            farSnowCol: '#dceef2',
            midHillCol: '#162b28',
            nearMeadowCol: '#213d30',
            deepGroundCol: '#090d0b',
            crustCol: '#1d2d24',
            rockCol: '#4a6470'
        };
    }

    return {
        name: 'TIEFER WALD & FORST-TRAIL',
        theme: 'FOREST',
        freqMult: baseFreq,
        ampMult: baseAmp,
        jaggedness: baseJag,
        treeDensity: 0.94,
        hasSnowCaps: level >= 45,
        hasSnowPatches: false,
        farPeakCol: '#102024',
        farSnowCol: '#1c3338',
        midHillCol: '#163022',
        nearMeadowCol: '#234a31',
        deepGroundCol: '#070b08',
        crustCol: '#182b1e',
        rockCol: '#334538'
    };
}
