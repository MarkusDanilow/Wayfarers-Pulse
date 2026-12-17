import type { WeatherType } from '../domain/types';
import { tr } from '../i18n/i18n';
import {
    AtmosphereRenderer,
    type AtmosphereVisualState,
    type Bird,
    type ButterflySpec,
    type CloudCluster,
    type LeafParticle,
    type RainDrop,
    type StarSpec
} from './AtmosphereRenderer';
import type { Player } from './Player';

/**
 * Simulates the 24-hour hiking clock, sun/moon cycle, weather transitions, wind gusts,
 * rainbows, shooting stars, and ambient sky particle pools; delegates drawing to AtmosphereRenderer.
 */
export class Atmosphere {
    private leaves: LeafParticle[] = [];
    private raindrops: RainDrop[] = [];
    private stars: StarSpec[] = [];
    private clouds: CloudCluster[] = [];
    private birds: Bird[] = [];
    private butterflies: ButterflySpec[] = [];
    private readonly renderer = new AtmosphereRenderer();

    private timeOfDay = 0.25;
    private currentWeather: WeatherType = 'CLEAR';
    private forecastWeather: WeatherType = 'CLEAR';
    private forecastRainBias = 0.35;
    private weatherTimer = 32;
    private windTimer = 16;
    private isWindyPhase = false;
    private windStrength = 0;
    private gustPhase = 0;

    private rainIntensity = 0;
    private mistIntensity = 0;
    private incomingWeather: 'RAIN' | 'STORM' | null = null;
    private incomingWeatherSeconds = 0;
    private incomingWarningPending = false;
    private deferredWetRequest: 'RAIN' | 'STORM' | null = null;
    private wetFrontJustArrived = false;

    private shootingStarX = -100;
    private shootingStarY = -100;
    private shootingStarTimer = 14;
    private rainbowTimer = 0;
    private rainbowJustAppeared = false;

    constructor(width: number, height: number) {
        const leafColors = ['#6b9071', '#d4b86a', '#c47335', '#8c4a32', '#4a6b53'];
        for (let i = 0; i < 36; i++) {
            const isFirefly = i < 12;
            this.leaves.push({
                x: Math.random() * width,
                y: Math.random() * height,
                size: 6,
                speedX: isFirefly ? 0.2 : (Math.random() * 0.7 + 0.25),
                speedY: isFirefly ? (Math.random() - 0.5) * 0.2 : (Math.random() * 0.4 + 0.12),
                swayOffset: Math.random() * 100,
                color: isFirefly ? '#d8ff9c' : leafColors[i % leafColors.length],
                isFirefly
            });
        }

        for (let i = 0; i < 95; i++) {
            this.raindrops.push({
                x: Math.random() * width,
                y: Math.random() * height,
                speedY: 11 + Math.random() * 6,
                speedX: -3.5 - Math.random() * 2,
                len: 12 + Math.floor(Math.random() * 10)
            });
        }

        for (let i = 0; i < 65; i++) {
            this.stars.push({
                x: Math.random() * width,
                y: Math.random() * (height * 0.52),
                blinkOffset: Math.random() * 10
            });
        }

        for (let i = 0; i < 6; i++) {
            this.clouds.push({
                x: (i / 6) * (width + 300) - 150,
                y: height * (0.07 + (i % 3) * 0.055),
                w: 110 + (i % 3) * 45,
                h: 24 + (i % 2) * 8,
                speed: 0.18 + (i % 3) * 0.08
            });
        }

        this.spawnBirds(width, height);

        const butterflyCols = ['#ffd166', '#ff8fa3', '#7cd1ff', '#f4a261'];
        for (let i = 0; i < 8; i++) {
            this.butterflies.push({
                x: Math.random() * width,
                y: height * (0.48 + Math.random() * 0.2),
                phase: Math.random() * 10,
                color: butterflyCols[i % butterflyCols.length],
                speed: 0.35 + Math.random() * 0.45
            });
        }
    }

    private spawnBirds(width: number, height: number): void {
        this.birds = [];
        for (let i = 0; i < 5; i++) {
            const startX = i < 3 ? (-120 - i * 34) : (-width * (0.6 + (i - 3) * 0.7));
            const startY = height * (0.13 + (i % 3) * 0.06) + (i * 8);
            this.birds.push({
                x: startX,
                y: startY,
                vx: 0.75 + (i > 2 ? 0.25 : 0),
                baseY: startY,
                wingPhase: i * 1.3,
                wingSpeed: 0.085,
                swayFreq: 0.0035
            });
        }
    }

    /**
     * Aligns initial weather & transition probabilities with the pre-hike StageForecast
     * shown in the Pack Editor so reading the weather report genuinely pays off!
     */
    public configureFromForecast(primaryWeather: WeatherType, rainChancePct: number): void {
        this.forecastWeather = primaryWeather;
        this.forecastRainBias = Math.max(0.08, Math.min(0.92, rainChancePct / 100));

        if (primaryWeather === 'MIST') {
            this.currentWeather = 'MIST';
            this.mistIntensity = 0.55;
            this.weatherTimer = 26 + Math.random() * 14;
        } else if (primaryWeather === 'RAIN') {
            this.currentWeather = 'CLEAR';
            this.weatherTimer = 14 + Math.random() * 10; // Rain arrives early after scenic start!
        } else if (primaryWeather === 'STORM') {
            this.currentWeather = 'MIST';
            this.mistIntensity = 0.4;
            this.weatherTimer = 12 + Math.random() * 8; // Storm rolls in quickly!
        } else {
            this.currentWeather = 'CLEAR';
            this.weatherTimer = 42 + Math.random() * 24;
        }
    }

    public update(elapsedMarchSeconds: number, dtSeconds = 0.016, allowWetFront = true): void {
        const startHourSeconds = 6 * 3600;
        const currentDaySeconds = (startHourSeconds + elapsedMarchSeconds) % 86400;
        this.timeOfDay = currentDaySeconds / 86400;
        this.gustPhase += dtSeconds * 1.35;

        this.windTimer -= dtSeconds;
        if (this.windTimer <= 0) {
            this.isWindyPhase = !this.isWindyPhase;
            this.windTimer = this.isWindyPhase ? (14 + Math.random() * 10) : (20 + Math.random() * 15);
        }

        // 10-second approaching rain/storm front telegraphing so the player puts on [3] calmly ahead of time!
        if (this.incomingWeather !== null) {
            this.incomingWeatherSeconds -= dtSeconds;
            if (this.incomingWeatherSeconds <= 0) {
                this.currentWeather = this.incomingWeather;
                this.weatherTimer = this.incomingWeather === 'STORM'
                    ? (22 + Math.random() * 14)
                    : (24 + Math.random() * 18);
                this.incomingWeather = null;
                this.incomingWeatherSeconds = 0;
                this.wetFrontJustArrived = true;
            }
        } else {
            this.weatherTimer -= dtSeconds;
            if (this.weatherTimer <= 0) {
                if (this.currentWeather === 'RAIN' || this.currentWeather === 'STORM') {
                    this.currentWeather = 'CLEAR';
                    this.isWindyPhase = false;
                    this.windTimer = 22 + Math.random() * 12;
                    this.weatherTimer = 38 + Math.random() * 25;
                    if (this.getNightFactor() < 0.4 && Math.random() < 0.75) {
                        this.rainbowTimer = 26;
                        this.rainbowJustAppeared = true;
                    }
                } else {
                    const roll = Math.random();
                    const wetThreshold = this.forecastRainBias;
                    if (roll < wetThreshold) {
                        const desiredWet: 'RAIN' | 'STORM' | null =
                            (this.forecastWeather === 'STORM' && Math.random() < 0.62)
                                ? 'STORM'
                                : ((this.forecastWeather === 'MIST' && Math.random() < 0.55)
                                    ? null
                                    : (Math.random() < 0.78 ? 'RAIN' : 'STORM'));

                        if (desiredWet === null) {
                            this.currentWeather = 'MIST';
                            this.weatherTimer = 24 + Math.random() * 16;
                        } else if (allowWetFront) {
                            this.startIncomingWetFront(desiredWet);
                        } else {
                            // Queue the wet weather front politely in EventDirector until the trail is calm!
                            this.deferredWetRequest = desiredWet;
                            this.weatherTimer = 12;
                        }
                    } else if (roll < wetThreshold + 0.16 && this.forecastWeather !== 'CLEAR') {
                        this.currentWeather = 'MIST';
                        this.weatherTimer = 22 + Math.random() * 14;
                    } else {
                        this.currentWeather = 'CLEAR';
                        this.isWindyPhase = Math.random() < 0.45;
                        this.weatherTimer = 34 + Math.random() * 22;
                    }
                }
            }
        }

        const gustWave =
            ((Math.sin(this.gustPhase) + 1) * 0.5) * 0.6 +
            ((Math.sin(this.gustPhase * 0.41) + 1) * 0.5) * 0.4;

        let targetWind = 0.0;
        if (this.incomingWeather !== null) {
            targetWind = this.incomingWeather === 'STORM' ? (0.48 + gustWave * 0.35) : (0.28 + gustWave * 0.30);
        } else if (this.currentWeather === 'CLEAR') {
            targetWind = this.isWindyPhase ? (0.18 + gustWave * 0.50) : 0.0;
        } else if (this.currentWeather === 'MIST') {
            targetWind = this.isWindyPhase ? (0.15 + gustWave * 0.35) : 0.04;
        } else if (this.currentWeather === 'RAIN') {
            targetWind = 0.30 + gustWave * 0.45;
        } else if (this.currentWeather === 'STORM') {
            targetWind = 0.60 + gustWave * 0.40;
        }

        this.windStrength += (targetWind - this.windStrength) * Math.min(1, dtSeconds * 1.6);

        const targetRain = this.currentWeather === 'STORM' ? 1.0 : (this.currentWeather === 'RAIN' ? 0.65 : 0.0);
        const targetMist = (this.currentWeather === 'MIST' || this.currentWeather === 'RAIN') ? 0.75 : 0.0;

        this.rainIntensity += (targetRain - this.rainIntensity) * 0.02;
        this.mistIntensity += (targetMist - this.mistIntensity) * 0.02;

        if (this.getNightFactor() > 0.5 && this.rainIntensity < 0.2) {
            this.shootingStarTimer -= dtSeconds;
            if (this.shootingStarTimer <= 0) {
                this.shootingStarTimer = 15 + Math.random() * 20;
                this.shootingStarX = 250 + Math.random() * 800;
                this.shootingStarY = 40 + Math.random() * 140;
            }
        }
        if (this.shootingStarX > -50) {
            this.shootingStarX -= 650 * dtSeconds;
            this.shootingStarY += 220 * dtSeconds;
        }
        if (this.rainbowTimer > 0) {
            this.rainbowTimer = Math.max(0, this.rainbowTimer - dtSeconds);
        }
    }

    public consumeRainbowAppearance(): boolean {
        if (this.rainbowJustAppeared) {
            this.rainbowJustAppeared = false;
            return true;
        }
        return false;
    }

    private startIncomingWetFront(type: 'RAIN' | 'STORM'): void {
        this.incomingWeather = type;
        this.incomingWeatherSeconds = 10.0;
        this.incomingWarningPending = true;
        this.weatherTimer = 10.5;
    }

    public consumeDeferredWetRequest(): 'RAIN' | 'STORM' | null {
        const req = this.deferredWetRequest;
        this.deferredWetRequest = null;
        return req;
    }

    public triggerQueuedWetFront(type: 'RAIN' | 'STORM'): boolean {
        if (
            this.currentWeather === 'RAIN' ||
            this.currentWeather === 'STORM' ||
            this.incomingWeather !== null
        ) {
            return false;
        }
        this.startIncomingWetFront(type);
        return true;
    }

    public consumeWetFrontJustArrived(): boolean {
        if (this.wetFrontJustArrived) {
            this.wetFrontJustArrived = false;
            return true;
        }
        return false;
    }

    public getIncomingWeather(): { type: 'RAIN' | 'STORM'; secondsLeft: number } | null {
        if (this.incomingWeather === null) return null;
        return { type: this.incomingWeather, secondsLeft: Math.max(0, Math.ceil(this.incomingWeatherSeconds)) };
    }

    public consumeIncomingWeatherWarning(): 'RAIN' | 'STORM' | null {
        if (!this.incomingWarningPending || this.incomingWeather === null) return null;
        this.incomingWarningPending = false;
        return this.incomingWeather;
    }

    public isRainbowVisible(): boolean {
        return this.rainbowTimer > 0 && this.getNightFactor() < 0.45;
    }

    public getWeather(): WeatherType { return this.currentWeather; }

    /**
     * Immediately sets weather during the playable Intro Trail so players can practice [3] Rain Jacket on cue.
     */
    public forceWeatherForIntro(weather: WeatherType): void {
        this.incomingWeather = null;
        this.incomingWeatherSeconds = 0;
        this.incomingWarningPending = false;
        this.currentWeather = weather;
        this.weatherTimer = 90;
        if (weather === 'RAIN' || weather === 'STORM') {
            this.rainIntensity = 0.72;
            this.isWindyPhase = true;
        } else {
            this.rainIntensity = 0;
            this.isWindyPhase = false;
        }
    }
    public getRainIntensity(): number { return this.rainIntensity; }
    public getWindStrength(): number { return this.windStrength; }
    public getTimeOfDay(): number { return this.timeOfDay; }

    public getWeatherLabel(): string {
        if (this.currentWeather === 'STORM') return tr('GEWITTER', 'STORM');
        if (this.currentWeather === 'RAIN') return tr('REGEN', 'RAIN');
        if (this.currentWeather === 'MIST') return tr('BERGNEBEL', 'ALPINE MIST');
        if (this.windStrength > 0.25) return tr('WINDBOEEN', 'GUSTS');
        return tr('KLAR', 'CLEAR');
    }

    public getFormattedClock(): { clock: string; phase: string; isNight: boolean } {
        const totalMinutes = Math.floor(this.timeOfDay * 24 * 60);
        const hours = Math.floor(totalMinutes / 60) % 24;
        const mins = totalMinutes % 60;
        const pad = (n: number) => n.toString().padStart(2, '0');

        let phase = tr('SONNIG', 'DAYLIGHT');
        if (hours >= 5 && hours < 8) phase = tr('MORGENROT', 'DAWN');
        else if (hours >= 8 && hours < 18) phase = tr('SONNIG', 'DAYLIGHT');
        else if (hours >= 18 && hours < 21) phase = tr('ABENDROT', 'DUSK');
        else phase = tr('NACHT', 'NIGHT');

        return {
            clock: `${pad(hours)}:${pad(mins)}`,
            phase,
            isNight: this.getNightFactor() > 0.2
        };
    }

    public getSunElevation(): number {
        return -Math.cos(this.timeOfDay * Math.PI * 2);
    }

    public getNightFactor(): number {
        const sun = this.getSunElevation();
        return Math.max(0, Math.min(1, (0.15 - sun) / 0.45));
    }

    private getVisualState(): AtmosphereVisualState {
        return {
            timeOfDay: this.timeOfDay,
            sunElevation: this.getSunElevation(),
            nightFactor: this.getNightFactor(),
            currentWeather: this.currentWeather,
            rainIntensity: this.rainIntensity,
            mistIntensity: this.mistIntensity,
            windStrength: this.windStrength,
            shootingStarX: this.shootingStarX,
            shootingStarY: this.shootingStarY,
            rainbowTimer: this.rainbowTimer,
            stars: this.stars,
            clouds: this.clouds,
            birds: this.birds,
            leaves: this.leaves,
            butterflies: this.butterflies,
            raindrops: this.raindrops
        };
    }

    public draw(ctx: CanvasRenderingContext2D, width: number, height: number, player: Player, dtScale = 1.0): void {
        this.renderer.drawBackdrop(ctx, width, height, this.getVisualState(), player.currentSpeed, dtScale);
    }

    public drawWeatherOverlay(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        dtScale = 1.0,
        player?: Player
    ): void {
        this.renderer.drawWeatherOverlay(ctx, width, height, this.getVisualState(), dtScale, player);
    }
}
