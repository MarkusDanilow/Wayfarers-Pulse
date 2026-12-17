import type { TrailTrackInfo } from '../../audio/TrailMusicEngine';
import { GAME_CONFIG } from '../../config/gameConfig';
import type { NavStatus } from '../../domain/types';
import type { Atmosphere } from '../../entities/Atmosphere';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { PixelFont } from '../../rendering/font/PixelFont';
import type { Terrain } from '../../world/Terrain';
import { drawStardewHotbar } from './HotbarRenderer';
import { HudPrimitives } from './HudPrimitives';
import { NAVI_PHONE_W, drawTrailNaviMap } from './TrailNaviMapRenderer';

export interface IntroHudBanner {
    readonly stepNum: number;
    readonly totalSteps: number;
    readonly keyBadge: string;
    readonly title: string;
    readonly subtitle: string;
    readonly subtitle2?: string;
    readonly highlightKey?: string;
    readonly celebrationOnly?: boolean;
    readonly awaitingSpaceConfirm?: boolean;
    readonly compactActive?: boolean;
}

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
    isIntroMode?: boolean;
    introBanner?: IntroHudBanner;
    hasActiveWorldCard?: boolean;
}

interface ActionAlert {
    keyLabel: string;
    message: string;
    borderCol: string;
    textCol: string;
    urgent: boolean;
}

/**
 * Immersive minimal HUD combining:
 * - Compact Top-Left Vital Pill (Stamina, Heart Rate, Flow/Glide state)
 * - Diegetic Top-Right Trail Navigation Smartphone Mini-Map (topographic route, VPs, highlights, elevation profile, clock, ETA)
 * - Handcrafted Bottom Stardew-Valley Wooden Inventory Hotbar ([1-4] Supplies | [H/F/M/N] Outdoor Tools)
 * - [TAB] Pure Cinema Mode hiding all persistent corner chrome while keeping diegetic on-hiker cues
 */
export class HUD {
    private lastUpdate = 0;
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

        this.updateTelemetryCache(player);

        // During playable Intro Trail, display the big centered sky instruction card;
        // otherwise display the single prioritized Action Alert (even in Cinema Mode for urgent events!)
        if (snapshot.introBanner) {
            this.drawIntroBanner(ctx, snapshot.introBanner, width, height, offsetX, uiWidth);
        } else {
            this.drawTopActionAlert(ctx, player, terrain, snapshot, offsetX, uiWidth, pureCinema);
        }

        if (!pureCinema) {
            this.drawMinimalTopLeftPill(ctx, player, offsetX);

            const projectedTotalSeconds = this.computeProjectedTotalSeconds(player, terrain, snapshot.targetDistanceKm);
            const markers = terrain.getUpcomingMapMarkers(player.x, 2150, 240);
            drawTrailNaviMap(ctx, this.ui, {
                x: offsetX + uiWidth - NAVI_PHONE_W - 16,
                y: 14,
                terrain,
                player,
                screenHeight: height,
                clockText: snapshot.atmosphere.getFormattedClock().clock,
                elapsedText: this.cachedTime,
                cachedSlope: this.cachedSlope,
                targetDistanceKm: snapshot.targetDistanceKm,
                maxTimeSeconds: snapshot.maxTimeSeconds,
                projectedTotalSeconds,
                navStatus: snapshot.navStatus,
                trailMusicOn: Boolean(snapshot.trailMusicOn),
                isIntroMode: Boolean(snapshot.isIntroMode || snapshot.introBanner),
                markers
            });

            if (snapshot.benchRestSeconds !== undefined) {
                this.drawBenchRestBar(ctx, width, height, player, snapshot);
            } else {
                const weather = snapshot.atmosphere.getWeather();
                drawStardewHotbar(ctx, this.ui, width, height, {
                    player,
                    navStatus: snapshot.navStatus,
                    isWet: weather === 'RAIN' || weather === 'STORM',
                    incomingWet: snapshot.atmosphere.getIncomingWeather() !== null,
                    isClear: weather === 'CLEAR',
                    trailMusicOn: Boolean(snapshot.trailMusicOn),
                    trailTrack: snapshot.trailTrack,
                    tutorialHighlightKey: snapshot.introBanner?.highlightKey
                });

                ctx.save();
                ctx.globalAlpha = 0.62;
                this.ui.drawPixelText(ctx, '[ESC]  [TAB]', offsetX + 18, height - 30, 2, '#d8e3dc', 'left');
                const fpsCol = snapshot.fps >= 45 ? '#a3d977' : (snapshot.fps >= 30 ? '#ffd166' : '#ff6b5b');
                this.ui.drawPixelText(ctx, `${snapshot.fps} FPS`, offsetX + uiWidth - 18, height - 30, 2, fpsCol, 'right');
                ctx.restore();
            }
        } else if (snapshot.benchRestSeconds !== undefined) {
            this.drawBenchRestBar(ctx, width, height, player, snapshot);
        } else {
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

    private updateTelemetryCache(player: Player): void {
        const now = Date.now();
        if (now - this.lastUpdate <= 220) return;
        this.lastUpdate = now;

        this.cachedSlope = Math.round(player.currentSlope);
        const hours = Math.floor(player.elapsedSeconds / 3600);
        const minutes = Math.floor((player.elapsedSeconds % 3600) / 60);
        const pad = (n: number) => n.toString().padStart(2, '0');
        this.cachedTime = `${pad(hours)}:${pad(minutes)}`;
    }

    private computeProjectedTotalSeconds(
        player: Player,
        terrain: Terrain,
        targetDistanceKm?: number
    ): number | undefined {
        if (targetDistanceKm === undefined) return undefined;
        const walkedKm = terrain.getOffset() / 1000;
        const remainingDist = Math.max(0, targetDistanceKm - walkedKm);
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
        return player.elapsedSeconds + (remainingDist / Math.max(1.5, this.smoothedSpeedKmH)) * 3600;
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
     * Large, effortlessly readable parchment Intro Tutorial Card positioned cleanly in the middle sky
     * above the trail & treeline (never overlapping the hiker or the enlarged top-right navigation phone!).
     */
    private drawIntroBanner(
        ctx: CanvasRenderingContext2D,
        banner: IntroHudBanner,
        screenWidth: number,
        screenHeight: number,
        offsetX: number,
        uiWidth: number
    ): void {
        const rightLimit = offsetX + uiWidth - NAVI_PHONE_W - 34;
        const leftLimit = offsetX + 24;
        const maxSafeW = Math.max(360, rightLimit - leftLimit);

        if (banner.celebrationOnly) {
            const padX = 34;
            const maxInnerW = Math.max(300, maxSafeW - padX * 2);
            const titleW3 = PixelFont.measureText(banner.title, { pixelSize: 3, bold: true }).width;
            const titleScale = titleW3 <= maxInnerW ? 3 : 2;
            const titleW = titleScale === 3
                ? titleW3
                : PixelFont.measureText(banner.title, { pixelSize: 2, bold: true }).width;

            // Word-wrap subtitle cleanly if needed so long warm German/English cheers NEVER clip left or right!
            const subLines: string[] = [];
            if (banner.subtitle) {
                const words = banner.subtitle.split(' ');
                let cur = '';
                for (const w of words) {
                    const cand = cur ? `${cur} ${w}` : w;
                    if (cur && PixelFont.measureText(cand, { pixelSize: 2 }).width > maxInnerW) {
                        subLines.push(cur);
                        cur = w;
                    } else {
                        cur = cand;
                    }
                }
                if (cur) subLines.push(cur);
            }
            const maxSubW = subLines.reduce(
                (best, line) => Math.max(best, PixelFont.measureText(line, { pixelSize: 2 }).width),
                0
            );

            const boxW = Math.min(maxSafeW, Math.max(460, Math.ceil(Math.max(titleW, maxSubW) + padX * 2)));
            const titleBlockH = titleScale === 3 ? 34 : 26;
            const subLineH = 22;
            const boxH = 20 + titleBlockH + Math.max(1, subLines.length) * subLineH + 16;
            const idealX = Math.floor((screenWidth - boxW) / 2);
            const boxX = Math.max(leftLimit, Math.min(rightLimit - boxW, idealX));
            const boxY = Math.max(82, Math.round(screenHeight * 0.24));

            ctx.fillStyle = 'rgba(8, 18, 12, 0.72)';
            ctx.fillRect(boxX - 4, boxY - 1, boxW + 8, boxH + 7);
            ctx.fillStyle = '#1b4328';
            ctx.fillRect(boxX - 3, boxY - 3, boxW + 6, boxH + 6);
            ctx.fillStyle = '#e7f7e4';
            ctx.fillRect(boxX, boxY, boxW, boxH);
            ctx.fillStyle = '#4f9d5a';
            ctx.fillRect(boxX, boxY, boxW, 5);
            ctx.fillRect(boxX, boxY + boxH - 4, boxW, 4);

            PixelFont.drawText(ctx, banner.title, boxX + Math.floor(boxW / 2), boxY + 14, {
                pixelSize: titleScale,
                color: '#184225',
                shadowColor: null,
                align: 'center',
                bold: true
            });
            const subStartY = boxY + 14 + titleBlockH;
            subLines.forEach((line, idx) => {
                PixelFont.drawText(ctx, line, boxX + Math.floor(boxW / 2), subStartY + idx * subLineH, {
                    pixelSize: 2,
                    color: '#2f5d3a',
                    shadowColor: null,
                    align: 'center'
                });
            });
            return;
        }

        // Compact single-line reminder pill while the player actively performs the step live on the trail!
        if (banner.compactActive) {
            const leftBound = offsetX + 278;
            const rightBound = offsetX + uiWidth - NAVI_PHONE_W - 28;
            const availW = rightBound - leftBound;
            if (availW < 240) return;

            const keyW = Math.max(44, PixelFont.measureText(banner.keyBadge, { pixelSize: 2, bold: true }).width + 16);
            const titleW = PixelFont.measureText(banner.title, { pixelSize: 2, bold: true }).width;
            const stepText = `${banner.stepNum}/${banner.totalSteps}`;
            const stepW = PixelFont.measureText(stepText, { pixelSize: 2, bold: true }).width + 14;
            const boxW = Math.min(availW, Math.max(320, keyW + titleW + stepW + 52));
            const boxH = 44;
            const boxX = leftBound + Math.floor((availW - boxW) / 2);
            const boxY = 14;

            ctx.fillStyle = 'rgba(10, 6, 3, 0.76)';
            ctx.fillRect(boxX - 3, boxY - 1, boxW + 6, boxH + 5);
            ctx.fillStyle = '#3b210e';
            ctx.fillRect(boxX - 2, boxY - 2, boxW + 4, boxH + 4);
            ctx.fillStyle = '#f6ead0';
            ctx.fillRect(boxX, boxY, boxW, boxH);
            ctx.fillStyle = '#c88a38';
            ctx.fillRect(boxX, boxY, boxW, 4);

            const capX = boxX + 8;
            const capY = boxY + 9;
            ctx.fillStyle = '#241608';
            ctx.fillRect(capX, capY, keyW, 27);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(capX + 2, capY + 2, keyW - 4, 21);
            PixelFont.drawText(ctx, banner.keyBadge, capX + Math.floor(keyW / 2), capY + 4, {
                pixelSize: 2,
                color: '#1c1208',
                shadowColor: null,
                align: 'center',
                bold: true
            });

            const badgeX = boxX + boxW - stepW - 8;
            ctx.fillStyle = '#3b210e';
            ctx.fillRect(badgeX, boxY + 11, stepW, 22);
            PixelFont.drawText(ctx, stepText, badgeX + Math.floor(stepW / 2), boxY + 13, {
                pixelSize: 2,
                color: '#ffd166',
                shadowColor: null,
                align: 'center',
                bold: true
            });

            const textX = capX + keyW + 12;
            const maxLabelW = Math.max(120, badgeX - textX - 10);
            const activeScale = titleW <= maxLabelW ? 2 : 1;
            PixelFont.drawText(ctx, banner.title, textX, activeScale === 2 ? boxY + 13 : boxY + 18, {
                pixelSize: activeScale,
                color: '#241608',
                shadowColor: null,
                align: 'left',
                bold: true
            });
            return;
        }

        const isBriefing = Boolean(banner.awaitingSpaceConfirm);
        const boxW = Math.min(maxSafeW, 780);
        const keyScale = banner.keyBadge.length > 4 ? 2 : 3;
        const keyMetrics = PixelFont.measureText(banner.keyBadge, { pixelSize: keyScale, bold: true });
        const capW = Math.max(78, keyMetrics.width + 24);
        const textRelX = 18 + capW + 20;
        const maxBodyW = Math.max(260, boxW - textRelX - 20);

        const wrapPixelLine = (raw: string): string[] => {
            if (!raw) return [];
            const words = raw.split(' ');
            const lines: string[] = [];
            let cur = '';
            for (const w of words) {
                const candidate = cur ? `${cur} ${w}` : w;
                if (cur && PixelFont.measureText(candidate, { pixelSize: 2 }).width > maxBodyW) {
                    lines.push(cur);
                    cur = w;
                } else {
                    cur = candidate;
                }
            }
            if (cur) lines.push(cur);
            return lines;
        };

        const bodyLines: Array<{ text: string; color: string }> = [
            ...wrapPixelLine(banner.subtitle).map(text => ({ text, color: '#3b240f' })),
            ...wrapPixelLine(banner.subtitle2 ?? '').map(text => ({ text, color: '#5c3c1b' }))
        ];

        const lineStepY = 23;
        const bodyBlockH = Math.max(46, bodyLines.length * lineStepY);
        const boxH = (isBriefing ? 98 : 66) + bodyBlockH;
        const idealX = Math.floor((screenWidth - boxW) / 2);
        const boxX = Math.max(leftLimit, Math.min(rightLimit - boxW, idealX));
        // Centered cleanly in the upper-middle sky, strictly clear of VP signs, trees & hiker!
        const boxY = Math.max(66, Math.min(Math.round(screenHeight * 0.14), Math.round(screenHeight * 0.64) - boxH - 148));

        // Handcrafted warm oak & parchment mission board
        ctx.fillStyle = 'rgba(10, 6, 3, 0.78)';
        ctx.fillRect(boxX - 5, boxY - 1, boxW + 10, boxH + 8);
        ctx.fillStyle = '#3b210e';
        ctx.fillRect(boxX - 3, boxY - 3, boxW + 6, boxH + 6);
        ctx.fillStyle = '#f6ead0';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        // Oak top & bottom bevel trim + brass corner pins
        ctx.fillStyle = '#c88a38';
        ctx.fillRect(boxX, boxY, boxW, 6);
        ctx.fillRect(boxX, boxY + boxH - 5, boxW, 5);
        ctx.fillStyle = '#ffe299';
        ctx.fillRect(boxX + 6, boxY + 1, 4, 4);
        ctx.fillRect(boxX + boxW - 10, boxY + 1, 4, 4);

        // Chunky golden keycap badge on the left
        const capH = 66;
        const capX = boxX + 18;
        const capY = boxY + 22;
        ctx.fillStyle = '#241608';
        ctx.fillRect(capX, capY, capW, capH);
        ctx.fillStyle = '#c48329';
        ctx.fillRect(capX + 3, capY + 3, capW - 6, capH - 6);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(capX + 3, capY + 3, capW - 6, capH - 11);
        PixelFont.drawText(ctx, banner.keyBadge, capX + Math.floor(capW / 2), capY + (keyScale === 3 ? 16 : 21), {
            pixelSize: keyScale,
            color: '#1c1208',
            shadowColor: null,
            align: 'center',
            bold: true
        });

        // Compact step counter pill top-right (`3 / 11`) leaving generous width for the big title!
        const stepBadge = `${banner.stepNum} / ${banner.totalSteps}`;
        const badgeW = PixelFont.measureText(stepBadge, { pixelSize: 2, bold: true }).width + 18;
        const badgeX = boxX + boxW - badgeW - 16;
        const badgeY = boxY + 14;
        ctx.fillStyle = '#3b210e';
        ctx.fillRect(badgeX, badgeY, badgeW, 24);
        PixelFont.drawText(ctx, stepBadge, badgeX + Math.floor(badgeW / 2), badgeY + 3, {
            pixelSize: 2,
            color: '#ffd166',
            shadowColor: null,
            align: 'center',
            bold: true
        });

        // Large, razor-sharp Title (auto-fits strictly clear of the step badge!) + Crisp 2x Word-Wrapped Body
        const textX = boxX + textRelX;
        const maxTitleW = Math.max(180, badgeX - textX - 14);
        const titleW3 = PixelFont.measureText(banner.title, { pixelSize: 3, bold: true }).width;
        const titleScale = titleW3 <= maxTitleW ? 3 : 2;
        const titleY = titleScale === 3 ? boxY + 14 : boxY + 18;
        PixelFont.drawText(ctx, banner.title, textX, titleY, {
            pixelSize: titleScale,
            color: '#241608',
            shadowColor: null,
            align: 'left',
            bold: true
        });

        bodyLines.forEach((line, idx) => {
            PixelFont.drawText(ctx, line.text, textX, boxY + 52 + idx * lineStepY, {
                pixelSize: 2,
                color: line.color,
                shadowColor: null,
                align: 'left'
            });
        });

        // Golden pulsing "[SPACE] VERSTANDEN & WEITER" footer bar during Briefing pause!
        if (isBriefing) {
            const barY = boxY + boxH - 40;
            const barX = boxX + 18;
            const barW = boxW - 36;
            const pulse = Math.floor(Date.now() / 420) % 2 === 0;
            ctx.fillStyle = '#3b210e';
            ctx.fillRect(barX, barY, barW, 29);
            ctx.fillStyle = pulse ? '#ffd166' : '#f2bd4e';
            ctx.fillRect(barX + 2, barY + 2, barW - 4, 23);
            const ctaText = tr('▶  [SPACE]  VERSTANDEN & WEITER', '▶  [SPACE]  GOT IT – CONTINUE');
            PixelFont.drawText(ctx, ctaText, barX + Math.floor(barW / 2), barY + 5, {
                pixelSize: 2,
                color: '#1c1208',
                shadowColor: null,
                align: 'center',
                bold: true
            });
        }
    }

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
                    ? tr(`GEWITTER IN ${sec}S - JACKE BEREIT`, `STORM IN ${sec}S - JACKET READY`)
                    : tr(`REGEN IN ${sec}S - JACKE BEREIT`, `RAIN IN ${sec}S - JACKET READY`),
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
        // Never crowd the screen with a secondary top banner while a Buddy/Highlight world card is active!
        if (snapshot.hasActiveWorldCard && !alert.urgent) return;

        const leftBound = offsetX + 278;
        const rightBound = offsetX + uiWidth - NAVI_PHONE_W - 30;
        const availW = rightBound - leftBound;
        if (availW < 240) return;

        const capW = Math.max(28, alert.keyLabel.length * 14 + 12);
        const msgWidthPx = alert.message.length * 12;
        const boxW = Math.min(availW, Math.max(270, msgWidthPx + capW + 46));
        const boxH = 42;

        const isBuzzingJunction = Boolean(nav.activeJunction && snapshot.trailMusicOn);
        const nowMs = Date.now();
        const buzzPhase = nowMs % 1050;
        const inBuzzPulse = isBuzzingJunction && ((buzzPhase < 160) || (buzzPhase >= 230 && buzzPhase < 390));
        const shakeX = inBuzzPulse ? (Math.floor(nowMs / 32) % 2 === 0 ? -3 : 3) : 0;
        const boxX = leftBound + Math.floor((availW - boxW) / 2) + shakeX;
        const boxY = 14;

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
        this.ui.drawPixelText(ctx, alert.keyLabel, capX + Math.floor(capW / 2), capY + 5, 2, '#0a0e0c', 'center', true);

        const textCenterX = capX + capW + Math.floor((boxW - capW - 18) / 2);
        this.ui.drawPixelText(ctx, alert.message, textCenterX, boxY + 14, 2, alert.textCol, 'center');
    }

    /**
     * Compact Top-Left Vital Pill (248 x 48): Stamina + MAX-Cap bar, Pulse & live Flow/Glide state.
     * Gait mode & clock live diegetically on the Hiker (> / >> / >>>) and Navigation Smartphone!
     */
    private drawMinimalTopLeftPill(
        ctx: CanvasRenderingContext2D,
        player: Player,
        offsetX: number
    ): void {
        const x = offsetX + 16;
        const y = 14;
        const w = 254;
        const h = 72;

        const staminaPct = Math.max(0, Math.min(1, player.stamina / GAME_CONFIG.player.baseStamina));
        const capPct = Math.max(0, Math.min(1, player.maxStaminaCap / GAME_CONFIG.player.baseStamina));
        const bpm = Math.round(player.heartRate);
        const isRedline = bpm >= 168;
        const isElevated = bpm >= 148 && bpm < 168;

        const accent = player.glideSeconds > 0
            ? '#7cd1ff'
            : (player.isInFlowZone ? '#ffd166' : (isRedline ? '#ff595e' : '#588c5c'));
        this.drawGlassPill(ctx, x, y, w, h, accent, 0.72);

        // Row 1: Compact Stamina + MAX-Cap bar | %
        const barX = x + 14;
        const barY = y + 9;
        const barW = 166;
        const barH = 11;
        ctx.fillStyle = '#121a16';
        ctx.fillRect(barX, barY, barW, barH);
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

        this.ui.drawPixelText(ctx, `${Math.round(staminaPct * 100)}%`, x + w - 10, y + 8, 2, '#f4f8f5', 'right');

        // Row 2: Tiny beating heart + BPM | Dynamic Flow / Glide / Gait
        const isBeatPeak = Math.sin(player.heartPhase) > 0.65;
        this.ui.drawBeatingHeart(ctx, x + 20, y + 34, isBeatPeak, isRedline ? '#ff4d4d' : '#e65c4f');
        const bpmCol = isRedline ? '#ff595e' : (isElevated ? '#ffd166' : '#a3d977');
        this.ui.drawPixelText(ctx, `${bpm} BPM`, x + 34, y + 28, 2, bpmCol, 'left');

        let rightStatus = player.gait === 'REST'
            ? tr('LOCKER', 'EASY')
            : (player.gait === 'RUSH' ? 'RUSH' : 'TRAIL');
        let rightCol = player.gait === 'REST' ? '#6ee7b7' : (player.gait === 'RUSH' ? '#ff9f43' : '#cfe3d2');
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
        this.ui.drawPixelText(ctx, rightStatus, x + w - 10, y + 28, 2, rightCol, 'right');
        // Subtle bottom divider + Row 3: Shoe Friction / Blister Risk Gauge (always visible at a glance!)
        const row3Y = y + 48;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
        ctx.fillRect(x + 12, row3Y - 3, w - 24, 1);

        if (player.hasBlister) {
            const flash = Math.floor(Date.now() / 320) % 2 === 0;
            this.ui.drawPixelText(
                ctx,
                tr('BLASE! [4] PFLASTER', 'BLISTER! [4] PLASTER'),
                x + Math.floor(w / 2),
                row3Y + 3,
                2,
                flash ? '#ffffff' : '#ff6b5b',
                'center'
            );
        } else if (player.blisterImmunityMeters > 0) {
            const kmLeft = (player.blisterImmunityMeters / 1000).toFixed(1);
            this.ui.drawPixelText(
                ctx,
                tr(`SCHUTZ ${kmLeft}KM`, `SHIELD ${kmLeft}KM`),
                x + 14,
                row3Y + 3,
                2,
                '#7cd1ff',
                'left'
            );
            this.ui.drawPixelText(ctx, '0%', x + w - 10, row3Y + 3, 2, '#a3d977', 'right');
        } else {
            const risk = Math.max(0, Math.min(100, Math.round(player.blisterRisk)));
            const riskCol = risk >= 75 ? '#ff595e' : (risk >= 45 ? '#ffd166' : '#a3d977');
            this.ui.drawPixelText(
                ctx,
                tr('SCHUH', 'SHOE'),
                x + 14,
                row3Y + 3,
                2,
                '#b5c7be',
                'left'
            );
            const fBarX = x + 84;
            const fBarY = row3Y + 6;
            const fBarW = 104;
            const fBarH = 8;
            ctx.fillStyle = '#121a16';
            ctx.fillRect(fBarX, fBarY, fBarW, fBarH);
            const fFillW = Math.round((risk / 100) * fBarW);
            if (fFillW > 0) {
                ctx.fillStyle = riskCol;
                ctx.fillRect(fBarX, fBarY, fFillW, fBarH);
            }
            this.ui.drawPixelText(ctx, `${risk}%`, x + w - 10, row3Y + 3, 2, riskCol, 'right');
        }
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
