import type { NavStatus } from '../../domain/types';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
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

export const NAVI_PHONE_W = 296;
export const NAVI_PHONE_H = 304;

/**
 * Diegetic rugged outdoor navigation smartphone mounted cleanly in the top-right corner:
 * - Chunky phone bezel with big readable clock, GPX status & battery gauge
 * - Large topographic mini-map with curving blue GPX route, VP pins, highlights, benches & live junctions
 * - Synced elevation profile (slope-colored ridge + markers)
 * - Crisp 2x-pixel telemetry footer (KM, slope, elapsed time, next VP & color-coded ETA)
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

    ctx.save();

    // 1. Rugged Outdoor Smartphone Bezel (slate chassis + dark rubber bumper + side buttons)
    ctx.fillStyle = 'rgba(4, 7, 6, 0.74)';
    ctx.fillRect(px - 4, y - 1, w + 8, h + 7);
    ctx.fillStyle = isUrgentJunction ? '#ffd166' : '#2a383f';
    ctx.fillRect(px - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#131b1f';
    ctx.fillRect(px, y, w, h);
    // Top speaker notch + side power/volume buttons
    ctx.fillStyle = '#33434b';
    ctx.fillRect(px + Math.floor(w / 2) - 24, y + 3, 48, 3);
    ctx.fillRect(px + w + 2, y + 48, 3, 24);
    ctx.fillRect(px + w + 2, y + 82, 3, 14);

    const sx = px + 8;
    const sw = w - 16;

    // 2. Smartphone Status Bar (Big crisp 2x Clock | GPX / INTRO / ABZWEIG! | Battery gauge)
    const statusY = y + 10;
    ui.drawPixelText(ctx, clockText, sx + 2, statusY + 1, 2, '#dce7ec', 'left');
    ui.drawPixelText(
        ctx,
        navStatus.offTrackMeters > 0
            ? tr('UMWEG!', 'OFF!')
            : (navStatus.activeJunction ? tr('ABZWEIG!', 'TURN!') : (isIntroMode ? 'INTRO' : 'GPX')),
        sx + Math.floor(sw * 0.53),
        statusY + 1,
        2,
        isUrgentJunction ? '#ffd166' : '#7cd1ff',
        'center'
    );
    // Chunky pixel battery gauge top-right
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

    // 3. Large Topographic Navigation Mini-Map Panel (live scrolling window: -220m .. +2100m ahead)
    const mapX = sx;
    const mapY = y + 32;
    const mapW = sw;
    const mapH = 122;

    ctx.save();
    ctx.beginPath();
    ctx.rect(mapX, mapY, mapW, mapH);
    ctx.clip();

    // Pale olive-green topographic map base
    ctx.fillStyle = '#d4e2bc';
    ctx.fillRect(mapX, mapY, mapW, mapH);

    const playerWorldX = terrain.getOffset() + player.x;
    const behindM = 220;
    const aheadM = 2100;
    const spanM = behindM + aheadM;
    const startWx = playerWorldX - behindM;
    const toMapX = (wx: number) => mapX + Math.round(((wx - startWx) / spanM) * mapW);
    const routeYAt = (wx: number) =>
        mapY + Math.round(mapH * 0.52 + Math.sin(wx * 0.0021) * 24 + Math.cos(wx * 0.0009) * 12);

    // Subtle topographic forest patches & contour rings scrolling naturally with worldX
    const cellStep = 340;
    const firstCell = Math.floor(startWx / cellStep) - 1;
    for (let c = firstCell; c <= firstCell + 10; c++) {
        const cx = toMapX(c * cellStep);
        const cy = mapY + 20 + Math.abs((c * 53) % 74);
        ctx.fillStyle = '#c1d5a1';
        ctx.fillRect(cx - 28, cy - 14, 56, 30);
        ctx.strokeStyle = 'rgba(130, 145, 102, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - 42, cy - 22, 84, 46);
    }

    // Subtle white secondary roads crossing map
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let c = firstCell; c <= firstCell + 9; c += 2) {
        const rx = toMapX(c * cellStep + 140);
        ctx.moveTo(rx - 22, mapY);
        ctx.lineTo(rx + 34, mapY + mapH);
    }
    ctx.stroke();

    // Branching detour/fork path rendered brightly whenever a GPX junction is active!
    if (navStatus.activeJunction) {
        const juncWx = playerWorldX + Math.max(40, navStatus.junctionMeters);
        const jx = Math.min(mapX + mapW - 22, Math.max(mapX + 44, toMapX(juncWx)));
        const jy = routeYAt(juncWx);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(jx, jy);
        ctx.lineTo(jx + 36, jy - 28);
        ctx.moveTo(jx, jy);
        ctx.lineTo(jx + 36, jy + 28);
        ctx.stroke();
        // Pulsing yellow junction beacon ring
        const pulseR = Math.floor(now / 260) % 2 === 0 ? 9 : 6;
        ctx.fillStyle = '#141c20';
        ctx.fillRect(jx - pulseR, jy - pulseR, pulseR * 2, pulseR * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(jx - pulseR + 2, jy - pulseR + 2, pulseR * 2 - 4, pulseR * 2 - 4);
    }

    // Vivid blue curving GPX route line with crisp white casing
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

    // Upcoming Markers right on the Navigation Map (VPs, Landmarks, Photo Spots, Benches, Finish!)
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

    // Live Hiker GPS Position Beacon on the route
    const hikerMapX = toMapX(playerWorldX);
    const hikerMapY = routeYAt(playerWorldX);
    ctx.fillStyle = '#0c1410';
    ctx.fillRect(hikerMapX - 6, hikerMapY - 6, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hikerMapX - 5, hikerMapY - 5, 10, 10);
    ctx.fillStyle = player.isInFlowZone ? '#f59e0b' : '#16a34a';
    ctx.fillRect(hikerMapX - 3, hikerMapY - 3, 6, 6);

    // Compass "N" chip inside top-right corner of map
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillRect(mapX + mapW - 19, mapY + 6, 14, 14);
    ui.drawPixelText(ctx, 'N', mapX + mapW - 12, mapY + 9, 1, '#1b2e1e', 'center', true);

    ctx.restore();

    // 4. Light Telemetry Card Lower Half: Elevation Profile + Crisp 2x Live Route Stats
    const cardY = mapY + mapH;
    const cardH = h - (cardY - y) - 8;
    ctx.fillStyle = '#f4f6f0';
    ctx.fillRect(sx, cardY, sw, cardH);

    // 4a. Tall Elevation Profile (exact 1:1 synced TerrainMath curve!)
    const profX = sx + 8;
    const profY = cardY + 8;
    const profW = sw - 16;
    const profH = 62;
    drawNaviElevationProfile(ctx, terrain, player, screenHeight, profX, profY, profW, profH, markers);

    // 4b. Crisp Divider + 2-Row Telemetry Footer at big, super-readable pixelSize = 2!
    const infoY = profY + profH + 8;
    ctx.fillStyle = '#cdd6c8';
    ctx.fillRect(sx + 8, infoY - 4, sw - 16, 2);

    const walkedKm = terrain.getOffset() / 1000;
    const targetText = targetDistanceKm !== undefined
        ? (Number.isInteger(targetDistanceKm) ? `${targetDistanceKm}` : targetDistanceKm.toFixed(1))
        : '';
    const distLabel = targetDistanceKm !== undefined
        ? `${walkedKm.toFixed(1)}/${targetText}KM`
        : `${walkedKm.toFixed(1)} KM`;
    ui.drawPixelText(ctx, distLabel, sx + 8, infoY + 3, 2, '#1d2b22', 'left', true);

    const slopePrefix = cachedSlope > 1 ? '+' : (cachedSlope < -1 ? '-' : '');
    const slopeCol = cachedSlope >= 12
        ? '#d93829'
        : (cachedSlope >= 4 ? '#c47a14' : (cachedSlope <= -10 ? '#c45d1a' : '#2f7d3a'));
    ui.drawPixelText(ctx, `${slopePrefix}${Math.abs(cachedSlope)}%`, sx + Math.floor(sw * 0.61), infoY + 3, 2, slopeCol, 'center', true);
    ui.drawPixelText(ctx, elapsedText, sx + sw - 8, infoY + 3, 2, '#37474f', 'right', true);

    // Row 2: Next VP or Mode | Color-coded ETA vs Cutoff
    const row2Y = infoY + 26;
    if (targetDistanceKm !== undefined) {
        const vps = terrain.getActiveVpList();
        const nextVpKm = vps.find(vp => vp > walkedKm);
        const leftStr = nextVpKm !== undefined
            ? `VP${terrain.getVpNumber(nextVpKm)} ${Math.max(0.1, nextVpKm - walkedKm).toFixed(1)}KM`
            : tr(`ZIEL ${Math.max(0, targetDistanceKm - walkedKm).toFixed(1)}KM`, `END ${Math.max(0, targetDistanceKm - walkedKm).toFixed(1)}KM`);
        ui.drawPixelText(ctx, leftStr, sx + 8, row2Y, 2, nextVpKm !== undefined ? '#166d91' : '#9c5f14', 'left', true);

        if (projectedTotalSeconds !== undefined && maxTimeSeconds !== undefined) {
            const etaCol = projectedTotalSeconds > maxTimeSeconds ? '#d93829' : '#2f7d3a';
            ui.drawPixelText(ctx, `ETA ${formatHoursMinutes(projectedTotalSeconds, 'H')}`, sx + sw - 8, row2Y, 2, etaCol, 'right', true);
        } else if (isIntroMode) {
            ui.drawPixelText(ctx, 'INTRO', sx + sw - 8, row2Y, 2, '#166d91', 'right', true);
        }
    } else {
        ui.drawPixelText(
            ctx,
            isIntroMode ? tr('INTRO-TOUR', 'INTRO TRAIL') : 'TRAINING',
            sx + 8,
            row2Y,
            2,
            isIntroMode ? '#166d91' : '#2f7d3a',
            'left',
            true
        );
        ui.drawPixelText(ctx, `+${Math.round(player.totalElevationGainMeters)}M`, sx + sw - 8, row2Y, 2, '#37474f', 'right', true);
    }

    // Crisp total route progress bar along bottom edge of phone screen
    if (targetDistanceKm !== undefined) {
        const barY = cardY + cardH - 8;
        const pct = Math.min(1, walkedKm / Math.max(0.1, targetDistanceKm));
        ctx.fillStyle = '#dce4d6';
        ctx.fillRect(sx + 8, barY, sw - 16, 4);
        ctx.fillStyle = '#539e38';
        ctx.fillRect(sx + 8, barY, Math.round((sw - 16) * pct), 4);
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
    // Crisp subtle grid backdrop inside white profile panel
    ctx.fillStyle = '#eef2ea';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#dce3d6';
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
        const barH = Math.max(5, Math.round(norm * (h - 12)) + 5);
        const x0 = x + Math.floor((i * w) / cols);
        const x1 = x + Math.floor(((i + 1) * w) / cols);
        const cw = Math.max(1, x1 - x0);
        const cy = y + h - barH;

        // Charcoal mountain fill + vivid green/amber/red slope top ridge
        ctx.fillStyle = '#2b363d';
        ctx.fillRect(x0, cy, cw, barH);
        const topCol = slope >= 12
            ? '#e63946'
            : (slope >= 4 ? '#f59e0b' : (slope <= -10 ? '#f97316' : '#65a30d'));
        ctx.fillStyle = topCol;
        ctx.fillRect(x0, cy, cw, 4);
    }

    // VP & Landmark pins along the elevation curve
    for (const m of markers) {
        if (m.kind !== 'VP' && m.kind !== 'SIGNATURE' && m.kind !== 'FINISH') continue;
        if (m.worldX < startWx || m.worldX > startWx + spanM) continue;
        const mx = x + Math.round(((m.worldX - startWx) / spanM) * w);
        ctx.fillStyle = m.kind === 'SIGNATURE' ? '#e63946' : (m.kind === 'VP' ? '#1d82b0' : '#d97706');
        ctx.fillRect(mx, y + 3, 2, h - 5);
        ctx.fillRect(mx - 3, y + 3, 8, 6);
    }

    // Live green vertical hiker line & glowing dot
    const playerPx = x + Math.round((behindM / spanM) * w);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(playerPx, y + 3, 3, h - 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(playerPx - 2, y + 1, 7, 7);
    ctx.fillStyle = '#65a30d';
    ctx.fillRect(playerPx - 1, y + 2, 5, 5);
}
