import type { TrailTrackInfo } from '../../audio/TrailMusicEngine';
import { GAME_CONFIG } from '../../config/gameConfig';
import type { NavStatus } from '../../domain/types';
import type { Atmosphere } from '../../entities/Atmosphere';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { formatHoursMinutes } from '../../utils/math';
import type { Terrain } from '../../world/Terrain';
import { HudPrimitives } from './HudPrimitives';

export interface HudGameSnapshot {
    targetDistanceKm?: number;
    maxTimeSeconds?: number;
    fps: number;
    atmosphere: Atmosphere;
    navStatus: NavStatus;
    benchRestSeconds?: number;
    trailMusicOn?: boolean;
    trailTrack?: TrailTrackInfo;
    pureCinemaHud?: boolean;
}

interface ActionAlert {
    keyLabel: string;
    message: string;
    borderCol: string;
    textCol: string;
    urgent: boolean;
}

/**
 * Ultra-minimal, immersive frosted-pine HUD designed to keep 85%+ of the viewport pure 16-bit landscape.
 * Pairs with diegetic on-hiker indicators (gait posture, ground Flow ring, sweat/fatigue micro-bar)
 * and supports [TAB] Pure Cinema Mode hiding all persistent corner chrome.
 */
export class HUD {
    private lastUpdate = 0;
    private cachedDistance = '0.0';
    private cachedSlope = 0;
    private cachedTime = '00:00';
    private smoothedSpeedKmH = 0;
    private lastEtaUpdate = 0;
    private readonly ui = new HudPrimitives();

    public draw(
        ctx: CanvasRenderingContext2D,
        player: Player,
        terrain: Terrain,
        width: number,
        height: number,
        snapshot: HudGameSnapshot
    ): void {
        ctx.save();
        ctx.imageSmoothingEnabled = false;

        const uiWidth = Math.min(width, GAME_CONFIG.ui.maxHudWidth);
        const offsetX = Math.floor((width - uiWidth) / 2);
        const pureCinema = Boolean(snapshot.pureCinemaHud);

        this.updateTelemetryCache(player, terrain);

        // Top-Center Action Alert always remains active for critical turns/weather/crises (even in Cinema Mode!)
        this.drawTopActionAlert(ctx, player, terrain, snapshot, offsetX, uiWidth, pureCinema);

        if (!pureCinema) {
            this.drawMinimalTopLeftPill(ctx, player, snapshot, offsetX);
            this.drawMinimalTopRightPill(ctx, terrain, player, snapshot, offsetX, uiWidth);
            this.drawMinimalBottomDock(ctx, width, height, player, snapshot, offsetX, uiWidth);
        } else if (snapshot.benchRestSeconds !== undefined) {
            this.drawBenchRestBar(ctx, width, height, player, snapshot);
        } else {
            // Whisper-faint corner reminder so the player always knows how to bring the minimal HUD back
            ctx.save();
            ctx.globalAlpha = 0.42;
            this.ui.drawPixelText(ctx, '[TAB] HUD', offsetX + 18, height - 28, 2, '#d8e3dc', 'left');
            ctx.restore();
        }

        if (player.photoFlashTimer > 0) {
            this.drawCameraShutterOverlay(ctx, width, height, player.photoFlashTimer);
        }

        ctx.restore();
    }

    private updateTelemetryCache(player: Player, terrain: Terrain): void {
        const now = Date.now();
        if (now - this.lastUpdate <= 220) return;
        this.lastUpdate = now;

        const walkedKm = terrain.getOffset() / 1000;
        this.cachedDistance = walkedKm.toFixed(1);
        this.cachedSlope = Math.round(player.currentSlope);

        const hours = Math.floor(player.elapsedSeconds / 3600);
        const minutes = Math.floor((player.elapsedSeconds % 3600) / 60);
        const pad = (n: number) => n.toString().padStart(2, '0');
        this.cachedTime = `${pad(hours)}:${pad(minutes)}`;
    }

    private drawGlassPill(
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        accentCol: string,
        bgAlpha = 0.74
    ): void {
        ctx.fillStyle = 'rgba(5, 8, 7, 0.70)';
        ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        ctx.fillStyle = `rgba(11, 18, 15, ${bgAlpha.toFixed(2)})`;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
        ctx.fillRect(x, y, w, 2);
        ctx.fillStyle = accentCol;
        ctx.fillRect(x, y, 4, h);
        ctx.fillRect(x, y + h - 2, w, 2);
    }

    private drawCameraShutterOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, flashTimer: number): void {
        const flashAlpha = Math.min(0.65, (flashTimer / 0.28) * 0.65);
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(2)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        const pad = 28;
        const b = 34;
        ctx.beginPath();
        ctx.moveTo(pad, pad + b); ctx.lineTo(pad, pad); ctx.lineTo(pad + b, pad);
        ctx.moveTo(width - pad - b, pad); ctx.lineTo(width - pad, pad); ctx.lineTo(width - pad, pad + b);
        ctx.moveTo(pad, height - pad - b); ctx.lineTo(pad, height - pad); ctx.lineTo(pad + b, height - pad);
        ctx.moveTo(width - pad - b, height - pad); ctx.lineTo(width - pad, height - pad); ctx.lineTo(width - pad, height - pad - b);
        ctx.stroke();
    }

    /**
     * Single prioritized top-center alert banner (invisible ~85% of the time!).
     * Announces GPX junctions (with headphone buzz-shake), 10-second approaching rain/storm fronts,
     * active crises, and imminent Aid Stations.
     */
    private drawTopActionAlert(
        ctx: CanvasRenderingContext2D,
        player: Player,
        terrain: Terrain,
        snapshot: HudGameSnapshot,
        offsetX: number,
        uiWidth: number,
        pureCinema: boolean
    ): void {
        const nav = snapshot.navStatus;
        if (snapshot.benchRestSeconds !== undefined) return;
        const weather = snapshot.atmosphere.getWeather();
        const incomingWeather = snapshot.atmosphere.getIncomingWeather();
        const isWet = weather === 'RAIN' || weather === 'STORM';

        let alert: ActionAlert | null = null;
        if (nav.offTrackMeters > 0) {
            alert = {
                keyLabel: 'H',
                message: tr(`VERLAUFEN (${nav.offTrackMeters}M) - HANDY`, `OFF TRACK (${nav.offTrackMeters}M) - PHONE`),
                borderCol: '#ff6b5b',
                textCol: '#ffd166',
                urgent: true
            };
        } else if (nav.activeJunction) {
            const buzzMode = Boolean(snapshot.trailMusicOn);
            alert = {
                keyLabel: 'H',
                message: buzzMode
                    ? tr(`VIBRIERT! ABZWEIG ${nav.junctionMeters}M`, `BUZZ! JUNCTION ${nav.junctionMeters}M`)
                    : tr(`ABZWEIGUNG ${nav.junctionMeters}M - HANDY`, `JUNCTION ${nav.junctionMeters}M - PHONE`),
                borderCol: '#ffd166',
                textCol: buzzMode ? '#ffd166' : '#ffffff',
                urgent: true
            };
        } else if (player.hasBlister) {
            alert = {
                keyLabel: '4',
                message: tr('BLASE AM FUSS - PFLASTER', 'FOOT BLISTER - PLASTER'),
                borderCol: '#ff6b5b',
                textCol: '#ff8a80',
                urgent: true
            };
        } else if (player.isChilled) {
            alert = {
                keyLabel: '3',
                message: tr('UNTERKÜHLT - JACKE AN', 'CHILLED - JACKET ON'),
                borderCol: '#7cd1ff',
                textCol: '#b3ecff',
                urgent: true
            };
        } else if (player.isOverheated) {
            alert = {
                keyLabel: '3',
                message: tr('HITZESTAU - JACKE AUS', 'OVERHEATED - JACKET OFF'),
                borderCol: '#ff6b5b',
                textCol: '#ffd166',
                urgent: true
            };
        } else if (incomingWeather && !player.isWearingRainJacket && player.hasPackedRainJacket) {
            const sec = incomingWeather.secondsLeft;
            alert = {
                keyLabel: '3',
                message: incomingWeather.type === 'STORM'
                    ? tr(`GEWITTER IN ${sec}S - JACKE BEREIT`, `STORM IN ${sec}S - PUT ON JACKET`)
                    : tr(`REGEN IN ${sec}S - JACKE BEREIT`, `RAIN IN ${sec}S - PUT ON JACKET`),
                borderCol: '#7cd1ff',
                textCol: '#d4f3ff',
                urgent: true
            };
        } else if (player.mentalSlumpMeters > 0) {
            alert = {
                keyLabel: '2',
                message: tr('MENTAL-TIEF - RIEGEL ESSEN', 'MENTAL SLUMP - EAT SNACK'),
                borderCol: '#e09f3e',
                textCol: '#ffd166',
                urgent: false
            };
        } else if (isWet && !player.isWearingRainJacket && player.hasPackedRainJacket) {
            alert = {
                keyLabel: '3',
                message: tr('REGEN - JACKE ANZIEHEN', 'RAINING - PUT ON JACKET'),
                borderCol: '#7cd1ff',
                textCol: '#d4f3ff',
                urgent: false
            };
        } else if (!pureCinema) {
            const currentDistKm = terrain.getOffset() / 1000;
            const nextVpKm = terrain.getActiveVpList().find(vp => vp > currentDistKm);
            if (nextVpKm !== undefined) {
                const distToVpM = Math.round((nextVpKm - currentDistKm) * 1000);
                if (distToVpM > 0 && distToVpM <= 550) {
                    const vpNum = terrain.getVpNumber(nextVpKm);
                    alert = {
                        keyLabel: `VP${vpNum}`,
                        message: tr(
                            `VERPFLEGUNG IN ${distToVpM}M (KM ${nextVpKm})`,
                            `AID STATION IN ${distToVpM}M (KM ${nextVpKm})`
                        ),
                        borderCol: '#7cd1ff',
                        textCol: '#ffd166',
                        urgent: distToVpM <= 240
                    };
                }
            }
        }

        if (!alert) return;
        if (pureCinema && !alert.urgent) return;

        const leftBound = offsetX + 350;
        const rightBound = offsetX + uiWidth - 350;
        const availW = rightBound - leftBound;
        if (availW < 240) return;

        const capW = Math.max(28, alert.keyLabel.length * 14 + 12);
        const msgWidthPx = alert.message.length * 12;
        const boxW = Math.min(availW, Math.max(280, msgWidthPx + capW + 46));
        const boxH = 42;

        const isBuzzingJunction = Boolean(nav.activeJunction && snapshot.trailMusicOn);
        const nowMs = Date.now();
        const buzzPhase = nowMs % 1050;
        const inBuzzPulse = isBuzzingJunction && ((buzzPhase < 160) || (buzzPhase >= 230 && buzzPhase < 390));
        const shakeX = inBuzzPulse ? (Math.floor(nowMs / 32) % 2 === 0 ? -3 : 3) : 0;
        const boxX = leftBound + Math.floor((availW - boxW) / 2) + shakeX;
        const boxY = 16;

        const pulse = (alert.urgent && Math.floor(nowMs / 340) % 2 === 0) || inBuzzPulse;
        if (inBuzzPulse) {
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(boxX - 9, boxY + 9, 3, 24);
            ctx.fillRect(boxX - 15, boxY + 14, 3, 14);
            ctx.fillRect(boxX + boxW + 6, boxY + 9, 3, 24);
            ctx.fillRect(boxX + boxW + 12, boxY + 14, 3, 14);
        }

        this.drawGlassPill(ctx, boxX, boxY, boxW, boxH, pulse ? '#ffffff' : alert.borderCol, 0.86);

        const capX = boxX + 12;
        const capY = boxY + 8;
        const capH = 25;
        ctx.fillStyle = '#070a09';
        ctx.fillRect(capX, capY + 2, capW, capH);
        ctx.fillStyle = alert.borderCol;
        ctx.fillRect(capX, capY, capW, capH - 2);
        this.ui.drawPixelText(ctx, alert.keyLabel, capX + Math.floor(capW / 2), capY + 5, 2, '#0a0e0c', 'center');

        const textCenterX = capX + capW + Math.floor((boxW - capW - 18) / 2);
        this.ui.drawPixelText(ctx, alert.message, textCenterX, boxY + 14, 2, alert.textCol, 'center');
    }

    /**
     * Compact Top-Left Vital Pill (316 x 52): Stamina + 3-Gait indicator + Pulse + Flow/Clock.
     */
    private drawMinimalTopLeftPill(
        ctx: CanvasRenderingContext2D,
        player: Player,
        snapshot: HudGameSnapshot,
        offsetX: number
    ): void {
        const x = offsetX + 18;
        const y = 16;
        const w = 316;
        const h = 52;

        const staminaPct = Math.max(0, Math.min(1, player.stamina / GAME_CONFIG.player.baseStamina));
        const capPct = Math.max(0, Math.min(1, player.maxStaminaCap / GAME_CONFIG.player.baseStamina));
        const bpm = Math.round(player.heartRate);
        const isRedline = bpm >= 168;
        const isElevated = bpm >= 148 && bpm < 168;

        const accent = player.glideSeconds > 0
            ? '#7cd1ff'
            : (player.isInFlowZone ? '#ffd166' : (isRedline ? '#ff595e' : '#588c5c'));
        this.drawGlassPill(ctx, x, y, w, h, accent, 0.72);

        // Row 1: Compact segmented Stamina + MAX-Cap bar | % | Tactile Gait badge
        const barX = x + 14;
        const barY = y + 10;
        const barW = 152;
        const barH = 12;
        ctx.fillStyle = '#121a16';
        ctx.fillRect(barX, barY, barW, barH);
        // Locked fatigued cap region on right end
        const capW = Math.round(barW * capPct);
        if (capW < barW) {
            ctx.fillStyle = '#381a1a';
            ctx.fillRect(barX + capW, barY, barW - capW, barH);
        }
        const fillCol = staminaPct < 0.25 ? '#e65c4f' : (staminaPct < 0.5 ? '#f4b942' : '#8cb369');
        const fillW = Math.round(barW * staminaPct);
        if (fillW > 0) {
            ctx.fillStyle = fillCol;
            ctx.fillRect(barX, barY, fillW, barH);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.fillRect(barX, barY, fillW, 3);
        }

        this.ui.drawPixelText(ctx, `${Math.round(staminaPct * 100)}%`, barX + barW + 8, y + 9, 2, '#f4f8f5', 'left');

        const gaitLabel = player.gait === 'REST'
            ? tr('LOCKER', 'EASY')
            : (player.gait === 'RUSH' ? 'RUSH' : tr('TRAIL', 'TRAIL'));
        const gaitCol = player.gait === 'REST' ? '#a3d977' : (player.gait === 'RUSH' ? '#ffd166' : '#cfe3d2');
        this.ui.drawPixelText(ctx, gaitLabel, x + w - 12, y + 9, 2, gaitCol, 'right');

        // Row 2: Tiny beating heart + BPM | Dynamic Flow / Glide / Clock
        const isBeatPeak = Math.sin(player.heartPhase) > 0.65;
        this.ui.drawBeatingHeart(ctx, x + 22, y + 36, isBeatPeak, isRedline ? '#ff4d4d' : '#e65c4f');
        const bpmCol = isRedline ? '#ff595e' : (isElevated ? '#ffd166' : '#a3d977');
        this.ui.drawPixelText(ctx, `${bpm} BPM`, x + 36, y + 30, 2, bpmCol, 'left');

        const timeInfo = snapshot.atmosphere.getFormattedClock();
        let rightStatus = timeInfo.clock;
        let rightCol = '#b8ccb9';
        if (player.glideSeconds > 0) {
            rightStatus = tr('GLEITEN!', 'GLIDE!');
            rightCol = '#7cd1ff';
        } else if (player.isInFlowZone) {
            rightStatus = tr('★ IM FLOW', '★ IN FLOW');
            rightCol = '#ffd166';
        } else if (player.flowFreezeSeconds > 0 && player.zoneCharge > 10) {
            rightStatus = 'FLOW HOLD';
            rightCol = '#9be4ff';
        }
        this.ui.drawPixelText(ctx, rightStatus, x + w - 12, y + 30, 2, rightCol, 'right');
    }

    /**
     * Compact Top-Right Trail Pill (316 x 62): Distance, Slope, Thin VP Progress Line & ETA —
     * leaves 88% of the sky & landmarks completely unobstructed!
     */
    private drawMinimalTopRightPill(
        ctx: CanvasRenderingContext2D,
        terrain: Terrain,
        player: Player,
        snapshot: HudGameSnapshot,
        offsetX: number,
        uiWidth: number
    ): void {
        const w = 316;
        const h = snapshot.targetDistanceKm !== undefined ? 62 : 46;
        const x = offsetX + uiWidth - w - 18;
        const y = 16;

        const absSlope = Math.abs(this.cachedSlope);
        let slopeCol = '#a3d977';
        if (this.cachedSlope <= -10) slopeCol = '#f48c42';
        else if (this.cachedSlope >= 12) slopeCol = '#ff6b5b';
        else if (this.cachedSlope >= 4) slopeCol = '#ffd166';

        this.drawGlassPill(ctx, x, y, w, h, slopeCol, 0.72);

        const hasEvent = snapshot.targetDistanceKm !== undefined;
        const distTxt = hasEvent
            ? `${this.cachedDistance}/${snapshot.targetDistanceKm} KM`
            : `${this.cachedDistance} KM`;
        this.ui.drawPixelText(ctx, distTxt, x + 14, y + 9, 2, '#ffffff', 'left');

        const slopePrefix = this.cachedSlope > 1 ? '+' : (this.cachedSlope < -1 ? '-' : '=');
        const slopeTxt = `${slopePrefix}${absSlope}%`;
        this.ui.drawPixelText(ctx, `${slopeTxt}  ${this.cachedTime}`, x + w - 12, y + 9, 2, slopeCol, 'right');

        if (!hasEvent || snapshot.targetDistanceKm === undefined || snapshot.maxTimeSeconds === undefined) return;

        const targetDist = snapshot.targetDistanceKm;
        const maxTime = snapshot.maxTimeSeconds;
        const walkedKm = terrain.getOffset() / 1000;
        const remainingDist = Math.max(0, targetDist - walkedKm);
        const progressPct = Math.min(1, walkedKm / Math.max(0.1, targetDist));

        // Slim route progress track with VP dots & finish pin
        const pbX = x + 14;
        const pbY = y + 29;
        const pbW = w - 26;
        const pbH = 6;
        ctx.fillStyle = '#121a16';
        ctx.fillRect(pbX, pbY, pbW, pbH);
        ctx.fillStyle = '#8cb369';
        ctx.fillRect(pbX, pbY, Math.round(pbW * progressPct), pbH);

        const vps = terrain.getActiveVpList();
        const nextVpKm = vps.find(vp => vp > walkedKm);
        for (const vpKm of vps) {
            const vx = pbX + Math.round((vpKm / targetDist) * pbW);
            const passed = walkedKm >= vpKm;
            ctx.fillStyle = passed ? '#a3d977' : (vpKm === nextVpKm ? '#7cd1ff' : '#43799c');
            ctx.fillRect(vx - 1, pbY - 2, 3, pbH + 4);
        }
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(pbX + pbW - 3, pbY - 2, 3, pbH + 4);

        // Row 3: Next VP distance | Color-coded ETA vs Limit
        const leftMeta = nextVpKm !== undefined
            ? `VP${terrain.getVpNumber(nextVpKm)}: ${Math.max(0.1, nextVpKm - walkedKm).toFixed(1)}KM`
            : tr(`ZIEL: ${remainingDist.toFixed(1)}KM`, `END: ${remainingDist.toFixed(1)}KM`);
        this.ui.drawPixelText(ctx, leftMeta, x + 14, y + 42, 2, nextVpKm !== undefined ? '#7cd1ff' : '#ffd166', 'left');

        const now = Date.now();
        const movingElapsed = Math.max(0, player.elapsedSeconds - player.vpBreakSeconds);
        const avgMovingKmH = movingElapsed > 60 ? (walkedKm / (movingElapsed / 3600)) : player.getPaceKmH();
        const blendedKmH = avgMovingKmH * 0.65 + player.getPaceKmH() * 0.35;
        if (now - this.lastEtaUpdate > 2000 || this.smoothedSpeedKmH === 0) {
            this.lastEtaUpdate = now;
            this.smoothedSpeedKmH = this.smoothedSpeedKmH === 0
                ? blendedKmH
                : this.smoothedSpeedKmH * 0.75 + blendedKmH * 0.25;
        }
        const projectedSec = player.elapsedSeconds + (remainingDist / Math.max(1.5, this.smoothedSpeedKmH)) * 3600;
        const etaCol = projectedSec > maxTime ? '#ff6b5b' : '#a3d977';
        this.ui.drawPixelText(ctx, `ETA ${formatHoursMinutes(projectedSec, 'H')}`, x + w - 12, y + 42, 2, etaCol, 'right');
    }

    /**
     * Ultra-slim floating Bottom Icon Dock (42px tall) combining compact gear chips,
     * GPX Phone, Camera, and Live 6-Song Music controls without blocking the foreground trail.
     */
    private drawMinimalBottomDock(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        player: Player,
        snapshot: HudGameSnapshot,
        offsetX: number,
        uiWidth: number
    ): void {
        if (snapshot.benchRestSeconds !== undefined) {
            this.drawBenchRestBar(ctx, width, height, player, snapshot);
            return;
        }

        // Whisper-light corner helpers ([ESC]/[TAB] left, FPS right)
        ctx.save();
        ctx.globalAlpha = 0.65;
        this.ui.drawPixelText(ctx, '[ESC]  [TAB]', offsetX + 18, height - 34, 2, '#c8d8cc', 'left');
        const fpsCol = snapshot.fps >= 45 ? '#a3d977' : (snapshot.fps >= 30 ? '#ffd166' : '#ff6b5b');
        this.ui.drawPixelText(ctx, `${snapshot.fps} FPS`, offsetX + uiWidth - 18, height - 34, 2, fpsCol, 'right');
        ctx.restore();

        const dockW = Math.min(width - 280, 948);
        if (dockW < 520) return;
        const dockH = 42;
        const dockX = Math.floor((width - dockW) / 2);
        const dockY = height - dockH - 14;

        const weather = snapshot.atmosphere.getWeather();
        const isWet = weather === 'RAIN' || weather === 'STORM';
        const incomingWet = snapshot.atmosphere.getIncomingWeather() !== null;
        const hasCrisis = player.hasBlister || player.isChilled || player.isOverheated;
        const musicOn = Boolean(snapshot.trailMusicOn);

        const dockAccent = hasCrisis
            ? '#e65c4f'
            : (player.isInFlowZone || musicOn ? '#ffd166' : '#4a6b53');
        this.drawGlassPill(ctx, dockX, dockY, dockW, dockH, dockAccent, 0.76);

        const pulse = Math.floor(Date.now() / 320) % 2 === 0;
        const spotlight = (sx: number, sw: number, rgb: string) => {
            ctx.fillStyle = `rgba(${rgb}, ${pulse ? '0.26' : '0.13'})`;
            ctx.fillRect(sx, dockY + 4, sw, dockH - 8);
        };

        const rowY = dockY + 14;

        // 1. Water [1]
        if (player.stamina < 48 && player.waterCharges > 0) spotlight(dockX + 8, 78, '124, 209, 255');
        const s1X = dockX + 14;
        ctx.fillStyle = player.waterCharges > 0 ? '#4da6ff' : '#32404a';
        ctx.fillRect(s1X, dockY + 14, 9, 14);
        ctx.fillStyle = '#a36b46';
        ctx.fillRect(s1X + 2, dockY + 11, 5, 3);
        this.ui.drawPixelText(ctx, `[1]${player.waterCharges}`, s1X + 14, rowY, 2, player.waterCharges > 0 ? '#d8f1ff' : '#6c7a72', 'left');

        // 2. Snack [2]
        if ((player.mentalSlumpMeters > 0 || player.stamina < 40) && player.snackCharges > 0) spotlight(dockX + 92, 78, '255, 209, 102');
        const s2X = dockX + 98;
        ctx.fillStyle = player.snackCharges > 0 ? '#d67438' : '#3a3029';
        ctx.fillRect(s2X, dockY + 12, 9, 16);
        ctx.fillStyle = player.snackCharges > 0 ? '#ffd166' : '#54463c';
        ctx.fillRect(s2X + 1, dockY + 16, 7, 4);
        this.ui.drawPixelText(ctx, `[2]${player.snackCharges}`, s2X + 14, rowY, 2, player.snackCharges > 0 ? '#fff0c2' : '#6c7a72', 'left');

        // 3. Rain Jacket [3]
        const needJacketToggle = player.hasPackedRainJacket && (
            ((isWet || incomingWet) && !player.isWearingRainJacket) ||
            (weather === 'CLEAR' && !incomingWet && player.isWearingRainJacket)
        );
        if (needJacketToggle) spotlight(dockX + 174, 98, '255, 107, 91');
        const s3X = dockX + 180;
        ctx.fillStyle = !player.hasPackedRainJacket ? '#2d363b' : (player.isWearingRainJacket ? '#f4b942' : '#485a66');
        ctx.fillRect(s3X, dockY + 12, 10, 16);
        const jacketShort = !player.hasPackedRainJacket
            ? '--'
            : (player.isWearingRainJacket ? tr('AN', 'ON') : 'OK');
        const jacketCol = needJacketToggle
            ? '#ff7d70'
            : (player.isWearingRainJacket ? '#ffd166' : (player.hasPackedRainJacket ? '#a3d977' : '#6c7a72'));
        this.ui.drawPixelText(ctx, `[3]${jacketShort}`, s3X + 14, rowY, 2, jacketCol, 'left');

        // 4. Plaster [4]
        if (player.hasBlister && player.plasterCharges > 0) spotlight(dockX + 276, 80, '255, 107, 91');
        const s4X = dockX + 282;
        ctx.fillStyle = player.plasterCharges > 0 ? '#f2e8cf' : '#3b3530';
        ctx.fillRect(s4X, dockY + 13, 10, 14);
        ctx.fillStyle = player.hasBlister ? '#ff4d4d' : (player.plasterCharges > 0 ? '#e65c4f' : '#594e47');
        ctx.fillRect(s4X + 4, dockY + 15, 2, 10);
        ctx.fillRect(s4X + 2, dockY + 19, 6, 2);
        this.ui.drawPixelText(
            ctx,
            `[4]${player.plasterCharges}`,
            s4X + 14,
            rowY,
            2,
            player.hasBlister ? '#ff6b5b' : (player.plasterCharges > 0 ? '#d6ebd2' : '#6c7a72'),
            'left'
        );

        // Subtle divider 1
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(dockX + 366, dockY + 8, 2, dockH - 16);

        // 5. GPX Phone [H] + Photo [F]
        const nav = snapshot.navStatus;
        const phoneUrgent = nav.activeJunction || nav.offTrackMeters > 0;
        if (phoneUrgent) spotlight(dockX + 374, 96, '255, 209, 102');
        this.ui.drawPixelText(
            ctx,
            `[H] ${nav.battery}%`,
            dockX + 380,
            rowY,
            2,
            nav.battery <= 15 ? '#ff6b5b' : (phoneUrgent ? '#ffd166' : '#7cd1ff'),
            'left'
        );

        this.ui.drawPixelText(
            ctx,
            `[F] ${player.capturedPhotos.length}/${player.maxPhotosPerStage}`,
            dockX + 478,
            rowY,
            2,
            '#ffd166',
            'left'
        );

        // Subtle divider 2
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(dockX + 576, dockY + 8, 2, dockH - 16);

        // 6. Live 6-Song Music [M] + Next Track [N] >>
        const track = snapshot.trailTrack;
        const musicLabel = musicOn && track
            ? `[M] ${track.index + 1}/${track.total} ${track.shortTitle}`
            : tr('[M] MUSIK AUS', '[M] MUSIC OFF');
        this.ui.drawPixelText(ctx, musicLabel, dockX + 590, rowY, 2, musicOn ? '#ffd166' : '#8fa698', 'left');
        this.ui.drawPixelText(
            ctx,
            '[N] >>',
            dockX + dockW - 14,
            rowY,
            2,
            musicOn ? '#7cd1ff' : '#6f8778',
            'right'
        );
    }

    private drawBenchRestBar(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        player: Player,
        snapshot: HudGameSnapshot
    ): void {
        const benchW = Math.min(width - 60, 840);
        const benchH = 68;
        const benchX = Math.floor((width - benchW) / 2);
        const benchY = height - benchH - 16;
        const musicOn = Boolean(snapshot.trailMusicOn);
        const track = snapshot.trailTrack;
        const sec = Math.floor(snapshot.benchRestSeconds ?? 0);
        const mm = Math.floor(sec / 60).toString().padStart(2, '0');
        const ss = (sec % 60).toString().padStart(2, '0');

        this.drawGlassPill(ctx, benchX, benchY, benchW, benchH, musicOn ? '#ffd166' : '#a3d977', 0.84);
        const headerTxt = musicOn && track
            ? tr(
                `BANK-PAUSE ${mm}:${ss} - ${track.index + 1}/${track.total} ${track.shortTitle} (${track.moodLabel})`,
                `BENCH REST ${mm}:${ss} - ${track.index + 1}/${track.total} ${track.shortTitle} (${track.moodLabel})`
            )
            : tr(
                `PAUSE AUF DER BANK - ${mm}:${ss} - ${Math.round(player.heartRate)} BPM`,
                `RESTING ON BENCH - ${mm}:${ss} - ${Math.round(player.heartRate)} BPM`
            );
        this.ui.drawPixelText(ctx, headerTxt, benchX + Math.floor(benchW / 2), benchY + 12, 2, '#fff4d2', 'center');

        const musicTxt = musicOn ? tr('[M] MUSIK: AN', '[M] MUSIC: ON') : tr('[M] MUSIK AN', '[M] MUSIC ON');
        this.ui.drawPixelText(ctx, musicTxt, benchX + 24, benchY + 40, 2, musicOn ? '#ffd166' : '#7cd1ff', 'left');
        this.ui.drawPixelText(ctx, tr('[N] SONG >>', '[N] NEXT >>'), benchX + Math.floor(benchW * 0.37), benchY + 40, 2, musicOn ? '#7cd1ff' : '#9ab5a3', 'center');
        this.ui.drawPixelText(ctx, tr('[F] FOTO', '[F] PHOTO'), benchX + Math.floor(benchW * 0.62), benchY + 40, 2, '#cbd9de', 'center');
        this.ui.drawPixelText(ctx, tr('[SPACE / ↑] WEITER', '[SPACE / ↑] WALK'), benchX + benchW - 24, benchY + 40, 2, '#a3d977', 'right');
    }
}
