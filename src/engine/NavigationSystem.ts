import { getLandscapeThemeForLevel } from '../config/landscapeThemes';
import type { NavStatus } from '../domain/types';
import type { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import type { NavDirection } from '../ui/modals/PhoneNaviModal';

/**
 * Manages Smartphone GPX navigation junctions, junction warning countdowns,
 * and missed-turn off-track detour triggers.
 */
export class NavigationSystem {
    private readonly stageLevel: number;
    private nextNavCheckKm = 3.2;
    private junctionActive = false;
    private junctionMetersLeft = 0;
    private junctionSecondBuzzSent = false;
    private trueDirection: NavDirection = 'LEFT';
    private deferredJunctionPending = false;

    constructor(stageLevel: number) {
        this.stageLevel = stageLevel;
        this.scheduleInitialCheck();
    }

    public scheduleInitialCheck(): void {
        const theme = getLandscapeThemeForLevel(this.stageLevel);
        this.nextNavCheckKm = (theme === 'CITY' || theme === 'VILLAGE')
            ? 2.4 + Math.random() * 1.4
            : 3.6 + Math.random() * 1.8;
    }

    public getStatus(player: Player): NavStatus {
        return {
            activeJunction: this.junctionActive,
            junctionMeters: Math.max(0, Math.round(this.junctionMetersLeft)),
            offTrackMeters: Math.max(0, Math.round(player.offTrackMeters)),
            battery: Math.round(player.phoneBattery)
        };
    }

    public isJunctionActive(): boolean {
        return this.junctionActive;
    }

    public consumeDeferredJunctionRequest(): boolean {
        if (!this.deferredJunctionPending) return false;
        this.deferredJunctionPending = false;
        return true;
    }

    public triggerQueuedJunction(
        currentDistKm: number,
        targetDistanceKm: number | undefined,
        activeVpKmList: readonly number[],
        player: Player,
        onPhonePing: () => void,
        onPhoneVibration?: () => void
    ): boolean {
        if (this.junctionActive || player.offTrackMeters > 0) return false;
        const theme = getLandscapeThemeForLevel(this.stageLevel);
        this.nextNavCheckKm = currentDistKm + (
            (theme === 'CITY' || theme === 'VILLAGE')
                ? 3.8 + Math.random() * 1.6
                : 5.0 + Math.random() * 1.8
        );

        const farFromFinish = !targetDistanceKm || (targetDistanceKm - currentDistKm > 1.2);
        const farFromVp = !activeVpKmList.some(vp => Math.abs(vp - currentDistKm) < 0.75);
        if (!farFromFinish || !farFromVp) {
            return false;
        }

        const withHeadphones = player.isListeningToMusic;
        this.junctionActive = true;
        this.junctionSecondBuzzSent = false;
        this.junctionMetersLeft = withHeadphones ? 380 : 320;
        this.trueDirection = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
        player.notifySimple(
            withHeadphones
                ? tr('((📱)) VIBRIERT! ABZWEIGUNG · [H]', '((📱)) BUZZ! JUNCTION · [H]')
                : tr('📱 ABZWEIGUNG! [H] HANDY-NAVI!', '📱 JUNCTION! [H] PHONE NAVI!'),
            withHeadphones ? '#ffd166' : '#7cd1ff',
            3.4
        );
        if (withHeadphones) {
            onPhoneVibration?.();
        } else {
            onPhonePing();
        }
        return true;
    }

    public getTrueDirection(): NavDirection {
        return this.trueDirection;
    }

    public clearJunction(): void {
        this.junctionActive = false;
        this.junctionMetersLeft = 0;
        this.junctionSecondBuzzSent = false;
    }

    /**
     * Triggers an immediate generous-window GPX junction for the playable Intro Trail.
     */
    public triggerImmediateJunctionForIntro(player: Player, onAlert?: () => void): void {
        this.junctionActive = true;
        this.junctionSecondBuzzSent = false;
        this.junctionMetersLeft = 520;
        this.trueDirection = 'LEFT';
        player.notifySimple(
            tr('📱 NAVI-ABZWEIG! DRÜCKE [H]!', '📱 GPX JUNCTION! PRESS [H]!'),
            '#ffd166',
            3.2
        );
        onAlert?.();
    }

    public update(
        forwardStepMeters: number,
        currentDistKm: number,
        targetDistanceKm: number | undefined,
        activeVpKmList: readonly number[],
        player: Player,
        onPhonePing: () => void,
        onMissedJunction: () => void,
        onPhoneVibration?: () => void,
        canTriggerJunction = true
    ): void {
        if (this.junctionActive) {
            this.junctionMetersLeft -= forwardStepMeters;
            if (player.isListeningToMusic && !this.junctionSecondBuzzSent && this.junctionMetersLeft <= 170 && this.junctionMetersLeft > 20) {
                this.junctionSecondBuzzSent = true;
                onPhoneVibration?.();
            }
            if (this.junctionMetersLeft <= 0) {
                this.junctionActive = false;
                this.junctionSecondBuzzSent = false;
                const detour = 320 + Math.floor(Math.random() * 200);
                player.triggerLostDetour(detour);
                onMissedJunction();
            }
            return;
        }

        if (currentDistKm >= this.nextNavCheckKm && player.offTrackMeters <= 0) {
            if (!canTriggerJunction) {
                // Hand off politely to EventDirector so GPX junctions never collide with buddies, weather, or landmarks!
                this.deferredJunctionPending = true;
                this.nextNavCheckKm = currentDistKm + 0.85;
                return;
            }
            this.triggerQueuedJunction(
                currentDistKm,
                targetDistanceKm,
                activeVpKmList,
                player,
                onPhonePing,
                onPhoneVibration
            );
        }
    }
}
