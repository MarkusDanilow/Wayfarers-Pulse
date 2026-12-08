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
}

interface ActionAlert {
    keyLabel: string;
    message: string;
    borderCol: string;
    textCol: string;
    urgent: boolean;
}

export class HUD {
    private lastUpdate = 0;
    private cachedDistance = '0.00';
    private cachedPace = '0.0';
    private cachedSlope = 0;
    private cachedElevation = '0';
    private cachedTime = '00:00:00';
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

        this.drawControlCenter(ctx, player, terrain, offsetX, snapshot);
        this.drawTopActionAlert(ctx, player, terrain, snapshot, offsetX, uiWidth);
        this.drawDashboard(ctx, terrain, player, snapshot, offsetX, uiWidth, width, height);
        this.drawBottomBar(ctx, width, height, player, snapshot, offsetX, uiWidth);

        if (player.photoFlashTimer > 0) {
            this.drawCameraShutterOverlay(ctx, width, height, player.photoFlashTimer);
        }

        ctx.restore();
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
     * Single prioritized top-center action banner telling the player at a glance
     * what requires attention right now (or announcing an approaching Aid Station within 650m).
     */
    private drawTopActionAlert(
        ctx: CanvasRenderingContext2D,
        player: Player,
        terrain: Terrain,
        snapshot: HudGameSnapshot,
        offsetX: number,
        uiWidth: number
    ): void {
        const nav = snapshot.navStatus;
        if (snapshot.benchRestSeconds !== undefined) return;
        const weather = snapshot.atmosphere.getWeather();
        const isWet = weather === 'RAIN' || weather === 'STORM';

        let alert: ActionAlert | null = null;
        if (nav.offTrackMeters > 0) {
            alert = {
                keyLabel: 'H',
                message: tr(`VERLAUFEN (${nav.offTrackMeters}M) - HANDY NUTZEN`, `OFF TRACK (${nav.offTrackMeters}M) - OPEN PHONE`),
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
                message: tr('BLASE AM FUSS - PFLASTER KLEBEN', 'FOOT BLISTER - APPLY PLASTER'),
                borderCol: '#ff6b5b',
                textCol: '#ff8a80',
                urgent: true
            };
        } else if (player.isChilled) {
            alert = {
                keyLabel: '3',
                message: tr('UNTERKÜHLT - REGENJACKE ANZIEHEN', 'CHILLED - PUT ON RAIN JACKET'),
                borderCol: '#7cd1ff',
                textCol: '#b3ecff',
                urgent: true
            };
        } else if (player.isOverheated) {
            alert = {
                keyLabel: '3',
                message: tr('HITZESTAU - REGENJACKE AUSZIEHEN', 'OVERHEATED - REMOVE RAIN JACKET'),
                borderCol: '#ff6b5b',
                textCol: '#ffd166',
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
        } else if (isWet && !player.isWearingRainJacket) {
            alert = {
                keyLabel: '3',
                message: tr('REGEN - JACKE ANZIEHEN', 'RAINING - PUT ON JACKET'),
                borderCol: '#7cd1ff',
                textCol: '#d4f3ff',
                urgent: false
            };
        } else {
            // Proactive Aid Station (VP) approach banner within 650m!
            const currentDistKm = terrain.getOffset() / 1000;
            const nextVpKm = terrain.getActiveVpList().find(vp => vp > currentDistKm);
            if (nextVpKm !== undefined) {
                const distToVpM = Math.round((nextVpKm - currentDistKm) * 1000);
                if (distToVpM > 0 && distToVpM <= 650) {
                    const vpNum = terrain.getVpNumber(nextVpKm);
                    alert = {
                        keyLabel: `VP${vpNum}`,
                        message: tr(
                            `VERPFLEGUNG IN ${distToVpM}M (KM ${nextVpKm})`,
                            `AID STATION IN ${distToVpM}M (KM ${nextVpKm})`
                        ),
                        borderCol: '#7cd1ff',
                        textCol: '#ffd166',
                        urgent: distToVpM <= 260
                    };
                }
            }
        }

        if (!alert) return;

        // Center cleanly in the open gap between Left Control Center and Right Dashboard
        const leftBound = offsetX + 412;
        const rightBound = offsetX + uiWidth - 498;
        const availW = rightBound - leftBound;
        if (availW < 250) return;

        const capW = Math.max(28, alert.keyLabel.length * 14 + 12);
        const msgWidthPx = alert.message.length * 12;
        const boxW = Math.min(availW, Math.max(300, msgWidthPx + capW + 46));
        const boxH = 44;
        // Tactile double-pulse pocket-buzz shake when wearing headphones during an active junction!
        const isBuzzingJunction = Boolean(nav.activeJunction && snapshot.trailMusicOn);
        const nowMs = Date.now();
        const buzzPhase = nowMs % 1050;
        const inBuzzPulse = isBuzzingJunction && ((buzzPhase < 160) || (buzzPhase >= 230 && buzzPhase < 390));
        const shakeX = inBuzzPulse ? (Math.floor(nowMs / 32) % 2 === 0 ? -3 : 3) : 0;
        const boxX = leftBound + Math.floor((availW - boxW) / 2) + shakeX;
        const boxY = GAME_CONFIG.ui.margin;

        const pulse = (alert.urgent && Math.floor(nowMs / 320) % 2 === 0) || inBuzzPulse;
        if (inBuzzPulse) {
            // Crisp vibrating radio-wave arcs beside the alert box!
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(boxX - 9, boxY + 10, 3, 24);
            ctx.fillRect(boxX - 15, boxY + 15, 3, 14);
            ctx.fillRect(boxX + boxW + 6, boxY + 10, 3, 24);
            ctx.fillRect(boxX + boxW + 12, boxY + 15, 3, 14);
        }
        this.ui.drawNatureBox(ctx, boxX, boxY, boxW, boxH, 616, pulse ? '#ffffff' : alert.borderCol);

        // Raised pixel keycap / VP badge on the left
        const capX = boxX + 14;
        const capY = boxY + 9;
        const capH = 26;
        ctx.fillStyle = '#090c0a';
        ctx.fillRect(capX, capY + 2, capW, capH);
        ctx.fillStyle = alert.borderCol;
        ctx.fillRect(capX, capY, capW, capH - 2);
        this.ui.drawPixelText(ctx, alert.keyLabel, capX + Math.floor(capW / 2), capY + 5, 2, '#0a0e0c', 'center');

        // Crisp 1-line instruction / approach countdown
        const textCenterX = capX + capW + Math.floor((boxW - capW - 22) / 2);
        this.ui.drawPixelText(ctx, alert.message, textCenterX, boxY + 15, 2, alert.textCol, 'center');
    }

    private drawControlCenter(
        ctx: CanvasRenderingContext2D,
        player: Player,
        terrain: Terrain,
        offsetX: number,
        snapshot: HudGameSnapshot
    ): void {
        const { margin } = GAME_CONFIG.ui;
        const P = this.ui.P;
        const x = offsetX + margin;
        const y = margin;

        const capPercent = Math.round(player.maxStaminaCap);
        this.ui.drawPixelText(ctx, tr(`AUSDAUER (MAX ${capPercent}%)`, `STAMINA (MAX ${capPercent}%)`), x, y, 2, '#fff8e7', 'left');

        const barY = y + 22;
        const barWidth = 320;
        const barHeight = 40;
        const staminaPercent = Math.max(0, player.stamina / GAME_CONFIG.player.baseStamina);
        const maxCapRatio = Math.max(0, player.maxStaminaCap / GAME_CONFIG.player.baseStamina);

        let fillColor = '#8cb369';
        if (staminaPercent < 0.5) fillColor = '#f4b942';
        if (staminaPercent < 0.25) fillColor = '#e65c4f';

        this.ui.drawNatureBox(ctx, x, barY, barWidth, barHeight, 101, player.flowMetersRemaining > 0 ? '#ffd166' : '#6b4c30');

        const totalBlocks = 10;
        const innerPadding = P * 2;
        const blockGap = P;
        const availableWidth = barWidth - innerPadding * 2 - (blockGap * (totalBlocks - 1));
        const blockWidth = Math.floor(availableWidth / totalBlocks);
        const activeBlocks = Math.ceil(staminaPercent * totalBlocks);
        const unlockedBlocks = Math.ceil(maxCapRatio * totalBlocks);

        for (let i = 0; i < totalBlocks; i++) {
            const bx = x + innerPadding + i * (blockWidth + blockGap);
            const by = barY + innerPadding;
            const bh = barHeight - innerPadding * 2;

            if (i < activeBlocks && staminaPercent > 0) {
                ctx.fillStyle = fillColor;
                ctx.fillRect(bx, by, blockWidth, bh);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.fillRect(bx, by, blockWidth, P);
            } else if (i >= unlockedBlocks) {
                ctx.fillStyle = '#361818';
                ctx.fillRect(bx, by, blockWidth, bh);
                ctx.fillStyle = '#5c2626';
                ctx.fillRect(bx, by + P * 2, blockWidth, P);
            } else {
                ctx.fillStyle = '#181411';
                ctx.fillRect(bx, by, blockWidth, bh);
            }
        }

        this.ui.drawPixelText(ctx, `${Math.round(staminaPercent * 100)}%`, x + barWidth + 16, barY + 9, 3, '#ffffff', 'left');

        const effortY = barY + barHeight + 20;
        const effortPercent = Math.round(player.targetEffort * 100);
        const bpm = Math.round(player.heartRate);
        const isRedline = bpm >= 168;
        const isElevated = bpm >= 145 && bpm < 168;

        const effortColor = effortPercent > 105 ? '#ff6b5b' : (effortPercent <= 65 ? '#8cb369' : '#ffffff');
        const bpmColor = isRedline ? '#ff4d4d' : (isElevated ? '#ffd166' : '#a3d977');
        const pulseTitle = isRedline
            ? tr('PULS: LAKTAT!', 'PULSE: LACTATE!')
            : (isElevated ? tr('PULS: HOCH', 'PULSE: HIGH') : tr('PULS: LOCKER', 'PULSE: STEADY'));

        this.ui.drawPixelText(ctx, tr('KRAFT (↑/↓)', 'EFFORT (↑/↓)'), x, effortY, 2, '#fff8e7', 'left');
        this.ui.drawPixelText(
            ctx,
            pulseTitle,
            x + 148,
            effortY,
            2,
            isRedline ? '#ff6b5b' : (isElevated ? '#ffd166' : '#a3d977'),
            'left'
        );

        const effortBoxBorder = player.isInFlowZone
            ? '#ffd166'
            : (effortPercent > 105 ? '#e65c4f' : (player.zoneGuidance === 'PERFECT' ? '#8cb369' : '#6b4c30'));
        this.ui.drawNatureBox(ctx, x, effortY + 22, 136, 48, 202, effortBoxBorder);
        const shiftArrow = player.zoneGuidance === 'EASE_OFF' ? ' ↓' : (player.zoneGuidance === 'PUSH_MORE' ? ' ↑' : '');
        this.ui.drawPixelText(ctx, `${effortPercent}%${shiftArrow}`, x + 68, effortY + 28, 3, effortColor, 'center');

        // Tactile horizontal effort gauge (30%..200%) with LIVE sliding "IM FLOW" sweet-spot bracket!
        const gaugeX = x + 12;
        const gaugeY = effortY + 56;
        const gaugeW = 112;
        const gaugeH = 7;
        const toGaugePx = (eff: number) => Math.max(0, Math.min(gaugeW, Math.round(((eff - 0.3) / 1.7) * gaugeW)));
        ctx.fillStyle = '#181411';
        ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);

        // Sliding green/gold Flow-Zone target bracket
        const bandStart = toGaugePx(player.zoneEffortBand.min);
        const bandEnd = Math.max(bandStart + 6, toGaugePx(player.zoneEffortBand.max));
        ctx.fillStyle = player.isInFlowZone
            ? 'rgba(255, 209, 102, 0.78)'
            : (player.zoneGuidance === 'PERFECT' ? 'rgba(163, 217, 119, 0.65)' : 'rgba(124, 209, 255, 0.38)');
        ctx.fillRect(gaugeX + bandStart, gaugeY, bandEnd - bandStart, gaugeH);
        ctx.fillStyle = player.isInFlowZone ? '#fff3c4' : '#a3d977';
        ctx.fillRect(gaugeX + bandStart, gaugeY, 2, gaugeH);
        ctx.fillRect(gaugeX + bandEnd - 2, gaugeY, 2, gaugeH);

        // Crisp effort cursor needle showing exact position vs. sweet-spot
        const cursorX = gaugeX + Math.max(2, Math.min(gaugeW - 4, toGaugePx(player.targetEffort) - 2));
        ctx.fillStyle = '#090c0a';
        ctx.fillRect(cursorX - 1, gaugeY - 2, 6, gaugeH + 4);
        ctx.fillStyle = player.isInFlowZone ? '#ffd166' : (player.zoneGuidance === 'PERFECT' ? '#ffffff' : effortColor);
        ctx.fillRect(cursorX, gaugeY - 1, 4, gaugeH + 2);

        const pulseBoxBorder = isRedline ? '#ff4d4d' : (isElevated ? '#e09f3e' : '#4a6b53');
        this.ui.drawNatureBox(ctx, x + 148, effortY + 22, 172, 48, 255, pulseBoxBorder);

        const isBeatPeak = Math.sin(player.heartPhase) > 0.65;
        this.ui.drawBeatingHeart(ctx, x + 164, effortY + 39, isBeatPeak, isRedline ? '#ff4d4d' : '#e65c4f');
        this.ui.drawPixelText(ctx, `${bpm} BPM`, x + 306, effortY + 35, 3, bpmColor, 'right');

        // Compact live "IM FLOW" / "IN THE ZONE" rhythm bar tucked seamlessly under Kraft & Puls
        const flowY = effortY + 76;
        const flowW = 320;
        const flowH = 26;
        const inZone = player.isInFlowZone;
        const flowPct = Math.max(0, Math.min(1, player.zoneCharge / 100));
        const flowBorder = inZone ? '#ffd166' : (player.zoneGuidance === 'PERFECT' ? '#588c5c' : '#4a5652');
        this.ui.drawNatureBox(ctx, x, flowY, flowW, flowH, 288, flowBorder);

        const innerBarX = x + 6;
        const innerBarY = flowY + 5;
        const innerBarW = flowW - 12;
        const innerBarH = flowH - 10;
        ctx.fillStyle = '#121814';
        ctx.fillRect(innerBarX, innerBarY, innerBarW, innerBarH);
        const fillW = Math.round(innerBarW * flowPct);
        if (fillW > 0) {
            ctx.fillStyle = inZone ? '#d99b29' : '#2d6142';
            ctx.fillRect(innerBarX, innerBarY, fillW, innerBarH);
            ctx.fillStyle = inZone ? '#ffd166' : '#8cb369';
            ctx.fillRect(innerBarX, innerBarY, fillW, 3);
        }

        const leftFlowLabel = inZone
            ? tr('★ IM FLOW!', '★ IN THE ZONE!')
            : tr('FLOW-MODUS', 'FLOW ZONE');
        const rightFlowLabel = inZone
            ? `${(player.zoneStreakMeters / 1000).toFixed(1)} KM`
            : (player.zoneGuidance === 'EASE_OFF'
                ? tr('↓ KRAFT SENKEN', '↓ EASE OFF')
                : (player.zoneGuidance === 'PUSH_MORE'
                    ? tr('↑ TEMPO ERHÖHEN', '↑ PUSH PACE')
                    : (player.zoneGuidance === 'CRISIS'
                        ? tr('ERST VERSORGEN', 'FIX STATUS')
                        : `${Math.round(player.zoneCharge)}%`)));

        this.ui.drawPixelText(ctx, leftFlowLabel, x + 14, flowY + 6, 2, inZone ? '#fff8d6' : '#cfe3d2', 'left');
        this.ui.drawPixelText(
            ctx,
            rightFlowLabel,
            x + flowW - 14,
            flowY + 6,
            2,
            inZone ? '#fff8d6' : (player.zoneGuidance === 'PERFECT' ? '#a3d977' : '#ffd166'),
            'right'
        );

        const clockY = flowY + 34;
        const atm = snapshot.atmosphere;
        const timeInfo = atm.getFormattedClock();
        const weather = atm.getWeather();
        const weatherLabel = atm.getWeatherLabel();
        const hasNonClearWeather = weather !== 'CLEAR' || atm.getWindStrength() > 0.25;
        const isWetWeather = weather === 'RAIN' || weather === 'STORM';
        const borderCol = timeInfo.isNight ? '#f4b942' : '#4a6b53';

        this.ui.drawNatureBox(ctx, x, clockY, 320, 46, 303, borderCol);

        ctx.fillStyle = timeInfo.isNight ? '#ffd166' : '#f4b942';
        ctx.fillRect(x + 16, clockY + 15, 16, 16);
        ctx.fillStyle = '#fff8e7';
        ctx.fillRect(x + 20, clockY + 19, 8, 8);

        this.ui.drawPixelText(ctx, `${timeInfo.clock}`, x + 42, clockY + 12, 3, '#ffffff', 'left');
        this.ui.drawPixelText(
            ctx,
            hasNonClearWeather ? weatherLabel : timeInfo.phase,
            x + 304,
            clockY + 16,
            2,
            isWetWeather ? '#7cd1ff' : '#a3d977',
            'right'
        );

        // Compact Permanent Tools Stack (all cleanly aligned to the 320px left column!):
        // Row 1: [H] Handy & [F] Foto · Row 2: [M] Musik / Headphones status
        let statusY = clockY + 54;
        const nav = snapshot.navStatus;
        const musicOn = Boolean(snapshot.trailMusicOn);
        const phoneUrgent = nav.offTrackMeters > 0 || nav.activeJunction;
        const phoneCol = nav.offTrackMeters > 0
            ? '#ff6b5b'
            : (nav.activeJunction ? '#ffd166' : '#4a6b53');
        const toolsW = 356;
        const toolsShakeX = (nav.activeJunction && musicOn && ((Date.now() % 1050) < 160))
            ? (Math.floor(Date.now() / 32) % 2 === 0 ? -2 : 2)
            : 0;
        this.ui.drawNatureBox(ctx, x + toolsShakeX, statusY, toolsW, 34, 306, phoneCol);
        this.ui.drawPixelText(
            ctx,
            tr(`[H] HANDY ${nav.battery}%`, `[H] PHONE ${nav.battery}%`),
            x + toolsShakeX + 14,
            statusY + 10,
            2,
            nav.battery <= 15 ? '#ff6b5b' : (phoneUrgent ? '#ffd166' : '#7cd1ff'),
            'left'
        );
        this.ui.drawPixelText(
            ctx,
            `[F] ${tr('FOTO', 'PHOTO')} ${player.capturedPhotos.length}/${player.maxPhotosPerStage}`,
            x + toolsShakeX + toolsW - 14,
            statusY + 10,
            2,
            '#ffd166',
            'right'
        );
        statusY += 40;

        this.ui.drawNatureBox(ctx, x, statusY, toolsW, 34, 307, musicOn ? '#ffd166' : '#3d5244');
        const track = snapshot.trailTrack;
        const leftMusicLabel = musicOn && track
            ? `[M] ${track.index + 1}/${track.total} ${track.shortTitle}`
            : tr('[M] MUSIK', '[M] MUSIC');
        const rightMusicLabel = musicOn
            ? '[N] >>'
            : tr('AUS - NATUR', 'OFF - NATURE');
        this.ui.drawPixelText(
            ctx,
            leftMusicLabel,
            x + 14,
            statusY + 10,
            2,
            musicOn ? '#ffd166' : '#9ab5a3',
            'left'
        );
        this.ui.drawPixelText(
            ctx,
            rightMusicLabel,
            x + toolsW - 14,
            statusY + 10,
            2,
            musicOn ? '#7cd1ff' : '#809988',
            'right'
        );
        statusY += 42;

        // Only calm passive buffs remain below (urgent warnings moved to Top-Center Action Alert!)
        const statusW = 356;
        const statusCenterX = x + Math.floor(statusW / 2);

        const routeInfo = terrain.getActiveRouteOverride();
        if (routeInfo.type !== 'NORMAL' && routeInfo.metersRemaining > 0) {
            const remKm = (routeInfo.metersRemaining / 1000).toFixed(2);
            const isRidge = routeInfo.type === 'RIDGE';
            this.ui.drawNatureBox(ctx, x, statusY, statusW, 34, 309, isRidge ? '#e09f3e' : '#8cb369');
            this.ui.drawPixelText(
                ctx,
                isRidge ? tr(`GRAT-STEIG: ${remKm} KM`, `RIDGE TRAIL: ${remKm} KM`) : tr(`TALWEG: ${remKm} KM`, `VALLEY PATH: ${remKm} KM`),
                statusCenterX,
                statusY + 10,
                2,
                isRidge ? '#ffd166' : '#a3d977',
                'center'
            );
            statusY += 42;
        }

        if (!player.hasBlister && player.blisterImmunityMeters > 0) {
            const remProt = (player.blisterImmunityMeters / 1000).toFixed(1);
            this.ui.drawNatureBox(ctx, x, statusY, statusW, 34, 312, '#8cb369');
            this.ui.drawPixelText(ctx, tr(`PFLASTER-SCHUTZ: ${remProt} KM`, `BLISTER SHIELD: ${remProt} KM`), statusCenterX, statusY + 10, 2, '#a3d977', 'center');
        }
    }

    private drawDashboard(
        ctx: CanvasRenderingContext2D,
        terrain: Terrain,
        player: Player,
        snapshot: HudGameSnapshot,
        offsetX: number,
        uiWidth: number,
        screenWidth: number,
        screenHeight: number
    ): void {
        const { margin } = GAME_CONFIG.ui;
        const P = this.ui.P;
        const now = Date.now();
        const hasEvent = snapshot.targetDistanceKm !== undefined;
        const playerDistWalked = terrain.getOffset() / 1000;
        const vps = terrain.getActiveVpList();

        if (now - this.lastUpdate > 250) {
            this.lastUpdate = now;
            this.cachedDistance = playerDistWalked.toFixed(2);
            this.cachedPace = player.getPaceKmH().toFixed(1);
            this.cachedSlope = Math.round(player.currentSlope);
            this.cachedElevation = Math.round(player.totalElevationGainMeters).toString();

            const hours = Math.floor(player.elapsedSeconds / 3600);
            const minutes = Math.floor((player.elapsedSeconds % 3600) / 60);
            const seconds = Math.floor(player.elapsedSeconds % 60);
            const pad = (num: number) => num.toString().padStart(2, '0');
            this.cachedTime = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
        }

        const dashWidth = 468;
        const hasVpChips = hasEvent && vps.length > 0;
        const dashHeight = hasEvent ? (hasVpChips ? 404 : 374) : 272;
        const dashX = offsetX + uiWidth - dashWidth - margin;
        const dashY = margin;

        this.ui.drawNatureBox(ctx, dashX, dashY, dashWidth, dashHeight, 404, '#6b4c30');

        const absSlope = Math.abs(this.cachedSlope);
        let slopeColor = '#a3d977';
        let slopeZoneLabel = tr('EBENE', 'FLAT');

        if (this.cachedSlope <= -10) {
            slopeColor = '#f48c42';
            slopeZoneLabel = tr('BREMSEN!', 'BRAKE!');
        } else if (this.cachedSlope <= -3) {
            slopeColor = '#8cb369';
            slopeZoneLabel = tr('ERHOLUNG', 'RECOVER');
        } else if (this.cachedSlope >= 12) {
            slopeColor = '#ff6b5b';
            slopeZoneLabel = tr('STEIL!', 'STEEP!');
        } else if (this.cachedSlope >= 4) {
            slopeColor = '#ffd166';
            slopeZoneLabel = tr('ANSTIEG', 'CLIMB');
        }

        const slopePrefix = this.cachedSlope > 2 ? '+' : (this.cachedSlope < -2 ? '-' : '=');
        this.ui.drawNatureBox(ctx, dashX + dashWidth - 134, dashY + 18, 112, 62, 505, slopeColor);
        this.ui.drawPixelText(ctx, `${slopePrefix}${absSlope}%`, dashX + dashWidth - 78, dashY + 26, 3, slopeColor, 'center');
        this.ui.drawPixelText(ctx, slopeZoneLabel, dashX + dashWidth - 78, dashY + 54, 2, slopeColor, 'center');

        let currentY = dashY + 24;
        this.ui.drawPixelText(ctx, tr('STRECKEN-KM', 'DISTANCE'), dashX + 26, currentY, 2, '#ffd166', 'left');

        currentY += 26;
        this.ui.drawPixelText(ctx, this.cachedDistance, dashX + 26, currentY, 6, '#ffffff', 'left');
        const distCharCount = this.cachedDistance.length;
        const kmOffsetX = dashX + 36 + distCharCount * (6 * 6);
        this.ui.drawPixelText(ctx, 'KM', kmOffsetX, currentY + 21, 3, '#a3d977', 'left');

        currentY += 60;
        for (let dx = dashX + 24; dx < dashX + dashWidth - 24; dx += P * 2) {
            ctx.fillStyle = (dx % (P * 4) === 0) ? '#4a6b53' : '#3d2b22';
            ctx.fillRect(dx, currentY, P, P);
        }

        currentY += 14;
        this.ui.drawPixelText(ctx, tr('MARSCHZEIT', 'ELAPSED'), dashX + 26, currentY, 2, '#ffd166', 'left');
        this.ui.drawPixelText(ctx, this.cachedTime, dashX + 26, currentY + 22, 3, '#ffffff', 'left');

        this.ui.drawPixelText(ctx, tr('TEMPO', 'PACE'), dashX + 196, currentY, 2, '#ffd166', 'left');
        this.ui.drawPixelText(ctx, `~${this.cachedPace}`, dashX + 196, currentY + 22, 3, '#ffffff', 'left');

        this.ui.drawPixelText(ctx, tr('HÖHENMETER', 'ELEVATION'), dashX + 310, currentY, 2, '#ffd166', 'left');
        this.ui.drawPixelText(ctx, `+${this.cachedElevation}M`, dashX + 310, currentY + 22, 3, '#a3d977', 'left');

        // Exact 1:1 synced Terrain Elevation Profile Sparkline (-250m to +1750m around exact playerWorldX!)
        currentY += 56;
        this.drawElevationSparkline(
            ctx,
            terrain,
            player,
            screenWidth,
            screenHeight,
            dashX + 26,
            currentY,
            dashWidth - 52,
            46,
            snapshot.targetDistanceKm
        );

        if (hasEvent && snapshot.targetDistanceKm !== undefined && snapshot.maxTimeSeconds !== undefined) {
            const targetDist = snapshot.targetDistanceKm;
            const maxTime = snapshot.maxTimeSeconds;

            currentY += 58;
            const remainingDist = Math.max(0, targetDist - playerDistWalked);
            const progressPct = Math.min(1, playerDistWalked / targetDist);

            // Event Progress Bar with EVERY Aid Station (VP) marked directly on the timeline!
            const pbX = dashX + 26;
            const pbW = dashWidth - 52;
            const pbH = P * 4;
            ctx.fillStyle = '#181411';
            ctx.fillRect(pbX, currentY, pbW, pbH);
            ctx.fillStyle = '#8cb369';
            ctx.fillRect(pbX, currentY, Math.floor((pbW * progressPct) / P) * P, pbH);

            const nextVpKm = vps.find(vp => vp > playerDistWalked);
            const pulseOn = Math.floor(now / 360) % 2 === 0;
            for (const vpKm of vps) {
                const vx = pbX + Math.round((vpKm / targetDist) * pbW);
                const passed = playerDistWalked >= vpKm;
                const isNext = vpKm === nextVpKm;
                ctx.fillStyle = passed ? '#a3d977' : (isNext ? (pulseOn ? '#ffffff' : '#7cd1ff') : '#4da6ff');
                ctx.fillRect(vx - 2, currentY - 3, 4, pbH + 6);
            }
            // Gold finish marker at right tip
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(pbX + pbW - 3, currentY - 3, 4, pbH + 6);

            // Next-VP Countdown OR Remaining-to-Finish highlight line
            currentY += 23;
            if (nextVpKm !== undefined) {
                const vpNum = terrain.getVpNumber(nextVpKm);
                const distToVp = Math.max(0, nextVpKm - playerDistWalked);
                const vpCol = distToVp <= 1.0 ? '#ffd166' : '#7cd1ff';
                this.ui.drawPixelText(
                    ctx,
                    tr(
                        `NÄCHSTER VP${vpNum}: IN ${distToVp.toFixed(2)} KM (KM ${nextVpKm})`,
                        `NEXT AID ${vpNum}: IN ${distToVp.toFixed(2)} KM (KM ${nextVpKm})`
                    ),
                    dashX + dashWidth / 2,
                    currentY,
                    2,
                    vpCol,
                    'center'
                );
            } else {
                this.ui.drawPixelText(
                    ctx,
                    tr(`NOCH ${remainingDist.toFixed(2)} KM BIS ZIEL`, `${remainingDist.toFixed(2)} KM TO FINISH`),
                    dashX + dashWidth / 2,
                    currentY,
                    2,
                    '#ffd166',
                    'center'
                );
            }

            // Full Stage VP Schedule Overview Strip (shows every VP km & status at a glance!)
            if (hasVpChips) {
                currentY += 22;
                this.drawVpScheduleStrip(ctx, vps, playerDistWalked, nextVpKm, pbX, currentY, pbW);
                currentY += 26;
            } else {
                currentY += 22;
            }

            // ETA & Cutoff Limit
            const movingElapsedSeconds = Math.max(0, player.elapsedSeconds - player.vpBreakSeconds);
            const avgMovingKmH = movingElapsedSeconds > 60
                ? (playerDistWalked / (movingElapsedSeconds / 3600))
                : player.getPaceKmH();
            const rawBlendedSpeedKmH = (avgMovingKmH * 0.65) + (player.getPaceKmH() * 0.35);

            if (now - this.lastEtaUpdate > 2000 || this.smoothedSpeedKmH === 0) {
                this.lastEtaUpdate = now;
                this.smoothedSpeedKmH = this.smoothedSpeedKmH === 0
                    ? rawBlendedSpeedKmH
                    : (this.smoothedSpeedKmH * 0.75) + (rawBlendedSpeedKmH * 0.25);
            }
            const projectedTotalSeconds = player.elapsedSeconds + ((remainingDist / Math.max(1.5, this.smoothedSpeedKmH)) * 3600);
            const etaColor = projectedTotalSeconds > maxTime ? '#ff6b5b' : '#a3d977';

            this.ui.drawPixelText(ctx, tr('PROGNOSE', 'ETA'), dashX + 26, currentY, 2, '#ffd166', 'left');
            this.ui.drawPixelText(ctx, formatHoursMinutes(projectedTotalSeconds, 'H'), dashX + 26, currentY + 20, 3, etaColor, 'left');

            this.ui.drawPixelText(ctx, tr('REST-KM', 'LEFT'), dashX + 190, currentY, 2, '#ffd166', 'left');
            this.ui.drawPixelText(ctx, `${remainingDist.toFixed(1)}`, dashX + 190, currentY + 20, 3, '#a3d977', 'left');

            this.ui.drawPixelText(ctx, 'LIMIT', dashX + 318, currentY, 2, '#ffd166', 'left');
            this.ui.drawPixelText(ctx, formatHoursMinutes(maxTime, 'H'), dashX + 318, currentY + 20, 3, '#ffd166', 'left');
        }
    }

    /**
     * Compact visual strip showing every Aid Station (VP) kilometer on the stage
     * with color-coded status (green passed, bright cyan next, muted future).
     */
    private drawVpScheduleStrip(
        ctx: CanvasRenderingContext2D,
        vps: readonly number[],
        walkedKm: number,
        nextVpKm: number | undefined,
        x: number,
        y: number,
        w: number
    ): void {
        const maxShown = Math.min(vps.length, 5);
        const gap = 6;
        const labelW = 34;
        this.ui.drawPixelText(ctx, 'VPs:', x, y + 5, 1, '#a3d977', 'left');

        const availW = w - labelW;
        const chipW = Math.min(108, Math.floor((availW - gap * (maxShown - 1)) / maxShown));

        // If > 5 VPs (ultra-long late stages), window around the next upcoming VP
        let startIdx = 0;
        if (vps.length > maxShown && nextVpKm !== undefined) {
            const nextIdx = vps.indexOf(nextVpKm);
            startIdx = Math.max(0, Math.min(vps.length - maxShown, nextIdx - 1));
        } else if (vps.length > maxShown) {
            startIdx = vps.length - maxShown;
        }

        for (let i = 0; i < maxShown; i++) {
            const idx = startIdx + i;
            const vpKm = vps[idx];
            const passed = walkedKm >= vpKm;
            const isNext = vpKm === nextVpKm;
            const cx = x + labelW + i * (chipW + gap);

            ctx.fillStyle = isNext ? '#132d3b' : (passed ? '#16291c' : '#121816');
            ctx.fillRect(cx, y, chipW, 18);
            ctx.fillStyle = isNext ? '#7cd1ff' : (passed ? '#4a7a4f' : '#32423a');
            ctx.fillRect(cx, y, chipW, 2);
            ctx.fillRect(cx, y + 16, chipW, 2);

            const txt = passed ? `VP${idx + 1} OK` : (chipW >= 82 ? `VP${idx + 1}: ${vpKm} KM` : `VP${idx + 1}:${vpKm}K`);
            const txtCol = isNext ? '#7cd1ff' : (passed ? '#8cb369' : '#9cb0c2');
            this.ui.drawPixelText(ctx, txt, cx + Math.floor(chipW / 2), y + 5, 1, txtCol, 'center');
        }
    }

    /**
     * Exact 1:1 terrain-synced elevation radar centered on the player's true worldX
     * (`terrain.getOffset() + player.x`), sampling identical TerrainMath height & slope values
     * as the live ground and slope badge, plus VP & Finish pin markers.
     */
    private drawElevationSparkline(
        ctx: CanvasRenderingContext2D,
        terrain: Terrain,
        player: Player,
        screenWidth: number,
        screenHeight: number,
        x: number,
        y: number,
        w: number,
        h: number,
        targetDistanceKm?: number
    ): void {
        ctx.fillStyle = '#0c120f';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#293b30';
        ctx.fillRect(x, y, w, 2);
        ctx.fillRect(x, y + h - 2, w, 2);

        const rawBaseHeight = screenHeight * 0.64;
        const playerWorldX = terrain.getOffset() + player.x;
        const behindM = 250;
        const aheadM = 1750;
        const spanM = behindM + aheadM;
        const startWorldX = playerWorldX - behindM;
        const cols = 52;

        // Subtle highlight band showing the exact portion currently visible on screen!
        const visLeft = Math.max(0, Math.min(1, (terrain.getOffset() - startWorldX) / spanM));
        const visRight = Math.max(0, Math.min(1, (terrain.getOffset() + screenWidth - startWorldX) / spanM));
        if (visRight > visLeft) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
            ctx.fillRect(x + Math.round(visLeft * w), y + 2, Math.round((visRight - visLeft) * w), h - 4);
        }

        const samples: { alt: number; slope: number }[] = [];
        let minAlt = Infinity;
        let maxAlt = -Infinity;
        for (let i = 0; i < cols; i++) {
            const wx = startWorldX + ((i + 0.5) / cols) * spanM;
            // Canvas Y decreases going uphill -> negate so larger alt = higher elevation!
            const alt = -terrain.getHeightAt(wx, rawBaseHeight);
            const slope = terrain.getSlopeAt(wx, rawBaseHeight);
            samples.push({ alt, slope });
            if (alt < minAlt) minAlt = alt;
            if (alt > maxAlt) maxAlt = alt;
        }
        const altRange = Math.max(60, maxAlt - minAlt);
        const padBottom = Math.max(0, (altRange - (maxAlt - minAlt)) * 0.5);

        for (let i = 0; i < cols; i++) {
            const { alt, slope } = samples[i];
            const norm = (alt - minAlt + padBottom) / altRange;
            const barH = Math.max(5, Math.round(norm * (h - 14)) + 4);
            const x0 = x + Math.floor((i * w) / cols);
            const x1 = x + Math.floor(((i + 1) * w) / cols);
            const cw = Math.max(1, x1 - x0 - 1);
            const cy = y + h - 2 - barH;

            // Exact same color bands as the live +X% slope badge!
            let fillCol = '#22452f';
            let topCol = '#8cb369';
            if (slope >= 12) {
                fillCol = '#6e2c26';
                topCol = '#ff6b5b';
            } else if (slope >= 4) {
                fillCol = '#5c491f';
                topCol = '#ffd166';
            } else if (slope <= -10) {
                fillCol = '#5e381d';
                topCol = '#f48c42';
            }

            ctx.fillStyle = fillCol;
            ctx.fillRect(x0, cy, cw, barH);
            ctx.fillStyle = topCol;
            ctx.fillRect(x0, cy, cw, 3);
        }

        // Exact world-coordinate VP pins inside the lookahead window!
        const vps = terrain.getActiveVpList();
        for (const vpKm of vps) {
            const vpWorldX = player.x + vpKm * 1000;
            if (vpWorldX >= startWorldX && vpWorldX <= startWorldX + spanM) {
                const px = x + Math.round(((vpWorldX - startWorldX) / spanM) * w);
                const vpNum = terrain.getVpNumber(vpKm);
                ctx.fillStyle = '#7cd1ff';
                ctx.fillRect(px - 1, y + 3, 3, h - 6);
                this.ui.drawPixelText(ctx, `VP${vpNum}`, Math.max(x + 14, Math.min(x + w - 16, px)), y + 4, 1, '#7cd1ff', 'center');
            }
        }
        if (targetDistanceKm !== undefined) {
            const finWorldX = player.x + targetDistanceKm * 1000;
            if (finWorldX >= startWorldX && finWorldX <= startWorldX + spanM) {
                const px = x + Math.round(((finWorldX - startWorldX) / spanM) * w);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(px - 2, y + 3, 4, h - 6);
            }
        }

        // Exact player position marker anchored ON the terrain surface at playerWorldX!
        const playerAlt = -terrain.getHeightAt(playerWorldX, rawBaseHeight);
        const playerNorm = (playerAlt - minAlt + padBottom) / altRange;
        const playerBarH = Math.max(5, Math.round(playerNorm * (h - 14)) + 4);
        const playerPx = x + Math.round((behindM / spanM) * w);
        const playerSurfaceY = y + h - 2 - playerBarH;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillRect(playerPx, y + 3, 2, h - 6);
        ctx.fillStyle = '#090d0b';
        ctx.fillRect(playerPx - 4, playerSurfaceY - 5, 10, 8);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(playerPx - 3, playerSurfaceY - 4, 8, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(playerPx - 1, playerSurfaceY - 2, 4, 2);

        this.ui.drawPixelText(ctx, tr('PROFIL +1.8KM', 'PROFILE +1.8KM'), x + w - 6, y + 4, 1, '#a3d977', 'right');
    }

    private drawBottomBar(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        player: Player,
        snapshot: HudGameSnapshot,
        offsetX: number,
        uiWidth: number
    ): void {
        const margin = 16;
        const P = this.ui.P;
        const pauseW = 148;
        const pauseH = 56;
        const pauseY = height - pauseH - 16;

        this.ui.drawNatureBox(ctx, offsetX + margin, pauseY, pauseW, pauseH, 707, '#4a6b53');
        this.ui.drawPixelText(ctx, '[ESC] PAUSE', offsetX + margin + pauseW / 2, pauseY + 13, 2, '#ffffff', 'center');
        this.ui.drawPixelText(ctx, tr('[I] HILFE', '[I] GUIDE'), offsetX + margin + pauseW / 2, pauseY + 33, 2, '#a3d977', 'center');

        const fps = snapshot.fps;
        const fpsColor = fps >= 45 ? '#a3d977' : (fps >= 30 ? '#ffd166' : '#ff6b5b');
        const fpsW = 128;
        const fpsX = offsetX + uiWidth - margin - fpsW;
        const fpsY = height - 62;
        this.ui.drawNatureBox(ctx, fpsX, fpsY, fpsW, 44, 808, '#4a6b53');
        this.ui.drawPixelText(ctx, `${fps} FPS`, fpsX + fpsW / 2, fpsY + 15, 2, fpsColor, 'center');

        const barW = 944;
        const barH = 74;
        const availLeft = offsetX + margin + pauseW + 10;
        const availRight = fpsX - 10;
        const barX = Math.max(availLeft, Math.min(availRight - barW, Math.floor((width - barW) / 2)));
        const barY = height - barH - 16;

        // Cozy scenic Bench Rest Bar while chilling on a wooden trail bench!
        if (snapshot.benchRestSeconds !== undefined) {
            const benchW = Math.min(barW, 840);
            const benchX = Math.floor((width - benchW) / 2);
            const musicOn = Boolean(snapshot.trailMusicOn);
            const track = snapshot.trailTrack;
            const sec = Math.floor(snapshot.benchRestSeconds);
            const mm = Math.floor(sec / 60).toString().padStart(2, '0');
            const ss = (sec % 60).toString().padStart(2, '0');

            this.ui.drawNatureBox(ctx, benchX, barY, benchW, barH, 912, musicOn ? '#ffd166' : '#a3d977');
            const headerTxt = musicOn && track
                ? tr(
                    `BANK-PAUSE ${mm}:${ss} - ${track.index + 1}/${track.total} ${track.shortTitle} (${track.moodLabel})`,
                    `BENCH REST ${mm}:${ss} - ${track.index + 1}/${track.total} ${track.shortTitle} (${track.moodLabel})`
                )
                : tr(
                    `PAUSE AUF DER BANK - ${mm}:${ss} - ${Math.round(player.heartRate)} BPM`,
                    `RESTING ON BENCH - ${mm}:${ss} - ${Math.round(player.heartRate)} BPM`
                );
            this.ui.drawPixelText(
                ctx,
                headerTxt,
                benchX + Math.floor(benchW / 2),
                barY + 13,
                2,
                '#fff4d2',
                'center'
            );

            const musicTxt = musicOn
                ? tr('[M] MUSIK: AN', '[M] MUSIC: ON')
                : tr('[M] MUSIK AN', '[M] MUSIC ON');
            this.ui.drawPixelText(ctx, musicTxt, benchX + 24, barY + 43, 2, musicOn ? '#ffd166' : '#7cd1ff', 'left');
            this.ui.drawPixelText(ctx, tr('[N] SONG >>', '[N] NEXT >>'), benchX + Math.floor(benchW * 0.37), barY + 43, 2, musicOn ? '#7cd1ff' : '#9ab5a3', 'center');
            this.ui.drawPixelText(ctx, tr('[F] FOTO', '[F] PHOTO'), benchX + Math.floor(benchW * 0.62), barY + 43, 2, '#cbd9de', 'center');
            this.ui.drawPixelText(ctx, tr('[SPACE / ↑] WEITER', '[SPACE / ↑] WALK'), benchX + benchW - 24, barY + 43, 2, '#a3d977', 'right');
            return;
        }

        const hasFlow = player.flowMetersRemaining > 0;
        const weather = snapshot.atmosphere.getWeather();
        const isWet = weather === 'RAIN' || weather === 'STORM';
        const hasCrisis = player.hasBlister || player.isChilled || player.isOverheated;

        this.ui.drawNatureBox(ctx, barX, barY, barW, barH, 909, hasCrisis ? '#e65c4f' : (hasFlow ? '#ffd166' : '#6b4c30'));

        const div1X = barX + 180;
        const div2X = barX + 360;
        const div3X = barX + 545;
        const div4X = barX + 735;

        // Subtle visual slot spotlight when a specific gear slot needs attention right now!
        const pulseGlow = Math.floor(Date.now() / 320) % 2 === 0;
        const highlightSlot = (sx: number, sw: number, rgb: string) => {
            ctx.fillStyle = `rgba(${rgb}, ${pulseGlow ? '0.24' : '0.12'})`;
            ctx.fillRect(sx + 6, barY + 6, sw - 12, barH - 12);
        };
        if (player.stamina < 45 && player.waterCharges > 0) highlightSlot(barX, 180, '124, 209, 255');
        if ((player.mentalSlumpMeters > 0 || player.stamina < 38) && player.snackCharges > 0) highlightSlot(div1X, 180, '255, 209, 102');
        if (player.hasPackedRainJacket && ((isWet && !player.isWearingRainJacket) || (weather === 'CLEAR' && player.isWearingRainJacket))) highlightSlot(div2X, 185, '255, 107, 91');
        if (player.hasBlister && player.plasterCharges > 0) highlightSlot(div3X, 190, '255, 107, 91');

        [div1X, div2X, div3X, div4X].forEach(dx => {
            ctx.fillStyle = '#3d2b22';
            ctx.fillRect(dx, barY + P * 2, P, barH - P * 4);
            ctx.fillStyle = '#6b4c30';
            ctx.fillRect(dx + P, barY + P * 3, P, barH - P * 6);
        });

        // Slot 1: [1] Water
        const hasWater = player.waterCharges > 0;
        const s1X = barX + 14;
        ctx.fillStyle = '#8c583a';
        ctx.fillRect(s1X + 4, barY + 14, 8, 4);
        ctx.fillStyle = hasWater ? '#4da6ff' : '#2b343b';
        ctx.fillRect(s1X, barY + 18, 16, 24);

        this.ui.drawPixelText(ctx, tr('[1] WASSER', '[1] WATER'), s1X + 22, barY + 13, 2, hasWater ? '#ffffff' : '#7a7267', 'left');
        this.ui.drawPixelText(ctx, hasWater ? `${player.waterCharges}/${player.maxWaterCharges} (+11%)` : tr('LEER', 'EMPTY'), s1X + 22, barY + 33, 2, hasWater ? '#7cd1ff' : '#e65c4f', 'left');
        const waterMax = Math.max(1, player.maxWaterCharges);
        const waterPipW = Math.floor((150 - (waterMax - 1) * 5) / waterMax);
        for (let w = 0; w < waterMax; w++) {
            ctx.fillStyle = w < player.waterCharges ? '#4da6ff' : '#1c1815';
            ctx.fillRect(s1X + w * (waterPipW + 5), barY + 55, waterPipW, 6);
        }

        // Slot 2: [2] Snack
        const hasSnack = player.snackCharges > 0;
        const s2X = div1X + 16;
        ctx.fillStyle = hasSnack ? '#d67438' : '#2e2620';
        ctx.fillRect(s2X, barY + 16, 16, 26);
        ctx.fillStyle = hasSnack ? '#ffd166' : '#423830';
        ctx.fillRect(s2X + 2, barY + 20, 12, 6);

        this.ui.drawPixelText(ctx, tr('[2] RIEGEL', '[2] SNACK'), s2X + 22, barY + 13, 2, hasSnack ? '#ffffff' : '#7a7267', 'left');
        this.ui.drawPixelText(ctx, hasSnack ? `${player.snackCharges}/${player.maxSnackCharges} (+15%)` : tr('LEER', 'EMPTY'), s2X + 22, barY + 33, 2, hasSnack ? '#ffd166' : '#e65c4f', 'left');
        const snackMax = Math.max(1, player.maxSnackCharges);
        const snackPipW = Math.floor((150 - (snackMax - 1) * 5) / snackMax);
        for (let s = 0; s < snackMax; s++) {
            ctx.fillStyle = s < player.snackCharges ? '#f4b942' : '#1c1815';
            ctx.fillRect(s2X + s * (snackPipW + 5), barY + 55, snackPipW, 6);
        }

        // Slot 3: [3] Rain Jacket
        const s3X = div2X + 16;
        ctx.fillStyle = !player.hasPackedRainJacket ? '#242b2e' : (player.isWearingRainJacket ? '#f4b942' : '#3b464f');
        ctx.fillRect(s3X, barY + 16, 16, 24);
        this.ui.drawPixelText(ctx, tr('[3] JACKE', '[3] JACKET'), s3X + 22, barY + 13, 2, player.hasPackedRainJacket ? '#ffffff' : '#7a7267', 'left');

        let jacketStatus = !player.hasPackedRainJacket
            ? tr('DAHEIM', 'LEFT HOME')
            : (player.isWearingRainJacket ? tr('AN (SCHUTZ)', 'ON (SAFE)') : tr('RUCKSACK', 'PACKED'));
        let jacketCol = !player.hasPackedRainJacket
            ? (isWet ? '#ff6b5b' : '#7a8b99')
            : (player.isWearingRainJacket ? '#ffd166' : '#a3d977');
        if (player.hasPackedRainJacket && isWet && !player.isWearingRainJacket) {
            jacketStatus = tr('ANZIEHEN!', 'PUT ON!');
            jacketCol = '#ff6b5b';
        } else if (player.hasPackedRainJacket && weather === 'CLEAR' && player.isWearingRainJacket) {
            jacketStatus = tr('HITZESTAU!', 'TOO HOT!');
            jacketCol = '#ff6b5b';
        }
        this.ui.drawPixelText(ctx, jacketStatus, s3X + 22, barY + 33, 2, jacketCol, 'left');
        ctx.fillStyle = jacketCol;
        ctx.fillRect(s3X, barY + 55, 150, 6);

        // Slot 4: [4] Blister Plaster
        const hasPlaster = player.plasterCharges > 0;
        const s4X = div3X + 16;
        ctx.fillStyle = hasPlaster ? '#f2e8cf' : '#3b3530';
        ctx.fillRect(s4X, barY + 18, 16, 22);
        ctx.fillStyle = player.hasBlister ? '#ff4d4d' : (hasPlaster ? '#e65c4f' : '#594e47');
        ctx.fillRect(s4X + 6, barY + 23, 4, 12);
        ctx.fillRect(s4X + 2, barY + 27, 12, 4);

        this.ui.drawPixelText(ctx, tr('[4] PFLASTER', '[4] PLASTER'), s4X + 22, barY + 13, 2, hasPlaster ? '#ffffff' : '#7a7267', 'left');

        let footText = `${player.plasterCharges}/${player.maxPlasterCharges} ${tr('BEREIT', 'READY')}`;
        let footCol = '#a3d977';
        if (player.hasBlister) {
            footText = tr('BLASE! [4]!', 'BLISTER [4]');
            footCol = '#ff6b5b';
        } else if (player.blisterRisk >= 45) {
            footText = `${tr('REIBUNG', 'RUB')} ${Math.round(player.blisterRisk)}%`;
            footCol = '#ffd166';
        }
        this.ui.drawPixelText(ctx, footText, s4X + 22, barY + 33, 2, footCol, 'left');

        for (let p = 0; p < player.maxPlasterCharges; p++) {
            ctx.fillStyle = p < player.plasterCharges ? (player.hasBlister ? '#ff6b5b' : '#a3d977') : '#1c1815';
            ctx.fillRect(s4X + p * 76, barY + 55, 68, 6);
        }

        // Slot 5: [SPACE] Flow Boost / Slump
        const s5X = div4X + 16;
        const s5W = barW - (div4X - barX) - 30;

        if (hasFlow) {
            const remKm = (player.flowMetersRemaining / 1000).toFixed(2);
            const approxSecsLeft = Math.ceil(player.flowMetersRemaining / Math.max(0.3, player.currentSpeed * 60));
            const pct = Math.max(0, Math.min(1, player.flowMetersRemaining / Math.max(1, player.flowMetersTotal)));

            this.ui.drawPixelText(ctx, 'FLOW-BOOST!', s5X, barY + 13, 2, '#ffd166', 'left');
            this.ui.drawPixelText(ctx, `${remKm} KM (${approxSecsLeft}S)`, s5X, barY + 33, 2, '#a3d977', 'left');

            ctx.fillStyle = '#181411';
            ctx.fillRect(s5X, barY + 53, s5W, 10);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(s5X, barY + 53, Math.floor((s5W * pct) / P) * P, 10);
        } else if (player.mentalSlumpMeters > 0) {
            const remSlump = (player.mentalSlumpMeters / 1000).toFixed(2);
            this.ui.drawPixelText(ctx, tr('MENTAL-TIEF', 'MENTAL SLUMP'), s5X, barY + 13, 2, '#ff6b5b', 'left');
            this.ui.drawPixelText(ctx, tr(`NOCH ${remSlump} KM`, `${remSlump} KM LEFT`), s5X, barY + 33, 2, '#ffd166', 'left');
            ctx.fillStyle = '#e65c4f';
            ctx.fillRect(s5X, barY + 55, s5W, 6);
        } else {
            this.ui.drawPixelText(ctx, '[SPACE] AKTION', s5X, barY + 15, 2, '#a3d977', 'left');
            this.ui.drawPixelText(ctx, tr('SPOTS / HILFE', 'SPOTS / HELP'), s5X, barY + 36, 2, '#fff8e7', 'left');
            ctx.fillStyle = '#263829';
            ctx.fillRect(s5X, barY + 55, s5W, 6);
        }
    }
}
