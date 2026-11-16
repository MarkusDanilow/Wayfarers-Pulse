import { GAME_CONFIG } from '../config';
import { Terrain } from './Terrain';
import { type WeatherType } from '../core/SoundManager';
import { tr } from '../i18n/i18n';

export type BodyGenderStyle = 'FEMALE' | 'MALE' | 'NEUTRAL';
export type HairOrHeadgearStyle =
    | 'PONYTAIL'
    | 'BUN'
    | 'LONG'
    | 'CURLY'
    | 'SHORT'
    | 'HEADBAND'
    | 'CAP'
    | 'BEANIE';

export interface PlayerAppearance {
    bodyType: BodyGenderStyle;
    skinTone: string;
    hairStyle: HairOrHeadgearStyle;
    hairColor: string;
    jacketColor: string;
    pantsColor: string;
    packColor: string;
    shoeColor: string; // NEU: Frei einstellbare Schuhfarbe!
}

export interface PlayerUpgrades {
    shoeLevel: number;
    cardioLevel: number;
    packLevel: number;
    weatherLevel: number;
}

export const MAX_UPGRADE_LEVEL = 25;

const STORAGE_KEY_APPEARANCE = 'wanderer_appearance_v4';
const STORAGE_KEY_UPGRADES = 'wanderer_upgrades_v1';

export function loadPlayerUpgrades(): PlayerUpgrades {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_UPGRADES);
        if (raw) {
            const p = JSON.parse(raw);
            return {
                shoeLevel: Math.min(MAX_UPGRADE_LEVEL, Math.max(1, p.shoeLevel || 1)),
                cardioLevel: Math.min(MAX_UPGRADE_LEVEL, Math.max(1, p.cardioLevel || 1)),
                packLevel: Math.min(MAX_UPGRADE_LEVEL, Math.max(1, p.packLevel || 1)),
                weatherLevel: Math.min(MAX_UPGRADE_LEVEL, Math.max(1, p.weatherLevel || 1))
            };
        }
    } catch (e) { }
    return { shoeLevel: 1, cardioLevel: 1, packLevel: 1, weatherLevel: 1 };
}

export function savePlayerUpgrades(u: PlayerUpgrades) {
    localStorage.setItem(STORAGE_KEY_UPGRADES, JSON.stringify(u));
}

export function getUpgradeCost(currentLevel: number): number {
    const lvl = Math.max(1, currentLevel);
    const raw = 280 * Math.pow(1.30, lvl - 1) + (lvl - 1) * 115;
    return Math.round(raw / 10) * 10;
}

/**
 * Überarbeitete, respektvolle & klar benannte Presets
 */
export function getBodyTypeLabel(id: BodyGenderStyle): string {
    if (id === 'FEMALE') return tr('Weiblich', 'Female');
    if (id === 'MALE') return tr('Männlich', 'Male');
    return tr('Divers', 'Diverse');
}

export function getHairStyleLabel(style: HairOrHeadgearStyle): string {
    switch (style) {
        case 'PONYTAIL': return tr('Zöpfe', 'Braids');
        case 'BUN': return tr('Dutt', 'Bun');
        case 'CURLY': return tr('Locken', 'Curly');
        case 'LONG': return tr('Langhaar', 'Long Hair');
        case 'SHORT': return tr('Kurzschnitt', 'Short Hair');
        case 'HEADBAND': return tr('Stirnband', 'Headband');
        case 'CAP': return tr('Trail-Cap', 'Trail Cap');
        case 'BEANIE': return tr('Beanie', 'Beanie');
    }
}

export const APPEARANCE_PRESETS = {
    bodyTypes: [
        { id: 'FEMALE' as BodyGenderStyle, label: 'Weiblich' },
        { id: 'MALE' as BodyGenderStyle, label: 'Männlich' },
        { id: 'NEUTRAL' as BodyGenderStyle, label: 'Divers' }
    ],
    skinTones: [
        { color: '#3b2219', label: 'Ton 1' },
        { color: '#5c3828', label: 'Ton 2' },
        { color: '#8d5524', label: 'Ton 3' },
        { color: '#c68642', label: 'Ton 4' },
        { color: '#e0ac69', label: 'Ton 5' },
        { color: '#f2ccb0', label: 'Ton 6' },
        { color: '#ffe0c8', label: 'Ton 7' }
    ],
    hairStyles: [
        { style: 'PONYTAIL' as HairOrHeadgearStyle, label: 'Zöpfe' },
        { style: 'BUN' as HairOrHeadgearStyle, label: 'Dutt' },
        { style: 'LOCKEN_ALIAS' as any, styleId: 'CURLY' as HairOrHeadgearStyle, label: 'Locken' },
        { style: 'LONG' as HairOrHeadgearStyle, label: 'Langhaar' },
        { style: 'SHORT' as HairOrHeadgearStyle, label: 'Kurzschnitt' },
        { style: 'HEADBAND' as HairOrHeadgearStyle, label: 'Stirnband' },
        { style: 'CAP' as HairOrHeadgearStyle, label: 'Trail-Cap' },
        { style: 'BEANIE' as HairOrHeadgearStyle, label: 'Beanie' }
    ].map(item => ({
        style: (item.styleId || item.style) as HairOrHeadgearStyle,
        label: item.label
    })),
    hairColors: [
        { color: '#181412', label: 'Schwarz' },
        { color: '#3b2314', label: 'Dunkelbraun' },
        { color: '#7a4726', label: 'Kastanie' },
        { color: '#b85d28', label: 'Kupfer' },
        { color: '#d9a441', label: 'Blond' },
        { color: '#cbd5e1', label: 'Silber' },
        { color: '#7a4b6e', label: 'Violett' },
        { color: '#2b6e5e', label: 'Türkis' }
    ],
    jacketColors: [
        { color: '#2b6e5e', label: 'Smaragd' },
        { color: '#c85a32', label: 'Terrakotta' },
        { color: '#3d6b8c', label: 'Alpinblau' },
        { color: '#9e2a2b', label: 'Bordeaux' },
        { color: '#b8862d', label: 'Ocker' },
        { color: '#7a4b6e', label: 'Beere' },
        { color: '#4a7c59', label: 'Salbei' },
        { color: '#334155', label: 'Schiefer' }
    ],
    pantsColors: [
        { color: '#2c4033', label: 'Waldgrün' },
        { color: '#1e293b', label: 'Nachtblau' },
        { color: '#3d312a', label: 'Erdbraun' },
        { color: '#27272a', label: 'Anthrazit' },
        { color: '#5c3c47', label: 'Weinrot' }
    ],
    packColors: [
        { color: '#8c4227', label: 'Rostbraun' },
        { color: '#2b343b', label: 'Steingrau' },
        { color: '#3b593f', label: 'Tannengrün' },
        { color: '#a86b24', label: 'Sandgold' },
        { color: '#6b2d38', label: 'Karmesin' }
    ],
    shoeColors: [
        { color: '#6b4730', label: 'Lederbraun' },
        { color: '#2b343b', label: 'Grau-Schwarz' },
        { color: '#9e2a2b', label: 'Trail-Rot' },
        { color: '#3d6b8c', label: 'Blau' },
        { color: '#b8862d', label: 'Senfgelb' }
    ]
};

export function loadSavedAppearance(): PlayerAppearance {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_APPEARANCE) || localStorage.getItem('wanderer_appearance_v3');
        if (raw) {
            const parsed = JSON.parse(raw);
            let mappedStyle: HairOrHeadgearStyle = parsed.hairStyle || 'PONYTAIL';
            if ((mappedStyle as string) === 'BRAIDS') mappedStyle = 'LONG';
            if ((mappedStyle as string) === 'HIJAB') mappedStyle = 'HEADBAND';

            return {
                bodyType: parsed.bodyType || 'FEMALE',
                skinTone: parsed.skinTone || '#c68642',
                hairStyle: mappedStyle,
                hairColor: parsed.hairColor || '#3b2314',
                jacketColor: parsed.jacketColor || '#2b6e5e',
                pantsColor: parsed.pantsColor || '#2c4033',
                packColor: parsed.packColor || '#8c4227',
                shoeColor: parsed.shoeColor || '#6b4730'
            };
        }
    } catch (e) { }
    return {
        bodyType: 'FEMALE',
        skinTone: '#c68642',
        hairStyle: 'PONYTAIL',
        hairColor: '#3b2314',
        jacketColor: '#2b6e5e',
        pantsColor: '#2c4033',
        packColor: '#8c4227',
        shoeColor: '#6b4730'
    };
}

export function savePlayerAppearance(app: PlayerAppearance) {
    localStorage.setItem(STORAGE_KEY_APPEARANCE, JSON.stringify(app));
}

export const INCLUSIVE_SKIN_TONES = APPEARANCE_PRESETS.skinTones.map(s => s.color);
export const INCLUSIVE_HAIR_STYLES = APPEARANCE_PRESETS.hairStyles.map((h, i) => ({
    style: h.style,
    label: h.label,
    color: APPEARANCE_PRESETS.hairColors[i % APPEARANCE_PRESETS.hairColors.length].color
}));

interface ActionParticle {
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    color: string;
    life: number;
}

interface BreathPuff {
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    alpha: number;
    size: number;
}

export interface CapturedPhoto {
    dataUrl: string;
    label: string;
    bonusTp: number;
}

export interface PlayerNotification {
    id: number;
    text: string;
    color: string;
    timer: number;
    maxTimer: number;
}

export class Player {
    public static readonly SPRITE_P = 8;
    public x = GAME_CONFIG.player.startX;
    public stamina = GAME_CONFIG.player.baseStamina;
    public maxStaminaCap = GAME_CONFIG.player.baseStamina;
    public currentSpeed = GAME_CONFIG.player.baseSpeed;
    public targetEffort = 0.8;
    public currentSlope = 0;
    public elapsedSeconds = 0;
    public vpBreakSeconds = 0;
    public totalElevationGainMeters = 0;

    public heartRate = 78;
    public maxHeartRate = 78;
    public heartPhase = 0;

    public karmaHelpsCount = 0;
    public karmaBonusTp = 0;
    public discoveriesCount = 0;
    public discoveryBonusTp = 0;
    public wildlifeSpottedCount = 0;

    // Smartphone-Navigation (Handy-App) & Foto-Album
    public phoneBattery = 100;
    public offTrackMeters = 0;
    public navSuccessCount = 0;
    public offTrackCount = 0;
    public readonly maxPhotosPerStage = 8;
    public capturedPhotos: CapturedPhoto[] = [];
    public photoBonusTp = 0;
    public photoFlashTimer = 0;

    public appearance: PlayerAppearance;
    public upgrades: PlayerUpgrades;

    public waterCharges = 2;
    public maxWaterCharges = 3;
    public snackCharges = 1;
    public maxSnackCharges = 3;
    public isWearingRainJacket = false;
    public plasterCharges = 1;
    public maxPlasterCharges = 2;

    public flowMetersRemaining = 0;
    public flowMetersTotal = 1200;

    public hasBlister = false;
    public blisterRisk = 0;
    public blisterImmunityMeters = 0;
    public mentalSlumpMeters = 0;
    public thermalBalance = 0;
    public isChilled = false;
    public isOverheated = false;

    private nextSlumpCheckMeters = 3000;

    private activeAction: 'NONE' | 'DRINK' | 'EAT' | 'BOOST' | 'PLASTER' | 'CRISIS' = 'NONE';
    private actionTimer = 0;
    private notifications: PlayerNotification[] = [];
    private nextNotificationId = 1;
    private actionParticles: ActionParticle[] = [];

    private breathPuffs: BreathPuff[] = [];
    private breathTimer = 1.2;

    private stepPhase = 0;
    private level = 1;

    constructor() {
        this.appearance = loadSavedAppearance();
        this.upgrades = loadPlayerUpgrades();
        this.applyUpgradeInventoryBonuses();
    }

    private applyUpgradeInventoryBonuses() {
        this.snackCharges = this.upgrades.packLevel >= 10 ? 3 : (this.upgrades.packLevel >= 5 ? 2 : 1);
        this.waterCharges = this.upgrades.packLevel >= 7 ? 3 : 2;
        this.plasterCharges = this.upgrades.shoeLevel >= 6 ? 2 : 1;
    }

    public reloadAppearance() {
        this.appearance = loadSavedAppearance();
        this.upgrades = loadPlayerUpgrades();
    }

    public setPlayerLevel(level: number) {
        this.level = Math.max(1, level);
        this.upgrades = loadPlayerUpgrades();
        this.applyUpgradeInventoryBonuses();
    }

    public getTrainedRangeKm(): number {
        const stageBase = 13.0 + (this.level - 1) * 1.28;
        const cardioBonus = (this.upgrades.cardioLevel - 1) * 1.8;
        return stageBase + cardioBonus;
    }

    public getPaceKmH(): number {
        const shoeSpeedBonus = 1.0 + Math.min(0.07, (this.upgrades.shoeLevel - 1) * 0.004);
        return Math.max(1.4, this.currentSpeed * 5.35 * shoeSpeedBonus);
    }

    public addStamina(amount: number) {
        this.stamina = Math.min(this.maxStaminaCap, this.stamina + amount);
    }

    public restoreFatigueCap(bonusCap: number) {
        this.maxStaminaCap = Math.min(GAME_CONFIG.player.baseStamina, this.maxStaminaCap + bonusCap);
        this.stamina = this.maxStaminaCap;
    }

    private addNotification(text: string, color: string, duration = 2.8) {
        this.notifications.push({
            id: this.nextNotificationId++,
            text,
            color,
            timer: duration,
            maxTimer: duration
        });
        if (this.notifications.length > 6) {
            this.notifications.shift();
        }
    }

    public getNotifications(): readonly PlayerNotification[] {
        return this.notifications;
    }

    public getDrawAnchor(terrain: Terrain, canvasHeight: number): { x: number; y: number } {
        const P = Player.SPRITE_P;
        const worldX = this.x + terrain.getOffset();
        const groundY = Math.floor(terrain.getHeightAt(worldX, canvasHeight * 0.64) / P) * P;
        const px = Math.floor(this.x / P) * P;
        const bob = Math.abs(Math.sin(this.stepPhase)) > 0.65 ? P : 0;
        return { x: px, y: groundY - bob - P * 17 };
    }

    public recordKarmaHelp(tpBonus = 15) {
        this.karmaHelpsCount++;
        this.karmaBonusTp += tpBonus;
    }

    public recordDiscovery(tpBonus = 10) {
        this.discoveriesCount++;
        this.discoveryBonusTp += tpBonus;
    }

    public recordWildlifeSpot() {
        this.wildlifeSpottedCount++;
    }

    public triggerLostDetour(meters: number) {
        this.offTrackMeters = Math.max(this.offTrackMeters, meters);
        this.offTrackCount++;
        this.spawnActionFeedback(
            'CRISIS',
            tr(`🧭 VERLAUFEN! +${Math.round(meters)}M UMWEG! [N]`, `🧭 LOST! +${Math.round(meters)}M DETOUR! [N]`),
            '#ff6b5b',
            ['#ff6b5b', '#ffd166']
        );
    }

    public snapBackOnTrack(): boolean {
        if (this.phoneBattery < 4) return false;
        this.phoneBattery = Math.max(0, this.phoneBattery - 4);
        this.offTrackMeters = 0;
        this.navSuccessCount++;
        this.notifySimple(tr('📱 GPX-ROUTE GEFUNDEN! AUF KURS!', '📱 GPX ROUTE FOUND! BACK ON TRACK!'), '#a3d977', 2.6);
        return true;
    }

    public recordPhoto(dataUrl: string, label: string, bonusTp: number) {
        this.capturedPhotos.push({ dataUrl, label, bonusTp });
        this.photoBonusTp += bonusTp;
        this.photoFlashTimer = 0.28;
        this.phoneBattery = Math.max(0, this.phoneBattery - 2);
        this.notifySimple(`📸 ${label} (+${bonusTp} TP)`, '#7cd1ff', 2.8);
    }

    public notifyRainbowBonus() {
        this.addStamina(5);
        this.mentalSlumpMeters = 0;
        this.discoveryBonusTp += 10;
        this.discoveriesCount++;
        this.spawnActionFeedback('BOOST', tr('🌈 REGENBOGEN! +5% KRAFT & +10 TP!', '🌈 RAINBOW! +5% STAMINA & +10 TP!'), '#ffd166', ['#ff595e', '#ffca3a', '#8ac926', '#1982c4']);
    }

    public notifySimple(text: string, color: string, duration = 2.8) {
        this.addNotification(text, color, duration);
    }

    public showKmSplitPopup(km: number, paceMinutes: number, paceSeconds: number) {
        const pad = (n: number) => n.toString().padStart(2, '0');
        this.addNotification(tr(`⏱️ ZWISCHENZEIT ${km} KM: ${paceMinutes}:${pad(paceSeconds)}/KM (+25 TP)`, `⏱️ 5-KM SPLIT ${km} KM: ${paceMinutes}:${pad(paceSeconds)}/KM (+25 TP)`), '#a3d977', 3.0);
    }

    private spawnActionFeedback(
        action: 'DRINK' | 'EAT' | 'BOOST' | 'PLASTER' | 'CRISIS',
        text: string,
        color: string,
        particleColors: string[]
    ) {
        this.activeAction = action;
        this.actionTimer = 1.25;
        this.addNotification(text, color, 2.8);

        for (let i = 0; i < 14; i++) {
            this.actionParticles.push({
                dx: (Math.random() - 0.5) * 26,
                dy: action === 'PLASTER' ? (-10 - Math.random() * 15) : (-35 - Math.random() * 25),
                vx: (Math.random() - 0.5) * 2.2,
                vy: -1.4 - Math.random() * 2.0,
                color: particleColors[i % particleColors.length],
                life: 1.0
            });
        }
    }

    public triggerFlowBoost(meters: number, instantStaminaBonus = 8, label = '+8% & GIPFEL-FLOW!') {
        this.addStamina(instantStaminaBonus);
        this.flowMetersTotal = Math.max(this.flowMetersRemaining, meters);
        this.flowMetersRemaining = Math.min(2000, this.flowMetersRemaining + meters);
        this.mentalSlumpMeters = 0;
        this.heartRate = Math.max(75, this.heartRate - 14);

        this.spawnActionFeedback('BOOST', label, '#ffd166', ['#ffd166', '#a3d977', '#ffffff']);
    }

    public useWater(): boolean {
        if (this.waterCharges <= 0 || this.stamina >= this.maxStaminaCap - 1) return false;
        this.waterCharges--;
        this.addStamina(11);
        this.heartRate = Math.max(70, this.heartRate - 8);
        if (this.thermalBalance > 0) this.thermalBalance = Math.max(0, this.thermalBalance - 35);
        this.spawnActionFeedback('DRINK', tr('+11% WASSER!', '+11% WATER!'), '#7cd1ff', ['#4da6ff', '#a6e1ff', '#ffffff']);
        return true;
    }

    public useSnack(): boolean {
        if (this.snackCharges <= 0) return false;
        this.snackCharges--;
        this.addStamina(15);
        this.flowMetersTotal = Math.max(this.flowMetersRemaining, 400);
        this.flowMetersRemaining = Math.min(1500, this.flowMetersRemaining + 400);

        const curedSlump = this.mentalSlumpMeters > 0;
        this.mentalSlumpMeters = 0;
        if (this.thermalBalance < 0) this.thermalBalance = Math.min(0, this.thermalBalance + 30);

        this.spawnActionFeedback(
            'EAT',
            curedSlump ? tr('TIEF ÜBERWUNDEN (+15%)!', 'SLUMP CLEARED (+15%)!') : tr('+15% RIEGEL & FLOW!', '+15% SNACK & FLOW!'),
            '#ffd166',
            ['#e09f3e', '#ffd166', '#d67438']
        );
        return true;
    }

    public toggleRainJacket(): boolean {
        this.isWearingRainJacket = !this.isWearingRainJacket;
        this.addNotification(
            this.isWearingRainJacket ? tr('REGENJACKE AN!', 'RAIN JACKET ON!') : tr('REGENJACKE AUS!', 'RAIN JACKET OFF!'),
            this.isWearingRainJacket ? '#ffd166' : '#a3d977',
            1.8
        );
        return this.isWearingRainJacket;
    }

    public usePlaster(): boolean {
        if (this.plasterCharges <= 0) return false;
        if (!this.hasBlister && this.blisterRisk < 35) {
            this.addNotification(tr('FÜSSE NOCH OK!', 'FEET STILL OK!'), '#a3d977', 1.6);
            return false;
        }

        this.plasterCharges--;
        this.hasBlister = false;
        this.blisterRisk = 0;
        this.blisterImmunityMeters = 2500 + (this.upgrades.shoeLevel - 1) * 200;
        this.addStamina(6);

        this.spawnActionFeedback('PLASTER', tr('PFLASTER GEKLEBT!', 'PLASTER APPLIED!'), '#a3d977', ['#ffffff', '#a3d977', '#e65c4f']);
        return true;
    }

    public update(
        terrain: Terrain,
        canvasHeight: number,
        dtScale = 1.0,
        weather: WeatherType = 'CLEAR',
        onNegativeEvent?: () => void,
        onHeartbeat?: (intensity: number) => void
    ) {
        const dtSeconds = dtScale / 60;
        const worldX = this.x + terrain.getOffset();
        const totalDistMetersWalked = terrain.getOffset();
        this.currentSlope = terrain.getSlopeAt(worldX, canvasHeight * 0.64);
        const absSlope = Math.abs(this.currentSlope);
        const hasFlow = this.flowMetersRemaining > 0;

        if (this.actionTimer > 0) this.actionTimer = Math.max(0, this.actionTimer - dtSeconds);
        if (this.photoFlashTimer > 0) this.photoFlashTimer = Math.max(0, this.photoFlashTimer - dtSeconds);
        this.notifications.forEach(n => {
            n.timer = Math.max(0, n.timer - dtSeconds);
        });
        this.notifications = this.notifications.filter(n => n.timer > 0);
        this.actionParticles.forEach(p => {
            p.dx += p.vx * dtScale;
            p.dy += p.vy * dtScale;
            p.vy += 0.06 * dtScale;
            p.life -= 0.022 * dtScale;
        });
        this.actionParticles = this.actionParticles.filter(p => p.life > 0);

        this.breathTimer -= dtSeconds * (this.heartRate / 75);
        if (this.breathTimer <= 0) {
            this.breathTimer = 1.6;
            if (weather !== 'CLEAR' || this.heartRate > 140 || this.isChilled) {
                this.breathPuffs.push({
                    dx: 14,
                    dy: -68,
                    vx: 0.4 + Math.random() * 0.4,
                    vy: -0.35 - Math.random() * 0.25,
                    alpha: 0.65,
                    size: this.heartRate > 155 ? 9 : 7
                });
            }
        }
        this.breathPuffs.forEach(bp => {
            bp.dx += bp.vx * dtScale;
            bp.dy += bp.vy * dtScale;
            bp.alpha -= 0.014 * dtScale;
        });
        this.breathPuffs = this.breathPuffs.filter(bp => bp.alpha > 0.02);

        const weatherResist = Math.max(0.60, 1.0 - (this.upgrades.weatherLevel - 1) * 0.025);
        const isWetWeather = weather === 'RAIN' || weather === 'STORM';
        if (isWetWeather && !this.isWearingRainJacket) {
            const chillRate = (weather === 'STORM' ? 6.0 : 3.8) * weatherResist;
            this.thermalBalance = Math.max(-100, this.thermalBalance - chillRate * dtSeconds);
        } else if (weather === 'CLEAR' && this.isWearingRainJacket) {
            const heatRate = 3.5 * (0.7 + this.targetEffort * 0.6) * weatherResist;
            this.thermalBalance = Math.min(100, this.thermalBalance + heatRate * dtSeconds);
        } else {
            if (this.thermalBalance < 0) this.thermalBalance = Math.min(0, this.thermalBalance + 6.5 * dtSeconds);
            if (this.thermalBalance > 0) this.thermalBalance = Math.max(0, this.thermalBalance - 7.0 * dtSeconds);
        }

        const wasChilled = this.isChilled;
        const wasOverheated = this.isOverheated;
        this.isChilled = this.thermalBalance <= -45;
        this.isOverheated = this.thermalBalance >= 45;

        if ((!wasChilled && this.isChilled) || (!wasOverheated && this.isOverheated)) {
            this.spawnActionFeedback(
                'CRISIS',
                this.isChilled ? tr('❄️ UNTERKÜHLT! [3] JACKE AN!', '❄️ CHILLED! [3] JACKET ON!') : tr('🔥 HITZESTAU! [3] JACKE AUS!', '🔥 OVERHEATED! [3] JACKET OFF!'),
                '#ff6b5b',
                ['#ff6b5b', '#ffd166']
            );
            if (onNegativeEvent) onNegativeEvent();
        }

        const fitnessBpmDiscount =
            Math.min(5, (this.level - 1) * 0.06) +
            Math.min(9, (this.upgrades.cardioLevel - 1) * 0.60);

        let targetBpm = 62 + Math.pow(this.targetEffort, 1.35) * 68 - fitnessBpmDiscount;

        if (this.currentSlope > 0) {
            targetBpm += this.currentSlope * 2.6 * (0.55 + this.targetEffort * 0.65);
        } else if (this.currentSlope < 0) {
            const d = -this.currentSlope;
            if (d <= 10) targetBpm -= d * 1.8;
            else targetBpm += (d - 10) * 1.2;
        }

        if (this.isOverheated) targetBpm += 16;
        if (this.hasBlister) targetBpm += 8;
        if (this.stamina < 30) targetBpm += (30 - this.stamina) * 0.45;
        if (hasFlow) targetBpm -= 12;

        targetBpm = Math.max(56, Math.min(196, targetBpm));

        const bpmAdjustRate = targetBpm > this.heartRate ? 0.24 : 0.20;
        this.heartRate += (targetBpm - this.heartRate) * Math.min(1, dtSeconds * bpmAdjustRate * 2.2);
        this.maxHeartRate = Math.max(this.maxHeartRate, Math.round(this.heartRate));

        const prevBeatCount = Math.floor(this.heartPhase / (Math.PI * 2));
        this.heartPhase += (this.heartRate / 60) * Math.PI * 2 * dtSeconds;
        const newBeatCount = Math.floor(this.heartPhase / (Math.PI * 2));

        if (newBeatCount > prevBeatCount && onHeartbeat) {
            const bpmStress = this.heartRate > 164 ? (this.heartRate - 164) / 30 : 0;
            const exhaustionStress = this.stamina < 28 ? (28 - this.stamina) / 28 : 0;
            const beatIntensity = Math.min(1.0, Math.max(bpmStress, exhaustionStress));
            if (beatIntensity > 0.08) {
                onHeartbeat(beatIntensity);
            }
        }

        let conditionSpeedMult = hasFlow ? 1.12 : 1.0;
        if (this.hasBlister) conditionSpeedMult *= 0.84;
        if (this.mentalSlumpMeters > 0) conditionSpeedMult *= 0.89;
        if (this.isChilled) conditionSpeedMult *= 0.86;
        if (this.isOverheated) conditionSpeedMult *= 0.90;

        const shoeSpeedMult = 1.0 + Math.min(0.07, (this.upgrades.shoeLevel - 1) * 0.004);
        const effortMultiplier = (0.58 + (this.targetEffort * 0.46)) * conditionSpeedMult * shoeSpeedMult;
        const slopePenalty = Math.max(-0.22, this.currentSlope * GAME_CONFIG.player.slopeInfluence);
        const newSpeed = (GAME_CONFIG.player.baseSpeed * effortMultiplier) - slopePenalty;
        this.currentSpeed = Math.max(0.32, newSpeed);

        const distanceStepMeters = this.currentSpeed * dtScale;
        const speedKmH = this.getPaceKmH();
        const distanceStepKm = distanceStepMeters / 1000;
        this.elapsedSeconds += (distanceStepKm / speedKmH) * 3600;

            const step = Math.max(0.01, distanceStepMeters);
            const yBefore = terrain.getHeightAt(worldX - step, canvasHeight * 0.64);
            const yAfter = terrain.getHeightAt(worldX, canvasHeight * 0.64);
            if (yBefore > yAfter) {
                this.totalElevationGainMeters += (yBefore - yAfter);
            }

            const trainedMeters = this.getTrainedRangeKm() * 1000;
            let wearMultiplier = 1.0;
            if (this.heartRate > 168) wearMultiplier += ((this.heartRate - 168) / 15) * 1.5;
            if (this.hasBlister) wearMultiplier *= 1.35;
            if (this.isChilled || this.isOverheated) wearMultiplier *= 1.3;

            const capLoss = (distanceStepMeters / trainedMeters) * 52 * wearMultiplier;
            this.maxStaminaCap = Math.max(22, this.maxStaminaCap - capLoss);
            if (this.stamina > this.maxStaminaCap) {
                this.stamina = this.maxStaminaCap;
            }

            if (this.flowMetersRemaining > 0) {
                this.flowMetersRemaining = Math.max(0, this.flowMetersRemaining - distanceStepMeters);
            }
            if (this.blisterImmunityMeters > 0) {
                this.blisterImmunityMeters = Math.max(0, this.blisterImmunityMeters - distanceStepMeters);
            }
            if (this.mentalSlumpMeters > 0) {
                const slumpDecay = this.targetEffort <= 0.55 ? distanceStepMeters * 2.5 : distanceStepMeters;
                this.mentalSlumpMeters = Math.max(0, this.mentalSlumpMeters - slumpDecay);
            }

            if (!this.hasBlister && this.blisterImmunityMeters <= 0 && totalDistMetersWalked > 1200) {
                const shoeFrictionDiscount = Math.max(0.60, 1.0 - (this.upgrades.shoeLevel - 1) * 0.025);
                let frictionPerMeter = 0.0075 * shoeFrictionDiscount;

                if (isWetWeather && !this.isWearingRainJacket) frictionPerMeter *= 3.2;
                if (this.targetEffort >= 0.90) frictionPerMeter *= 1.85;
                if (this.currentSlope < -10) frictionPerMeter *= 1.9;
                else if (absSlope > 12) frictionPerMeter *= 1.4;

                this.blisterRisk = Math.min(100, this.blisterRisk + distanceStepMeters * frictionPerMeter);

                if (this.blisterRisk >= 100) {
                    this.hasBlister = true;
                    this.spawnActionFeedback(
                        'CRISIS',
                        tr('💥 BLASE! DRÜCKE [4] FÜR PFLASTER!', '💥 BLISTER! PRESS [4] FOR PLASTER!'),
                        '#ff6b5b',
                        ['#ff6b5b', '#e65c4f', '#ffffff']
                    );
                    if (onNegativeEvent) onNegativeEvent();
                }
            }

            if (totalDistMetersWalked >= this.nextSlumpCheckMeters) {
                this.nextSlumpCheckMeters = totalDistMetersWalked + 2800 + Math.random() * 1500;
                if (this.mentalSlumpMeters <= 0 && this.flowMetersRemaining <= 0) {
                    const slumpChance = ((this.stamina < 65 ? 0.40 : 0.14) + (isWetWeather ? 0.22 : 0)) * weatherResist;
                    if (Math.random() < slumpChance) {
                        this.mentalSlumpMeters = 1000;
                        this.stamina = Math.max(5, this.stamina - 5);
                        this.spawnActionFeedback(
                            'CRISIS',
                            tr('🌧️ MENTALES TIEF! [2] RIEGEL ESSEN!', '🌧️ MENTAL SLUMP! [2] EAT SNACK!'),
                            '#cbd9de',
                            ['#525e6b', '#9cb0c2']
                        );
                        if (onNegativeEvent) onNegativeEvent();
                    }
                }
            }

            const stageStepDiscount = Math.min(0.12, (this.level - 1) * 0.0015);
            const packStepDiscount = Math.min(0.16, (this.upgrades.packLevel - 1) * 0.011);
            const levelEfficiency = Math.max(0.74, 1.0 - stageStepDiscount - packStepDiscount);
            const flowSave = hasFlow ? 0.62 : 1.0;

            let penaltyMult = 1.0;
            if (this.hasBlister) penaltyMult *= 1.32;
            if (this.mentalSlumpMeters > 0) penaltyMult *= 1.22;
            if (this.isChilled) penaltyMult *= 1.40;
            if (this.isOverheated) penaltyMult *= 1.48;
            if (this.offTrackMeters > 0) penaltyMult *= 1.15;

            if (this.heartRate > 168) {
                const redlineOverload = 1.0 + Math.pow((this.heartRate - 168) / 14, 1.5);
                penaltyMult *= redlineOverload;
            }

            const noCrisis = !this.hasBlister && !this.isChilled && !this.isOverheated && this.mentalSlumpMeters <= 0;
            const flatDrain = GAME_CONFIG.player.baseDrain * Math.pow(this.targetEffort, 1.85);

            if (this.currentSlope < -0.5) {
                const d = -this.currentSlope;
                if (d < 10.0) {
                    const recoveryBell = (d * (10.0 - d)) / 25.0;
                    if (noCrisis && this.targetEffort <= 0.90 && this.heartRate < 155) {
                        const effortFactor = Math.max(0.25, 1.15 - this.targetEffort * 0.85);
                        const maxDownhillRecovery = 0.014 * (1 + (this.upgrades.weatherLevel - 1) * 0.015);
                        const recovery = maxDownhillRecovery * recoveryBell * effortFactor * dtScale;
                        this.addStamina(recovery);
                    } else {
                        const reducedDrain = flatDrain * (1.0 - recoveryBell * 0.85);
                        this.stamina = Math.max(0, this.stamina - (reducedDrain * levelEfficiency * flowSave * penaltyMult * dtScale));
                    }
                } else {
                    const downhillDrainFactor = Math.min(1.0, (d - 10.0) / 5.0);
                    const steepDownhillDrain = flatDrain * downhillDrainFactor;
                    this.stamina = Math.max(0, this.stamina - (steepDownhillDrain * levelEfficiency * flowSave * penaltyMult * dtScale));
                }
            } else {
                const canRecoverOnFlat = this.targetEffort <= 0.50 && this.currentSlope <= 1.5 && noCrisis && this.heartRate < 135;

                if (canRecoverOnFlat) {
                    const flatRecovery = 0.007 * (0.55 - this.targetEffort) * dtScale;
                    this.addStamina(flatRecovery);
                } else {
                    let drain = flatDrain;
                    if (this.currentSlope > 0) {
                        const clampedSlope = Math.min(24, this.currentSlope);
                        const uphillDrain = (clampedSlope * 0.00175) * Math.pow(this.targetEffort, 2.35);
                        drain += uphillDrain;
                    }
                    this.stamina = Math.max(0, this.stamina - (drain * levelEfficiency * flowSave * penaltyMult * dtScale));
                }
            }

            this.stepPhase += this.currentSpeed * 0.14 * dtScale;
            if (this.offTrackMeters > 0) {
                this.offTrackMeters = Math.max(0, this.offTrackMeters - distanceStepMeters * 0.85);
            }
        }

    public static drawCharacterSprite(
            ctx: CanvasRenderingContext2D,
            px: number,
            groundY: number,
            P: number,
            app: PlayerAppearance,
            stepPhase: number,
            opts?: {
                isWearingRainJacket?: boolean;
                hasFlow?: boolean;
                hasBlister?: boolean;
                isChilled?: boolean;
                isOverheated?: boolean;
                activeAction?: 'NONE' | 'DRINK' | 'EAT' | 'BOOST' | 'PLASTER' | 'CRISIS';
                showPlayerArrow?: boolean;
            }
        ) {
        const legSwing = Math.round(Math.sin(stepPhase) * 2);
        const bob = Math.abs(Math.sin(stepPhase)) > 0.65 ? P : 0;
        const py = groundY - bob;

        const isRain = opts?.isWearingRainJacket ?? false;
        const activeAction = opts?.activeAction ?? 'NONE';
        const bootColor = app.shoeColor || '#6b4730';

        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(px - P * 2, groundY, P * 5, P);
        if (opts?.showPlayerArrow) {
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(px - P * 2, groundY + P, P * 5, Math.max(2, Math.floor(P * 0.5)));
        }

        // Hinteres Bein & individuell gefärbter Schuh
        ctx.fillStyle = app.pantsColor;
        ctx.fillRect(px - legSwing * P, py - P * 3, P, P * 2);
        ctx.fillStyle = bootColor;
        ctx.fillRect(px - legSwing * P, py - P, P * 2, P);

        // Rucksack
        ctx.fillStyle = isRain ? '#d65a31' : app.packColor;
        ctx.fillRect(px - P * 3, py - P * 8, P * 2, P * 5);
        ctx.fillStyle = '#d4b86a';
        ctx.fillRect(px - P * 3, py - P * 9, P * 2, P);

        // Jacke / Oberkörper
        const torsoCol = isRain ? '#f4b942' : app.jacketColor;
        ctx.fillStyle = torsoCol;
        if (app.bodyType === 'MALE') {
            ctx.fillRect(px - P, py - P * 8, P * 3 + Math.floor(P * 0.4), P * 5);
        } else if (app.bodyType === 'FEMALE') {
            ctx.fillRect(px - P, py - P * 8, P * 3, P * 2);
            ctx.fillRect(px - P + Math.floor(P * 0.25), py - P * 6, P * 2 + Math.floor(P * 0.5), P * 2);
            ctx.fillRect(px - P, py - P * 4, P * 3, P);
        } else {
            ctx.fillRect(px - P, py - P * 8, P * 3, P * 5);
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px, py - P * 6, P * 2, P * 2);

        // Vorderes Bein & individuell gefärbter Schuh
        ctx.fillStyle = app.pantsColor;
        ctx.fillRect(px + legSwing * P, py - P * 3, P, P * 2);
        const shoePainFlash = opts?.hasBlister && Math.floor(Date.now() / 220) % 2 === 0;
        ctx.fillStyle = shoePainFlash ? '#ff4d4d' : bootColor;
        ctx.fillRect(px + legSwing * P, py - P, P * 2, P);

        // Kopf
        const headCol = opts?.isChilled ? '#9cd3eb' : (opts?.isOverheated ? '#ff7b6b' : app.skinTone);
        ctx.fillStyle = headCol;
        ctx.fillRect(px - P, py - P * 10, P * 2, P * 2);

        ctx.fillStyle = '#12100e';
        ctx.fillRect(px + Math.floor(P * 0.4), py - P * 9 - Math.floor(P * 0.3), Math.max(2, Math.floor(P * 0.35)), Math.max(2, Math.floor(P * 0.35)));

        // Frisur / Kopfbedeckung
        const hairSwing = Math.round(Math.sin(stepPhase * 1.5) * Math.max(1, Math.floor(P * 0.35)));
        if (isRain) {
            ctx.fillStyle = '#f4b942';
            ctx.fillRect(px - P * 2, py - P * 11, P * 4, P);
            ctx.fillRect(px - P * 2, py - P * 10, P, P * 2);
        } else if (app.hairStyle === 'PONYTAIL') {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P, py - P * 11, P * 2, P);
            ctx.fillRect(px - P * 2, py - P * 10 + hairSwing, P, P * 2);
            ctx.fillRect(px - P * 3, py - P * 9 + hairSwing, P, P);
        } else if (app.hairStyle === 'BUN') {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P, py - P * 11, P * 2, P);
            ctx.fillRect(px - P * 2, py - P * 12, P * 2, P * 2);
        } else if (app.hairStyle === 'LONG') {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P, py - P * 11, P * 2, P);
            ctx.fillRect(px - P * 2, py - P * 10, P, P * 3);
            ctx.fillRect(px - P, py - P * 9, P, P * 2);
        } else if (app.hairStyle === 'CURLY') {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P * 2, py - P * 12, P * 4, P * 2);
            ctx.fillRect(px - P * 2, py - P * 10, P, P * 2);
        } else if (app.hairStyle === 'SHORT') {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P, py - P * 11, P * 2, P);
            ctx.fillRect(px - P, py - P * 10, Math.floor(P * 0.6), P);
        } else if (app.hairStyle === 'HEADBAND') {
            // Haaransatz oben + farbiges Sport-Stirnband mit wehendem Band hinten
            ctx.fillStyle = '#2b1b12';
            ctx.fillRect(px - P, py - P * 11, P * 2, P);
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P, py - P * 10, P * 2, Math.max(2, Math.floor(P * 0.55)));
            ctx.fillRect(px - P * 2, py - P * 10 + hairSwing, P, P);
        } else if (app.hairStyle === 'BEANIE') {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P, py - P * 11, P * 2, P);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px - P, py - P * 12, P, P);
        } else {
            ctx.fillStyle = app.hairColor;
            ctx.fillRect(px - P, py - P * 11, P * 3, P);
        }

        if (opts?.showPlayerArrow) {
            const arrowBob = Math.round(Math.sin(Date.now() / 180) * 4);
            const arrowY = py - P * 15 + arrowBob;
            ctx.fillStyle = '#050706';
            ctx.fillRect(px - P * 2 - 2, arrowY - 2, P * 4 + 4, P + 4);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(px - P * 2, arrowY, P * 4, P);
            ctx.fillRect(px - P, arrowY + P, P * 2, P);
        }

        if (activeAction === 'DRINK') {
            ctx.fillStyle = torsoCol;
            ctx.fillRect(px + P, py - P * 9, P * 2, P);
            ctx.fillStyle = '#4da6ff';
            ctx.fillRect(px + P * 2, py - P * 11, P * 2, P * 2);
        } else if (activeAction === 'EAT') {
            ctx.fillStyle = torsoCol;
            ctx.fillRect(px + P, py - P * 9, P * 2, P);
            ctx.fillStyle = '#d67438';
            ctx.fillRect(px + P * 2, py - P * 10, P * 2, P);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(px + P * 3, py - P * 10, P, P);
        } else if (activeAction === 'PLASTER') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px + P * 2, py - P * 3, P * 3, P * 2);
            ctx.fillStyle = '#e65c4f';
            ctx.fillRect(px + P * 3, py - P * 3, P, P * 2);
        } else if (activeAction === 'BOOST') {
            ctx.fillStyle = '#c2cfd6';
            ctx.fillRect(px + P * 2, py - P * 15, Math.max(2, Math.floor(P * 0.5)), P * 8);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(px + P, py - P * 10, P * 2, P * 2);
        } else {
            const poleX = px + P * 2 - Math.round(legSwing * 0.5) * P;
            ctx.fillStyle = '#c2cfd6';
            ctx.fillRect(poleX, py - P * 7, Math.max(2, Math.floor(P * 0.45)), P * 7);
            ctx.fillStyle = app.skinTone;
            ctx.fillRect(px + P, py - P * 6, P * 2, P);
        }
    }

    public draw(ctx: CanvasRenderingContext2D, terrain: Terrain, canvasHeight: number, nightFactor: number) {
        const P = Player.SPRITE_P;
        const worldX = this.x + terrain.getOffset();
        const groundY = Math.floor(terrain.getHeightAt(worldX, canvasHeight * 0.64) / P) * P;
        const px = Math.floor(this.x / P) * P;
        const bob = Math.abs(Math.sin(this.stepPhase)) > 0.65 ? P : 0;
        const py = groundY - bob;
        const hasFlow = this.flowMetersRemaining > 0;

        ctx.save();

        if (hasFlow) {
            const pulseAlpha = 0.22 + Math.sin(Date.now() / 160) * 0.10;
            ctx.fillStyle = `rgba(255, 209, 102, ${pulseAlpha})`;
            ctx.fillRect(px - P * 4, py - P * 12, P * 9, P * 13);
        }

        if (this.mentalSlumpMeters > 0) {
            const cloudBob = Math.floor(Math.sin(Date.now() / 250) * 3);
            ctx.fillStyle = '#2b343b';
            ctx.fillRect(px - P * 3, py - P * 15 + cloudBob, P * 6, P * 2);
            ctx.fillStyle = '#525e6b';
            ctx.fillRect(px - P * 2, py - P * 16 + cloudBob, P * 4, P);
        }

        Player.drawCharacterSprite(ctx, px, groundY, P, this.appearance, this.stepPhase, {
            isWearingRainJacket: this.isWearingRainJacket,
            hasFlow,
            hasBlister: this.hasBlister,
            isChilled: this.isChilled,
            isOverheated: this.isOverheated,
            activeAction: this.actionTimer > 0 ? this.activeAction : 'NONE',
            showPlayerArrow: true
        });

        for (const bp of this.breathPuffs) {
            ctx.fillStyle = `rgba(225, 242, 248, ${bp.alpha})`;
            ctx.fillRect(Math.round(px + bp.dx), Math.round(py + bp.dy), bp.size, bp.size);
        }

        this.actionParticles.forEach(pt => {
            ctx.fillStyle = pt.color;
            ctx.fillRect(Math.round(px + pt.dx), Math.round(py + pt.dy), P, P);
        });

        if (nightFactor > 0.2) {
            ctx.fillStyle = '#fff3b0';
            ctx.fillRect(px + P, py - P * 10, P, P);

            const grad = ctx.createLinearGradient(px + P, py - P * 9, px + P * 28, py);
            grad.addColorStop(0, `rgba(255, 240, 170, ${0.42 * nightFactor})`);
            grad.addColorStop(1, 'rgba(255, 240, 170, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(px + P * 2, py - P * 10);
            ctx.lineTo(px + P * 28, py - P * 16);
            ctx.lineTo(px + P * 28, py + P * 3);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    }
}