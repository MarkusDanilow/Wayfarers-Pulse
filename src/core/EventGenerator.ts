import { Terrain } from '../entities/Terrain';
import { getLandscapeThemeForLevel, type LandscapeTheme } from '../config';

export interface HikingEventConfig {
    id: string;
    level: number;
    title: string;
    regionName: string;
    landscapeTheme: LandscapeTheme;
    subtitle: string;
    distanceKm: number;
    elevationHm: number;
    maxTimeSeconds: number;
    baseRewardTp: number;
}

export class EventGenerator {
    private static readonly THEME_PREFIXES: Record<LandscapeTheme, string[]> = {
        FOREST: [
            'Waldkauz', 'Tannenzapfen', 'Moosgrund', 'Buchenhain', 'Eichhörnchen',
            'Wurzelwerk', 'Fichtengrund', 'Dachsbau', 'Fuchspfad', 'Spechtschneise'
        ],
        MEADOW: [
            'Sonnenalm', 'Blütenwiesen', 'Wacholderheide', 'Kräuterwiesen', 'Nebelwiesen',
            'Mühlenbach', 'Heuboden', 'Streuobstwiesen', 'Weideland', 'Grashang'
        ],
        VILLAGE: [
            'Fachwerkdorf', 'Mühlental', 'Kapellen', 'Bauernhof', 'Winzerdorf',
            'Backhaus', 'Schmiede', 'Glockenturm', 'Brunnenweiler', 'Dorfanger'
        ],
        CITY: [
            'Altstadt', 'Marktplatz', 'Turmviertel', 'Stadtpark', 'Brückenstadt',
            'Pflasterstein', 'Uferpromenade', 'Zunftgasse', 'Rathaus', 'Kopfstein'
        ],
        ALPINE: [
            'Steinbock', 'Granitkante', 'Gletscherseele', 'Ewiges-Eis', 'Himmelsleiter',
            'Kristallkamm', 'Alpenglühen', 'Gamsbart', 'Felswand', 'Nordwand'
        ]
    };

    private static readonly THEME_SUFFIXES: Record<LandscapeTheme, string[]> = {
        FOREST: ['Forstpfad', 'Waldlauf', 'Schneise', 'Streifzug', 'Wanderung'],
        MEADOW: ['Wiesenweg', 'Almschleife', 'Tagestour', 'Panoramarunde', 'Auftakt'],
        VILLAGE: ['Dorfschleife', 'Weiler-Pfad', 'Kirchsteig', 'Landmarsch', 'Etappe'],
        CITY: ['Stadtmarsch', 'Pflastertour', 'Durchquerung', 'Viertel-Runde', 'Altstadtweg'],
        ALPINE: ['Gipfelsturm', 'Gratpfad', 'Alpin-Prüfung', 'Höhenrausch', 'Epos']
    };

    private static hash(seed: number): number {
        return Math.abs((Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1);
    }

    public static getBiomeInfoForLevel(level: number): { name: string; color: string; icon: string; theme: LandscapeTheme } {
        const theme = getLandscapeThemeForLevel(level);
        if (theme === 'CITY') return { name: 'Altstadt & Stadt-Etappe', color: '#7cd1ff', icon: '🏙️', theme };
        if (theme === 'VILLAGE') return { name: 'Dörfer & Fachwerk-Idylle', color: '#ffd166', icon: '🏘️', theme };
        if (theme === 'MEADOW') return { name: 'Wiesen- & Almland', color: '#a3d977', icon: '🌿', theme };
        if (theme === 'ALPINE') return { name: level >= 60 ? 'Ewiges Gletscher-Massiv' : 'Alpines Felsenreich', color: '#e09f3e', icon: '⛰️', theme };
        return { name: 'Tiefe Wälder & Forst', color: '#8cb369', icon: '🌲', theme };
    }

    public static getEventForLevel(level: number): HikingEventConfig {
        const lvl = Math.max(1, Math.min(100, level));

        const distanceKm = Math.round(12 + (lvl - 1) * 1.39);
        const elevationHm = Terrain.calculateStageElevationHm(lvl, distanceKm);

        const reqSpeedKmH = 3.95;
        const vpBufferHours = Math.floor(distanceKm / 10) * 0.25 + 0.25;
        const rawHours = (distanceKm / reqSpeedKmH) + vpBufferHours;
        const quarterHours = Math.ceil(rawHours * 4) / 4;
        const maxTimeSeconds = Math.round(quarterHours * 3600);

        const uniqueSeed = lvl * 1337;
        const { title, regionName, theme } = this.pickMarketingCopy(lvl, uniqueSeed);

        const baseRewardTp = Math.round(55 + lvl * 12);

        return {
            id: `etappe_${lvl}`,
            level: lvl,
            title,
            regionName,
            landscapeTheme: theme,
            subtitle: `${regionName} • ${distanceKm} KM • +${elevationHm} HM`,
            distanceKm,
            elevationHm,
            maxTimeSeconds,
            baseRewardTp
        };
    }

    public static calculateStars(elapsedSeconds: number, maxTimeSeconds: number): 1 | 2 | 3 {
        const timeRatio = elapsedSeconds / Math.max(1, maxTimeSeconds);
        if (timeRatio <= 0.72) return 3;
        if (timeRatio <= 0.86) return 2;
        return 1;
    }

    private static pickMarketingCopy(level: number, seed: number): { title: string; regionName: string; theme: LandscapeTheme } {
        const biomeInfo = this.getBiomeInfoForLevel(level);
        const prefixes = this.THEME_PREFIXES[biomeInfo.theme];
        const suffixes = this.THEME_SUFFIXES[biomeInfo.theme];

        const pIdx = Math.floor(this.hash(seed * 1.7 + level) * prefixes.length) % prefixes.length;
        const sIdx = Math.floor(this.hash(seed * 3.1 + level * 2) * suffixes.length) % suffixes.length;

        const prefix = prefixes[pIdx];
        const suffix = suffixes[sIdx].trim();
        return {
            title: `${prefix}-${suffix}`,
            regionName: biomeInfo.name,
            theme: biomeInfo.theme
        };
    }

    public static formatCutoffHours(seconds: number): string {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        return m > 0 ? `${h}h ${m}m` : `${h}:00h`;
    }
}