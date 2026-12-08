import { getLandscapeThemeForLevel, type LandscapeTheme } from '../config/landscapeThemes';
import { tr } from '../i18n/i18n';
import { deterministicHash } from '../utils/math';
import {
    getSignatureLandmarkForLevel,
    getSignatureLandmarkName,
    type SignatureLandmarkDef
} from './signatureLandmarks';
import type { HikingEventConfig, WeatherType } from './types';

export interface StageForecast {
    level: number;
    theme: LandscapeTheme;
    primaryWeather: WeatherType;
    rainChancePct: number;
    weatherIcon: string;
    weatherTitle: string;
    weatherSummary: string;
    surfaceIcon: string;
    surfaceTitle: string;
    surfaceDetail: string;
    steepnessLabel: string;
    steepnessColor: string;
    hmPerKm: number;
    hasNightSection: boolean;
    expectedVpCount: number;
    signatureLandmark: SignatureLandmarkDef | null;
    packingTip: string;
}

/**
 * Builds a deterministic pre-hike Weather, Terrain Surface & Sightseeing Forecast for any stage.
 * Atmosphere consumes this exact forecast so preparing your backpack genuinely pays off!
 */
export function buildStageForecast(
    level: number,
    eventConfig: HikingEventConfig | null
): StageForecast {
    const lvl = Math.max(1, Math.floor(level));
    const theme = eventConfig ? eventConfig.landscapeTheme : getLandscapeThemeForLevel(lvl);
    const distKm = eventConfig ? eventConfig.distanceKm : 15;
    const elevHm = eventConfig ? eventConfig.elevationHm : 420;
    const hmPerKm = Math.round(elevHm / Math.max(1, distKm));

    // Deterministic stage weather profile (Stage 1 starts friendly & dry; later stages bring real weather variety!)
    const weatherRoll = deterministicHash(lvl * 53.17 + 11.3);
    let primaryWeather: WeatherType = 'CLEAR';
    let rainChancePct = 15;

    if (lvl === 1) {
        primaryWeather = 'CLEAR';
        rainChancePct = 15;
    } else if (lvl === 2) {
        primaryWeather = 'CLEAR';
        rainChancePct = 25;
    } else if (lvl === 3) {
        primaryWeather = 'MIST';
        rainChancePct = 40;
    } else if (lvl === 4) {
        primaryWeather = 'RAIN';
        rainChancePct = 65;
    } else if (theme === 'ALPINE') {
        if (weatherRoll < 0.25) { primaryWeather = 'CLEAR'; rainChancePct = 25; }
        else if (weatherRoll < 0.50) { primaryWeather = 'MIST'; rainChancePct = 45; }
        else if (weatherRoll < 0.78) { primaryWeather = 'RAIN'; rainChancePct = 70; }
        else { primaryWeather = 'STORM'; rainChancePct = 85; }
    } else {
        if (weatherRoll < 0.36) { primaryWeather = 'CLEAR'; rainChancePct = 15; }
        else if (weatherRoll < 0.58) { primaryWeather = 'MIST'; rainChancePct = 35; }
        else if (weatherRoll < 0.84) { primaryWeather = 'RAIN'; rainChancePct = 65; }
        else { primaryWeather = 'STORM'; rainChancePct = 80; }
    }

    const weatherCopy: Record<WeatherType, { icon: string; title: string; summary: string }> = {
        CLEAR: {
            icon: '☀️',
            title: tr('Sonnig & mild', 'Sunny & Mild'),
            summary: tr('Kaum Regen erwartet – Ultralight ohne Jacke möglich!', 'Low rain risk — ultralight without jacket is viable!')
        },
        MIST: {
            icon: '🌫️',
            title: tr('Bergnebel & kühl', 'Alpine Mist & Cool'),
            summary: tr('Feuchte Luft, vereinzelt Schauer & tolle Nebel-Motive.', 'Cool damp air, light showers & moody photo views.')
        },
        RAIN: {
            icon: '🌧️',
            title: tr('Regenschauer erwartet', 'Rain Showers Likely'),
            summary: tr('Regenjacke dringend empfohlen – rutschige Stellen!', 'Pack a rain jacket — slippery mud & chill risk!')
        },
        STORM: {
            icon: '⛈️',
            title: tr('Sturm & Gewitterwarnung', 'Storm Warning'),
            summary: tr('Heftiger Wind & Dauerregen – Hardshell & Thermos stark!', 'Heavy gusts & downpours — Hardshell & Thermos shine!')
        }
    };

    const surfaceCopy: Record<LandscapeTheme, { icon: string; title: string; detail: string }> = {
        FOREST: {
            icon: '🌲',
            title: tr('Wurzelpfad & Waldboden', 'Rooty Forest Trail'),
            detail: tr('Wurzeln, Pfützen & schattige Anstiege · viele Wildtiere', 'Roots, puddles & shaded climbs · rich wildlife')
        },
        MEADOW: {
            icon: '🌿',
            title: tr('Almwiesen & Schotterweg', 'Meadow & Gravel Track'),
            detail: tr('Offene Sonne, weite Sicht & windanfällige Hänge', 'Exposed sun, open panoramas & gusty hills')
        },
        VILLAGE: {
            icon: '🏘️',
            title: tr('Dorfpflaster & Feldwege', 'Village Cobbles & Lanes'),
            detail: tr('Wechsel aus hartem Pflaster & weichem Feldweg', 'Mix of hard cobblestones & rustic country lanes')
        },
        CITY: {
            icon: '🏙️',
            title: tr('Kopfsteinpflaster & Asphalt', 'Cobblestone & Asphalt'),
            detail: tr('Hart für die Füße (Blasen!) & häufigere Navi-Abzweigungen', 'Tough on feet (blisters!) & frequent GPX junctions')
        },
        ALPINE: {
            icon: '⛰️',
            title: tr('Steiler Felsgrat & Geröll', 'Steep Crag & Scree'),
            detail: tr('Harte Anstiege, steile Abstiege (Stöcke!) & Schneefelder', 'Hard climbs, steep descents (poles!) & snow patches')
        }
    };

    let steepnessLabel = tr('Moderat', 'Moderate');
    let steepnessColor = '#a3d977';
    if (hmPerKm >= 38 || theme === 'ALPINE') {
        steepnessLabel = tr('Steil / Alpin', 'Steep / Alpine');
        steepnessColor = '#ff6b5b';
    } else if (hmPerKm >= 29) {
        steepnessLabel = tr('Hügelig', 'Hilly');
        steepnessColor = '#ffd166';
    } else {
        steepnessLabel = tr('Flach – Locker', 'Gentle – Rolling');
        steepnessColor = '#a3d977';
    }

    const hasNightSection = eventConfig ? eventConfig.maxTimeSeconds >= 13 * 3600 : false;
    const expectedVpCount = eventConfig ? Math.max(0, Math.floor((eventConfig.distanceKm - 4) / 9)) : 0;
    const signatureLandmark = eventConfig ? getSignatureLandmarkForLevel(eventConfig.level) : null;

    let packingTip = '';
    if (signatureLandmark) {
        packingTip = tr(
            `Sonder-Highlight "${getSignatureLandmarkName(signatureLandmark)}" unterwegs – Kamera-Akku & Telelinse lohnen sich!`,
            `Special sight "${getSignatureLandmarkName(signatureLandmark)}" ahead — save battery & bring the Telephoto Lens!`
        );
    } else if (primaryWeather === 'STORM' || primaryWeather === 'RAIN') {
        packingTip = tr(
            'Nasses Wetter voraus: Regenjacke unbedingt einpacken und extra Pflaster gegen nasse Füße mitnehmen!',
            'Wet weather forecast: pack your rain jacket and bring extra plasters against wet-shoe blisters!'
        );
    } else if (theme === 'CITY') {
        packingTip = tr(
            'Viele Abzweigungen & hartes Pflaster: Powerbank für Handy-Navi und gutes Schuhwerk einpacken!',
            'Many junctions & hard cobbles: bring the Powerbank for GPX Navi and blister-safe footwear!'
        );
    } else if (hmPerKm >= 34 || theme === 'ALPINE') {
        packingTip = tr(
            'Viele Höhenmeter: Rucksack leicht halten (Ultralight!) und Trekkingstöcke für steile Abstiege nutzen.',
            'Big elevation gain: keep pack light (Ultralight!) and pack Trekking Poles for steep descents.'
        );
    } else {
        packingTip = tr(
            'Trockene Aussichten: Wer leicht packt (< 52% Traglast), bekommt +6% Ultralight-Tempo-Bonus!',
            'Dry conditions: packing light (< 52% capacity) grants the +6% Ultralight speed bonus!'
        );
    }

    const wc = weatherCopy[primaryWeather];
    const sc = surfaceCopy[theme];

    return {
        level: lvl,
        theme,
        primaryWeather,
        rainChancePct,
        weatherIcon: wc.icon,
        weatherTitle: wc.title,
        weatherSummary: wc.summary,
        surfaceIcon: sc.icon,
        surfaceTitle: sc.title,
        surfaceDetail: sc.detail,
        steepnessLabel,
        steepnessColor,
        hmPerKm,
        hasNightSection,
        expectedVpCount,
        signatureLandmark,
        packingTip
    };
}
