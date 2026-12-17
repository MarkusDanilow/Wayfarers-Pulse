import type { NavStatus } from '../../domain/types';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { PixelFont } from '../../rendering/font/PixelFont';
import { formatHoursMinutes } from '../../utils/math';
import type { Terrain } from '../../world/Terrain';
import type { HudPrimitives } from './HudPrimitives';

export interface MiniMapMarker {
    readonly worldX: number;
    readonly kind: 'VP' | 'SIGNATURE' | 'HIGHLIGHT' | 'BENCH' | 'FINISH';
    readonly label?: string;
}

export interface TrailNaviMapParams {
    readonly x: number;
    readonly y: number;
    readonly terrain: Terrain;
    readonly player: Player;
    readonly screenHeight: number;
    readonly clockText: string;
    readonly elapsedText: string;
    readonly cachedSlope: number;
    readonly targetDistanceKm?: number;
    readonly maxTimeSeconds?: number;
    readonly projectedTotalSeconds?: number;
    readonly navStatus: NavStatus;
    readonly trailMusicOn: boolean;
    readonly isIntroMode?: boolean;
    readonly markers: readonly MiniMapMarker[];
}

export const NAVI_PHONE_W = 312;
export const NAVI_PHONE_H = 354;

/**
 * Diegetic rugged outdoor navigation smartphone mounted cleanly in the top-right corner:
 * - Header bar: Clock | Stage Distance / Urgent GPX Alert | Battery gauge
 * - Topographic route mini-map with curving blue GPX route & upcoming pins
 * - Synced live elevation profile
 * - Structured 3-tile Live Movement bar: TEMPO (km/h) | STEIGUNG (%) | NÄCHSTER VP/ZIEL
 * - Structured Time & Target card: ZEIT / LIMIT + ZIEL-Prognose + color-coded LUFT/SPÄT pill
 */
export function drawTrailNaviMap(
    ctx: CanvasRenderingContext2D,
    ui: HudPrimitives,
    params: TrailNaviMapParams
): void {
    const {
        x,
        y,
        terrain,
        player,
        screenHeight,
        clockText,
        elapsedText,
        cachedSlope,
        targetDistanceKm,
        maxTimeSeconds,
        projectedTotalSeconds,
        navStatus,
        trailMusicOn,
        isIntroMode = false,
        markers
    } = params;

    const w = NAVI_PHONE_W;
    const h = NAVI_PHONE_H;
    const now = Date.now();
    const isUrgentJunction = navStatus.activeJunction || navStatus.offTrackMeters > 0;
    const buzzShake = (navStatus.activeJunction && trailMusicOn && (now % 1050) < 160)
        ? (Math.floor(now / 32) % 2 === 0 ? -3 : 3)
        : 0;
    const px = x + buzzShake;
    const walkedKm = terrain.getOffset() / 1000;

    ctx.save();

    // 1. Rugged Outdoor Smartphone Bezel (slate chassis + rubber bumper + side buttons)
    ctx.fillStyle = 'rgba(4, 7, 6, 0.74)';
    ctx.fillRect(px - 4, y - 1, w + 8, h + 7);
    ctx.fillStyle = isUrgentJunction ? '#ffd166' : '#2a383f';
    ctx.fillRect(px - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#131b1f';
    ctx.fillRect(px, y, w, h);
    // Top speaker notch + side buttons
    ctx.fillStyle = '#33434b';
    ctx.fillRect(px + Math.floor(w / 2) - 24, y + 3, 48, 3);
    ctx.fillRect(px + w + 2, y + 48, 3, 24);
    ctx.fillRect(px + w + 2, y + 82, 3, 14);

    const sx = px + 8;
    const sw = w - 16;

    // 2. Clean Top Status Bar: Clock (left) | Distance or Urgent Turn Alert (center) | Battery (right)
    const statusY = y + 10;
    ui.drawPixelText(ctx, clockText, sx + 2, statusY + 1, 2, '#dce7ec', 'left');

    const targetText = targetDistanceKm !== undefined
        ? (Number.isInteger(targetDistanceKm) ? `${targetDistanceKm}` : targetDistanceKm.toFixed(1))
        : '';
    const centerStatus = navStatus.offTrackMeters > 0
        ? tr('UMWEG!', 'OFF TRACK!')
        : (navStatus.activeJunction
            ? tr('ABZWEIG!', 'JUNCTION!')
            : (targetDistanceKm !== undefined
                ? `${walkedKm.toFixed(1)}/${targetText} KM`
                : `${walkedKm.toFixed(1)} KM`));
    ui.drawPixelText(
        ctx,
        centerStatus,
        sx + Math.floor(sw * 0.54),
        statusY + 1,
        2,
        isUrgentJunction ? '#ffd166' : '#8ce0ff',
        'center',
        true
    );

    const batPct = Math.max(0, Math.min(100, navStatus.battery));
    const batX = sx + sw - 28;
    const batY = statusY + 2;
    ctx.fillStyle = '#90a4ae';
    ctx.fillRect(batX, batY, 24, 11);
    ctx.fillRect(batX + 24, batY + 3, 3, 5);
    ctx.fillStyle = '#131b1f';
    ctx.fillRect(batX + 2, batY + 2, 20, 7);
    ctx.fillStyle = batPct <= 15 ? '#ff595e' : (batPct <= 35 ? '#ffd166' : '#8cb369');
    ctx.fillRect(batX + 3, batY + 3, Math.max(2, Math.round((batPct / 100) * 18)), 5);

    // 3. Topographic Navigation Mini-Map Panel (live scrolling window: -220m .. +2100m ahead)
    const mapX = sx;
    const mapY = y + 32;
    const mapW = sw;
    const mapH = 108;

    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX, mapY, mapW, mapH);
    ctx.clip();

    ctx.fillStyle = '#d4e2bc';
    ctx.fillRect(mapX, mapY, mapW, mapH);

    const playerWorldX = terrain.getOffset() + player.x;
    const behindM = 220;
    const aheadM = 2100;
    const spanM = behindM + aheadM;
    const startWx = playerWorldX - behindM;
    const toMapX = (wx: number) => mapX + Math.round(((wx - startWx) / spanM) * mapW);
    const routeYAt = (wx: number) =>
        mapY + Math.round(mapH * 0.52 + Math.sin(wx * 0.0021) * 21 + Math.cos(wx * 0.0009) * 10);

    const cellStep = 340;
    const firstCell = Math.floor(startWx / cellStep) - 1;
    for (let c = firstCell; c <= firstCell + 10; c++) {
        const cx = toMapX(c * cellStep);
        const cy = mapY + 18 + Math.abs((c * 53) % 68);
        ctx.fillStyle = '#c1d5a1';
        ctx.fillRect(cx - 28, cy - 13, 56, 28);
        ctx.strokeStyle = 'rgba(130, 145, 102, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - 42, cy - 20, 84, 42);
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let c = firstCell; c <= firstCell + 9; c += 2) {
        const rx = toMapX(c * cellStep + 140);
        ctx.moveTo(rx - 22, mapY);
        ctx.lineTo(rx + 34, mapY + mapH);
    }
    ctx.stroke();

    if (navStatus.activeJunction) {
        const juncWx = playerWorldX + Math.max(40, navStatus.junctionMeters);
        const jx = Math.min(mapX + mapW - 22, Math.max(mapX + 44, toMapX(juncWx)));
        const jy = routeYAt(juncWx);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(jx, jy);
        ctx.lineTo(jx + 34, jy - 24);
        ctx.moveTo(jx, jy);
        ctx.lineTo(jx + 34, jy + 24);
        ctx.stroke();
        const pulseR = Math.floor(now / 260) % 2 === 0 ? 9 : 6;
        ctx.fillStyle = '#141c20';
        ctx.fillRect(jx - pulseR, jy - pulseR, pulseR * 2, pulseR * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(jx - pulseR + 2, jy - pulseR + 2, pulseR * 2 - 4, pulseR * 2 - 4);
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
        const wx = startWx + (i / 30) * spanM;
        const rx = mapX + (i / 30) * mapW;
        const ry = routeYAt(wx);
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    ctx.strokeStyle = navStatus.offTrackMeters > 0 ? '#e63946' : '#1d6ce0';
    ctx.lineWidth = 5;
    ctx.stroke();

    for (const m of markers) {
        const mx = toMapX(m.worldX);
        if (mx < mapX + 6 || mx > mapX + mapW - 6) continue;
        const my = routeYAt(m.worldX);

        if (m.kind === 'VP') {
            ctx.fillStyle = '#102430';
            ctx.fillRect(mx - 8, my - 17, 16, 14);
            ctx.fillStyle = '#2596be';
            ctx.fillRect(mx - 7, my - 16, 14, 12);
            ui.drawPixelText(ctx, 'V', mx, my - 13, 1, '#ffffff', 'center');
        } else if (m.kind === 'SIGNATURE') {
            ctx.fillStyle = '#1f130a';
            ctx.fillRect(mx - 8, my - 17, 16, 15);
            ctx.fillStyle = '#e63946';
            ctx.fillRect(mx - 7, my - 16, 14, 13);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(mx - 3, my - 12, 6, 5);
        } else if (m.kind === 'HIGHLIGHT') {
            ctx.fillStyle = '#181c1f';
            ctx.fillRect(mx - 7, my - 15, 14, 11);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(mx - 4, my - 12, 8, 6);
            ctx.fillStyle = '#1d6ce0';
            ctx.fillRect(mx - 2, my - 11, 4, 4);
        } else if (m.kind === 'BENCH') {
            ctx.fillStyle = '#3b210e';
            ctx.fillRect(mx - 6, my - 12, 12, 8);
            ctx.fillStyle = '#d49a62';
            ctx.fillRect(mx - 5, my - 11, 10, 6);
        } else if (m.kind === 'FINISH') {
            ctx.fillStyle = '#141414';
            ctx.fillRect(mx - 8, my - 17, 16, 15);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(mx - 6, my - 15, 6, 5);
            ctx.fillRect(mx, my - 10, 6, 5);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(mx, my - 15, 6, 5);
            ctx.fillRect(mx - 6, my - 10, 6, 5);
        }
    }

    const hikerMapX = toMapX(playerWorldX);
    const hikerMapY = routeYAt(playerWorldX);
    ctx.fillStyle = '#0c1410';
    ctx.fillRect(hikerMapX - 6, hikerMapY - 6, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hikerMapX - 5, hikerMapY - 5, 10, 10);
    ctx.fillStyle = player.isInFlowZone ? '#f59e0b' : '#16a34a';
    ctx.fillRect(hikerMapX - 3, hikerMapY - 3, 6, 6);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillRect(mapX + mapW - 19, mapY + 6, 14, 14);
    ui.drawPixelText(ctx, 'N', mapX + mapW - 12, mapY + 9, 1, '#1b2e1e', 'center', true);

    ctx.restore();

    // 4. Structured Light GPS Computer Telemetry Deck
    const cardY = mapY + mapH;
    const cardH = h - (cardY - y) - 8;
    ctx.fillStyle = '#e7ede2';
    ctx.fillRect(sx, cardY, sw, cardH);

    // 4a. Synced Live Elevation Profile
    const profX = sx + 8;
    const profY = cardY + 6;
    const profW = sw - 16;
    const profH = 50;
    drawNaviElevationProfile(ctx, terrain, player, screenHeight, profX, profY, profW, profH, markers);

    // Helper for razor-sharp 1x micro-labels inside white GPS metric tiles
    const drawMicroLabel = (text: string, cx: number, cy: number, align: 'left' | 'center' | 'right' = 'center') => {
        PixelFont.drawText(ctx, text, cx, cy, {
            pixelSize: 1,
            color: '#46594d',
            shadowColor: null,
            align,
            bold: false
        });
    };

    // 4b. Row 1: 3-Tile Live Hiking Dashboard — [ TEMPO km/h ] [ HANG % ] [ VP / ZIEL ]
    const tileY = profY + profH + 7;
    const tileH = 44;
    const gap = 5;
    const t1W = 104;
    const t2W = 70;
    const t3W = profW - t1W - t2W - gap * 2;
    const t1X = profX;
    const t2X = t1X + t1W + gap;
    const t3X = t2X + t2W + gap;

    const drawTileBox = (tx: number, ty: number, tw: number, th: number, topAccent: string) => {
        ctx.fillStyle = '#c9d4c2';
        ctx.fillRect(tx, ty, tw, th);
        ctx.fillStyle = '#f8faf6';
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.fillStyle = topAccent;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, 2);
    };

    // Tile 1: Live Speed in KM/H (instant pace feedback!)
    const paceKmH = player.isSittingOnBench ? 0 : player.getPaceKmH();
    const isGliding = player.glideSeconds > 0;
    const paceAccent = isGliding
        ? '#2596be'
        : (player.gait === 'RUSH' ? '#d97706' : (player.gait === 'REST' ? '#2f8f4e' : '#4a6354'));
    drawTileBox(t1X, tileY, t1W, tileH, paceAccent);
    drawMicroLabel(tr('TEMPO', 'PACE'), t1X + Math.floor(t1W / 2), tileY + 6, 'center');
    const paceStr = paceKmH.toFixed(1);
    const paceValW = PixelFont.measureText(paceStr, { pixelSize: 2, bold: true }).width;
    const unitW = PixelFont.measureText('KM/H', { pixelSize: 1, bold: false }).width;
    const paceStartX = t1X + Math.floor((t1W - (paceValW + 4 + unitW)) / 2);
    PixelFont.drawText(ctx, paceStr, paceStartX, tileY + 19, {
        pixelSize: 2,
        color: paceAccent === '#4a6354' ? '#18241c' : paceAccent,
        shadowColor: null,
        align: 'left',
        bold: true
    });
    PixelFont.drawText(ctx, 'KM/H', paceStartX + paceValW + 4, tileY + 26, {
        pixelSize: 1,
        color: '#46594d',
        shadowColor: null,
        align: 'left',
        bold: false
    });

    // Tile 2: Live Terrain Slope (%)
    const slopePrefix = cachedSlope > 1 ? '+' : (cachedSlope < -1 ? '-' : '');
    const slopeCol = cachedSlope >= 12
        ? '#d93829'
        : (cachedSlope >= 4 ? '#c47a14' : (cachedSlope <= -10 ? '#c45d1a' : '#2f7d3a'));
    drawTileBox(t2X, tileY, t2W, tileH, slopeCol);
    drawMicroLabel(tr('HANG', 'SLOPE'), t2X + Math.floor(t2W / 2), tileY + 6, 'center');
    PixelFont.drawText(ctx, `${slopePrefix}${Math.abs(cachedSlope)}%`, t2X + Math.floor(t2W / 2), tileY + 19, {
        pixelSize: 2,
        color: slopeCol,
        shadowColor: null,
        align: 'center',
        bold: true
    });

    // Tile 3: Next Waypoint (VP / Finish / Elevation in Free Walk)
    const vps = terrain.getActiveVpList();
    const nextVpKm = targetDistanceKm !== undefined ? vps.find(vp => vp > walkedKm) : undefined;
    const wpLabel = nextVpKm !== undefined
        ? `VP ${terrain.getVpNumber(nextVpKm)}`
        : (targetDistanceKm !== undefined ? tr('BIS ZIEL', 'TO END') : tr('HÖHE', 'GAIN'));
    const wpValue = nextVpKm !== undefined
        ? `${Math.max(0.1, nextVpKm - walkedKm).toFixed(1)}KM`
        : (targetDistanceKm !== undefined
            ? `${Math.max(0, targetDistanceKm - walkedKm).toFixed(1)}KM`
            : `+${Math.round(player.totalElevationGainMeters)}M`);
    const wpCol = nextVpKm !== undefined ? '#166d91' : (targetDistanceKm !== undefined ? '#b56712' : '#2f7d3a');
    drawTileBox(t3X, tileY, t3W, tileH, wpCol);
    drawMicroLabel(wpLabel, t3X + Math.floor(t3W / 2), tileY + 6, 'center');
    PixelFont.drawText(ctx, wpValue, t3X + Math.floor(t3W / 2), tileY + 19, {
        pixelSize: 2,
        color: wpCol,
        shadowColor: null,
        align: 'center',
        bold: true
    });

    // 4c. Row 2: Dedicated Time, Stage Limit & Plain-Language Forecast Card
    const timeY = tileY + tileH + 7;
    const timeH = 66;
    ctx.fillStyle = '#c9d4c2';
    ctx.fillRect(profX, timeY, profW, timeH);
    ctx.fillStyle = '#f8faf6';
    ctx.fillRect(profX + 1, timeY + 1, profW - 2, timeH - 2);

    // Sub-row A: Elapsed Time (left) | Max Stage Limit (right)
    const subAY = timeY + 7;
    drawMicroLabel(tr('ZEIT', 'TIME'), profX + 8, subAY + 5, 'left');
    PixelFont.drawText(ctx, elapsedText, profX + 40, subAY, {
        pixelSize: 2,
        color: '#18241c',
        shadowColor: null,
        align: 'left',
        bold: true
    });

    if (maxTimeSeconds !== undefined) {
        const limitText = formatHoursMinutes(maxTimeSeconds, 'H');
        const limitValW = PixelFont.measureText(limitText, { pixelSize: 2, bold: true }).width;
        drawMicroLabel(tr('LIMIT', 'MAX'), profX + profW - 8 - limitValW - 6, subAY + 5, 'right');
        PixelFont.drawText(ctx, limitText, profX + profW - 8, subAY, {
            pixelSize: 2,
            color: '#2a3e4d',
            shadowColor: null,
            align: 'right',
            bold: true
        });
    } else {
        PixelFont.drawText(
            ctx,
            isIntroMode ? tr('INTRO-MODUS', 'INTRO MODE') : tr('FREIE TOUR', 'FREE HIKE'),
            profX + profW - 8,
            subAY + 4,
            {
                pixelSize: 1,
                color: '#166d91',
                shadowColor: null,
                align: 'right',
                bold: true
            }
        );
    }

    // Crisp horizontal hairline divider inside Time Card
    ctx.fillStyle = '#dde5d7';
    ctx.fillRect(profX + 8, timeY + 31, profW - 16, 1);

    // Sub-row B: Projected Finish (`~03:06H`) + Solid Color-Coded Status Pill (`+1H09 LUFT` / `-12M SPÄT!`)
    const subBY = timeY + 38;
    if (projectedTotalSeconds !== undefined && maxTimeSeconds !== undefined) {
        const diffMinutes = Math.round((maxTimeSeconds - projectedTotalSeconds) / 60);
        const isLate = diffMinutes < 0;
        const isTight = !isLate && diffMinutes < 15;
        const fgCol = isLate ? '#c92a2a' : (isTight ? '#a85f0a' : '#1b6e32');
        const pillBg = isLate ? '#fde4e4' : (isTight ? '#fff3d1' : '#dff5e3');
        const pillBorder = isLate ? '#f5a6a6' : (isTight ? '#f0c869' : '#95d6a4');

        drawMicroLabel(tr('ZIEL', 'EST'), profX + 8, subBY + 5, 'left');
        PixelFont.drawText(ctx, `~${formatHoursMinutes(projectedTotalSeconds, 'H')}`, profX + 40, subBY, {
            pixelSize: 2,
            color: fgCol,
            shadowColor: null,
            align: 'left',
            bold: true
        });

        const absMin = Math.abs(diffMinutes);
        const deltaFmt = absMin >= 60
            ? `${Math.floor(absMin / 60)}H${String(absMin % 60).padStart(2, '0')}`
            : `${absMin}M`;
        const statusText = diffMinutes >= 0
            ? tr(`+${deltaFmt} LUFT`, `+${deltaFmt} SAFE`)
            : tr(`-${deltaFmt} SPÄT!`, `-${deltaFmt} LATE!`);

        const pillTextW = PixelFont.measureText(statusText, { pixelSize: 1, bold: false }).width;
        const pillW = Math.min(118, pillTextW + 16);
        const pillH = 20;
        const pillX = profX + profW - 7 - pillW;
        const pillY = subBY - 1;
        ctx.fillStyle = pillBorder;
        ctx.fillRect(pillX - 1, pillY - 1, pillW + 2, pillH + 2);
        ctx.fillStyle = pillBg;
        ctx.fillRect(pillX, pillY, pillW, pillH);
        PixelFont.drawText(ctx, statusText, pillX + Math.floor(pillW / 2), pillY + 6, {
            pixelSize: 1,
            color: fgCol,
            shadowColor: null,
            align: 'center',
            bold: false
        });
    } else {
        drawMicroLabel(tr('ANSTIEG', 'CLIMB'), profX + 8, subBY + 5, 'left');
        PixelFont.drawText(ctx, `+${Math.round(player.totalElevationGainMeters)}M`, profX + 58, subBY, {
            pixelSize: 2,
            color: '#2f7d3a',
            shadowColor: null,
            align: 'left',
            bold: true
        });
        PixelFont.drawText(ctx, tr('OHNE LIMIT', 'NO LIMIT'), profX + profW - 8, subBY + 5, {
            pixelSize: 1,
            color: '#5a6c60',
            shadowColor: null,
            align: 'right',
            bold: true
        });
    }

    // 4d. Crisp Route Progress Bar along bottom edge of phone screen
    if (targetDistanceKm !== undefined) {
        const barY = cardY + cardH - 11;
        const pct = Math.min(1, walkedKm / Math.max(0.1, targetDistanceKm));
        ctx.fillStyle = '#cdd8c6';
        ctx.fillRect(profX, barY, profW, 5);
        ctx.fillStyle = '#4f9d3a';
        ctx.fillRect(profX, barY, Math.round(profW * pct), 5);
    }

    ctx.restore();
}

function drawNaviElevationProfile(
    ctx: CanvasRenderingContext2D,
    terrain: Terrain,
    player: Player,
    screenHeight: number,
    x: number,
    y: number,
    w: number,
    h: number,
    markers: readonly MiniMapMarker[]
): void {
    ctx.fillStyle = '#f5f8f2';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#dde5d7';
    ctx.fillRect(x, y + Math.floor(h * 0.5), w, 1);

    const rawBaseHeight = screenHeight * 0.64;
    const playerWorldX = terrain.getOffset() + player.x;
    const behindM = 220;
    const aheadM = 2100;
    const spanM = behindM + aheadM;
    const startWx = playerWorldX - behindM;
    const cols = 48;

    const samples: Array<{ alt: number; slope: number }> = [];
    let minAlt = Infinity;
    let maxAlt = -Infinity;
    for (let i = 0; i < cols; i++) {
        const wx = startWx + ((i + 0.5) / cols) * spanM;
        const alt = -terrain.getHeightAt(wx, rawBaseHeight);
        const slope = terrain.getSlopeAt(wx, rawBaseHeight);
        samples.push({ alt, slope });
        if (alt < minAlt) minAlt = alt;
        if (alt > maxAlt) maxAlt = alt;
    }

    const altRange = Math.max(55, maxAlt - minAlt);
    const padBottom = Math.max(0, (altRange - (maxAlt - minAlt)) * 0.45);

    for (let i = 0; i < cols; i++) {
        const { alt, slope } = samples[i];
        const norm = (alt - minAlt + padBottom) / altRange;
        const barH = Math.max(5, Math.round(norm * (h - 10)) + 5);
        const x0 = x + Math.floor((i * w) / cols);
        const x1 = x + Math.floor(((i + 1) * w) / cols);
        const cw = Math.max(1, x1 - x0);
        const cy = y + h - barH;

        ctx.fillStyle = '#2b363d';
        ctx.fillRect(x0, cy, cw, barH);
        const topCol = slope >= 12
            ? '#e63946'
            : (slope >= 4 ? '#f59e0b' : (slope <= -10 ? '#f97316' : '#65a30d'));
        ctx.fillStyle = topCol;
        ctx.fillRect(x0, cy, cw, 3);
    }

    for (const m of markers) {
        if (m.kind !== 'VP' && m.kind !== 'SIGNATURE' && m.kind !== 'FINISH') continue;
        if (m.worldX < startWx || m.worldX > startWx + spanM) continue;
        const mx = x + Math.round(((m.worldX - startWx) / spanM) * w);
        ctx.fillStyle = m.kind === 'SIGNATURE' ? '#e63946' : (m.kind === 'VP' ? '#1d82b0' : '#d97706');
        ctx.fillRect(mx, y + 3, 2, h - 5);
        ctx.fillRect(mx - 3, y + 3, 8, 5);
    }

    const playerPx = x + Math.round((behindM / spanM) * w);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(playerPx, y + 3, 3, h - 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(playerPx - 2, y + 1, 7, 7);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(playerPx - 1, y + 2, 5, 5);
}
