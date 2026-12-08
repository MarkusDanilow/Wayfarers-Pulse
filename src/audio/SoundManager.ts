import type { WeatherType } from '../domain/types';
import type { SaveRepository } from '../persistence/SaveRepository';
import { AmbienceEngine, type SpatialWaterKind } from './AmbienceEngine';
import { AudioContextManager } from './AudioContextManager';
import { MenuMusicSequencer } from './MenuMusicSequencer';
import { SfxSynthesizer } from './SfxSynthesizer';
import { TrailMusicEngine, type TrailMusicContext, type TrailTrackInfo } from './TrailMusicEngine';
import { WildlifeSynthesizer } from './WildlifeSynthesizer';

export interface WorldAudioPort {
    updateSpatialWater(proximity: number, pan: number, waterType?: SpatialWaterKind | boolean): void;
    playSpotAvailableCue(pan?: number): void;
    playHikerGreeting(pan?: number): void;
    playLeafRustle(pan?: number): void;
    playOwlHoot(pan?: number): void;
    playSquirrelChatter(pan?: number): void;
    playWoodpeckerTap(pan?: number, distanceScale?: number): void;
    playRabbitHop(pan?: number): void;
    playDeerAlert(pan?: number, isIbex?: boolean): void;
}

/**
 * Unified Audio Facade (DI-owned singleton created once by App and shared with Game/Terrain),
 * preventing Web Audio AudioContext leaks across stage transitions.
 */
export class SoundManager implements WorldAudioPort {
    private readonly contextManager: AudioContextManager;
    private readonly wildlife: WildlifeSynthesizer;
    private readonly ambience: AmbienceEngine;
    private readonly menuMusic: MenuMusicSequencer;
    private readonly trailMusic: TrailMusicEngine;
    private readonly sfx: SfxSynthesizer;

    constructor(saveRepo?: SaveRepository) {
        this.contextManager = new AudioContextManager(saveRepo);
        this.wildlife = new WildlifeSynthesizer(this.contextManager);
        this.ambience = new AmbienceEngine(this.contextManager, this.wildlife);
        this.menuMusic = new MenuMusicSequencer(this.contextManager);
        this.trailMusic = new TrailMusicEngine(this.contextManager);
        this.sfx = new SfxSynthesizer(this.contextManager);
    }

    public initAudio(): void { this.contextManager.initAudio(); }
    public startMenuMusic(): void {
        this.trailMusic.stop();
        this.contextManager.setHeadphonesMode(false);
        this.menuMusic.start(false);
    }
    public stopMenuMusic(): void {
        this.contextManager.setHeadphonesMode(false);
        this.menuMusic.stop();
    }
    public startTrailChillMusic(context: TrailMusicContext = 'TRAIL'): TrailTrackInfo {
        this.contextManager.initAudio();
        this.menuMusic.stop();
        const info = this.trailMusic.start(context);
        this.contextManager.setHeadphonesMode(true);
        return info;
    }
    public stopTrailChillMusic(): void {
        this.trailMusic.stop();
        if (this.menuMusic.getIsChillMode()) this.menuMusic.stop();
        this.contextManager.setHeadphonesMode(false);
    }
    public toggleTrailChillMusic(context: TrailMusicContext = 'TRAIL'): boolean {
        this.contextManager.initAudio();
        if (this.trailMusic.getIsPlaying()) {
            this.trailMusic.stop();
            this.contextManager.setHeadphonesMode(false);
            return false;
        }
        this.menuMusic.stop();
        this.trailMusic.start(context);
        this.contextManager.setHeadphonesMode(true);
        return true;
    }
    public nextTrailTrack(): TrailTrackInfo {
        this.contextManager.initAudio();
        this.menuMusic.stop();
        const info = this.trailMusic.nextTrack();
        this.contextManager.setHeadphonesMode(true);
        return info;
    }
    public setOnTrailTrackChanged(cb?: (info: TrailTrackInfo) => void): void {
        this.trailMusic.onTrackChanged = cb;
    }
    public getCurrentTrailTrackInfo(): TrailTrackInfo { return this.trailMusic.getCurrentTrackInfo(); }
    public isTrailChillMusicPlaying(): boolean { return this.trailMusic.getIsPlaying(); }
    public isHeadphonesMuffled(): boolean { return this.contextManager.isHeadphonesMode(); }
    public toggleMusicMute(): boolean { return this.contextManager.toggleMusicMute(); }
    public getIsMusicMuted(): boolean { return this.contextManager.getIsMusicMuted(); }
    public playStartMarchMelody(): void { this.menuMusic.playStartMarchMelody(); }

    public stopAllAmbience(): void { this.ambience.stopAll(); }
    public resumeAmbience(): void { this.ambience.resume(); }
    public updateAmbience(dt: number, isNight: boolean, weather: WeatherType, rainIntensity: number, windStrength = 0): void {
        this.ambience.updateAmbience(dt, isNight, weather, rainIntensity, windStrength);
    }
    public updateSpatialWater(proximity: number, pan: number, waterType: SpatialWaterKind | boolean = 'STREAM'): void {
        this.ambience.updateSpatialWater(proximity, pan, waterType);
    }

    public playVictoryFanfare(): void { this.sfx.playVictoryFanfare(); }
    public playKarmaBoostSound(): void { this.sfx.playKarmaBoostSound(); }
    public playFlowZoneEnter(): void { this.sfx.playFlowZoneEnter(); }
    public playHeartbeat(intensity = 0.5): void { this.sfx.playHeartbeat(intensity); }
    public playStepSound(effort = 1.0): void { this.sfx.playStepSound(effort); }
    public playSpotAvailableCue(pan = 0.2): void { this.sfx.playSpotAvailableCue(pan); }
    public playHikerGreeting(pan = 0.25): void { this.sfx.playHikerGreeting(pan); }
    public playPlasterSound(): void { this.sfx.playPlasterSound(); }
    public playNegativeEventSound(): void { this.sfx.playNegativeEventSound(); }
    public playDrinkSound(): void { this.sfx.playDrinkSound(); }
    public playEatSound(): void { this.sfx.playEatSound(); }
    public playBoostFanfare(): void { this.sfx.playBoostFanfare(); }
    public playJacketZip(puttingOn: boolean): void { this.sfx.playJacketZip(puttingOn); }
    public playChime(): void { this.sfx.playChime(); }
    public playDiscoveryChime(pan = 0): void { this.sfx.playDiscoveryChime(pan); }
    public playCameraShutter(): void { this.sfx.playCameraShutter(); }
    public playPhonePing(): void { this.sfx.playPhonePing(); }
    public playPhoneVibration(): void { this.sfx.playPhoneVibration(); }

    public playCricketChirp(pan = 0.2): void { this.wildlife.playCricketChirp(pan); }
    public playThunder(): void { this.wildlife.playThunder(); }
    public playLeafRustle(pan = 0): void { this.wildlife.playLeafRustle(pan); }
    public playBirdSong(pan?: number): void { this.wildlife.playBirdSong(pan); }
    public playOwlHoot(pan = 0): void { this.wildlife.playOwlHoot(pan); }
    public playWoodpeckerTap(pan = 0, distanceScale = 1.0): void { this.wildlife.playWoodpeckerTap(pan, distanceScale); }
    public playSquirrelChatter(pan = 0): void { this.wildlife.playSquirrelChatter(pan); }
    public playRabbitHop(pan = 0): void { this.wildlife.playRabbitHop(pan); }
    public playDeerAlert(pan = 0, isIbex = false): void { this.wildlife.playDeerAlert(pan, isIbex); }

    public dispose(): void {
        this.contextManager.setHeadphonesMode(false);
        this.trailMusic.stop();
        this.menuMusic.stop();
        this.ambience.stopAll();
        this.contextManager.dispose();
    }
}
