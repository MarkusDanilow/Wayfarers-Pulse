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
    private trueDirection: NavDirection = 'LEFT';

    constructor(stageLevel: number) {
        this.stageLevel = stageLevel;
        this.scheduleInitialCheck();
    }

    public scheduleInitialCheck(): void {
        const theme = getLandscapeThemeForLevel(this.stageLevel);
        this.nextNavCheckKm = (theme === 'CITY' || theme === 'VILLAGE')
            ? 2.2 + Math.random() * 1.4
            : 3.1 + Math.random() * 1.8;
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

    public getTrueDirection(): NavDirection {
        return this.trueDirection;
    }

    public clearJunction(): void {
        this.junctionActive = false;
        this.junctionMetersLeft = 0;
    }

    public update(
        forwardStepMeters: number,
        currentDistKm: number,
        targetDistanceKm: number | undefined,
        activeVpKmList: readonly number[],
        player: Player,
        onPhonePing: () => void,
        onMissedJunction: () => void
    ): void {
        if (this.junctionActive) {
            this.junctionMetersLeft -= forwardStepMeters;
            if (this.junctionMetersLeft <= 0) {
                this.junctionActive = false;
                const detour = 320 + Math.floor(Math.random() * 200);
                player.triggerLostDetour(detour);
                onMissedJunction();
            }
            return;
        }

        if (currentDistKm >= this.nextNavCheckKm && player.offTrackMeters <= 0) {
            const theme = getLandscapeThemeForLevel(this.stageLevel);
            this.nextNavCheckKm = currentDistKm + (
                (theme === 'CITY' || theme === 'VILLAGE')
                    ? 2.5 + Math.random() * 1.8
                    : 3.6 + Math.random() * 2.2
            );

            const farFromFinish = !targetDistanceKm || (targetDistanceKm - currentDistKm > 1.2);
            const farFromVp = !activeVpKmList.some(vp => Math.abs(vp - currentDistKm) < 0.7);

            if (farFromFinish && farFromVp) {
                this.junctionActive = true;
                this.junctionMetersLeft = 230;
                this.trueDirection = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
                player.notifySimple(
                    tr('📱 ABZWEIGUNG! [N] HANDY-NAVI CHECKEN!', '📱 JUNCTION! PRESS [N] FOR PHONE NAVI!'),
                    '#7cd1ff',
                    3.0
                );
                onPhonePing();
            }
        }
    }
}
