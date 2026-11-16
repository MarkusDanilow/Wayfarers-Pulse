import { Terrain } from '../entities/Terrain';

export interface HikingEventConfig {
    id: string;
    level: number;
    title: string;
    regionName: string;
    subtitle: string;
    distanceKm: number;
    elevationHm: number;
    maxTimeSeconds: number;
    baseRewardTp: number;
}

export class EventGenerator {
    private static readonly TIER1_PREFIX = [
        'Streuobstwiesen', 'Waldkauz', 'Bachstelzen', 'Tannenzapfen', 'Dachsbau',
        'Fuchspfad', 'Moosgrund', 'Sonnenhang', 'Eichhörnchen', 'Nebelwiesen',
        'Buchenhain', 'Wacholderheide', 'Mühlenbach', 'Rehwechsel', 'Kräuterwiesen'
    ];
    private static readonly TIER1_SUFFIX = [
        'Streifzug', 'Runde', 'Auftakt', 'Schleife', 'Pfad',
        'Wanderung', 'Tagestour', 'Frühlingsweg', 'Etappe', 'Wiesenweg'
    ];

    private static readonly TIER2_PREFIX = [
        'Wadenbeißer', 'Sieben-Täler', 'Raureif', 'Waldschrat', 'Schieferkamm',
        'Wolfsfährte', 'Wurzelwerk', 'Buntsandstein', 'Sturmfalken', 'Kupferkamm',
        'Felsenschlucht', 'Dämmerungs', 'Nebelhorn', 'Hirschsprung', 'Basaltkuppen'
    ];
    private static readonly TIER2_SUFFIX = [
        'Härtetest', 'Durchquerung', 'Etappe', 'Kammweg', 'Herausforderung',
        'Distanz', 'Höhenweg', 'Reifeprüfung', 'Grenzgang', 'Bergmarsch'
    ];

    private static readonly TIER3_PREFIX = [
        'Steinbock', 'Stirnlampen', 'Mitternachts', 'Granitkante', 'Eiswind',
        'Schattenseite', 'Gratpfad', 'Gamsbart', 'Knochenmühle', 'Donnerhall',
        'Nebelwand', 'Silberdistel', 'Alpenglühen', 'Schrunde', 'Felswand'
    ];
    private static readonly TIER3_SUFFIX = [
        'Odyssee', 'Nachtmarsch', 'Zerreißprobe', 'Gipfelsturm', 'Gewaltmarsch',
        'Pionierweg', 'Grenzerfahrung', 'Alpin-Prüfung', 'Höhenrausch', 'Steige'
    ];

    private static readonly TIER4_PREFIX = [
        'Gletscherseele', 'Ewiges-Eis', 'Horizont', 'Schlaflos', 'Eisenwille',
        'Seelenprüfer', 'Titanenstieg', 'Sternenstaub', 'Felsbrecher', 'Himmelsleiter',
        'Alpen-Phantom', 'Nordwand-Echo', 'Unendlicher-Grat', 'Gipfelkrone', 'Kristallkamm'
    ];
    private static readonly TIER4_SUFFIX = [
        'Monument', 'Mythos', 'Meisterprüfung', 'Epos', 'Triumph',
        'Ewigkeitstour', 'Vermächtnis', 'Krönungsmarsch', 'Legendenweg', 'Finale'
    ];

    private static hash(seed: number): number {
        return Math.abs((Math.sin(seed * 12.9898 + 78.233) * 43758.5453) % 1);
    }

    public static getBiomeInfoForLevel(level: number): { name: string; color: string; icon: string } {
        if (level >= 65) return { name: 'Ewiges Gletscher-Massiv', color: '#7cd1ff', icon: '🏔️' };
        if (level >= 35) return { name: 'Alpines Felsenreich', color: '#e09f3e', icon: '⛰️' };
        if (level >= 13) return { name: 'Raues Mittelgebirge', color: '#8cb369', icon: '🌲' };
        return { name: 'Wiesen- & Auenland', color: '#a3d977', icon: '🌿' };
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
        const { title, regionName } = this.pickMarketingCopy(lvl, uniqueSeed);

        // NEU AUSBLANCIERT:
        // Etappe 1 gibt 60 TP (Strecke) + ~70-115 TP (Ziel/Sterne) = ~130-175 TP (reicht für genau 1 Upgrade!)
        const baseRewardTp = Math.round(55 + lvl * 12);

        return {
            id: `etappe_${lvl}`,
            level: lvl,
            title,
            regionName,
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

    private static pickMarketingCopy(level: number, seed: number): { title: string; regionName: string } {
        let prefixes = this.TIER1_PREFIX;
        let suffixes = this.TIER1_SUFFIX;
        const biomeInfo = this.getBiomeInfoForLevel(level);

        if (level >= 65) {
            prefixes = this.TIER4_PREFIX;
            suffixes = this.TIER4_SUFFIX;
        } else if (level >= 35) {
            prefixes = this.TIER3_PREFIX;
            suffixes = this.TIER3_SUFFIX;
        } else if (level >= 13) {
            prefixes = this.TIER2_PREFIX;
            suffixes = this.TIER2_SUFFIX;
        }

        const pIdx = Math.floor(this.hash(seed * 1.7) * prefixes.length) % prefixes.length;
        const sIdx = Math.floor(this.hash(seed * 3.1) * suffixes.length) % suffixes.length;

        const prefix = prefixes[pIdx];
        const suffix = suffixes[sIdx].trim();
        return {
            title: `${prefix}-${suffix}`,
            regionName: biomeInfo.name
        };
    }

    public static formatCutoffHours(seconds: number): string {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        return m > 0 ? `${h}h ${m}m` : `${h}:00h`;
    }
}