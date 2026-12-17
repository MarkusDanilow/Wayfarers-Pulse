import type { TerrainSampler } from '../../domain/types';
import type { Player } from '../../entities/Player';
import { PixelFont } from '../../rendering/font/PixelFont';
import type { CardIconType, FloatingTextItem, ForegroundCardData } from '../types';

interface PlacedRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * Renders calm, ultra-scannable foreground interaction/quest cards (with pulsing [SPACE] keycap badges),
 * compact floating player micro-toasts (capped at 2 simultaneously), and whisper-light ambient callouts
 * with guaranteed 2D collision avoidance around the HUD.
 */
export function drawForegroundPrompts(
    ctx: CanvasRenderingContext2D,
    screenWidth: number,
    screenHeight: number,
    pendingCards: ForegroundCardData[],
    pendingFloatingTexts: readonly FloatingTextItem[],
    terrain: TerrainSampler,
    player?: Player,
    suppressWorldCards = false
): void {
    ctx.save();

    const MAX_UI_WIDTH = 1600;
    const uiWidth = Math.min(screenWidth, MAX_UI_WIDTH);
    const offsetX = Math.floor((screenWidth - uiWidth) / 2);
    const leftHudRight = offsetX + 18 + 264;
    const rightHudLeft = offsetX + uiWidth - 334 - 16;
    const topHudBottom = 374;

    const placedRects: PlacedRect[] = [];
    const gapX = 10;
    const gapY = 8;

    const overlaps = (a: PlacedRect, b: PlacedRect, padX = gapX, padY = gapY) =>
        a.x < b.x + b.w + padX &&
        a.x + a.w + padX > b.x &&
        a.y < b.y + b.h + padY &&
        a.y + a.h + padY > b.y;

    const placeRect = (desiredX: number, desiredY: number, w: number, h: number): PlacedRect => {
        const minX = 16;
        const maxX = Math.max(minX, screenWidth - w - 16);
        let x = Math.max(minX, Math.min(maxX, Math.round(desiredX)));
        const y = Math.min(Math.max(84, Math.round(desiredY)), Math.max(84, screenHeight - h - 104));

        if (y < topHudBottom && (rightHudLeft - leftHudRight) >= w + 24) {
            if (x < leftHudRight + 12) x = leftHudRight + 12;
            if (x + w > rightHudLeft - 12) x = rightHudLeft - w - 12;
        }

        const candidate: PlacedRect = { x, y, w, h };

        let safety = 0;
        while (safety++ < 24) {
            const hit = placedRects.find(r => overlaps(candidate, r));
            if (!hit) break;
            candidate.y = hit.y - candidate.h - gapY;

            if (candidate.y < topHudBottom && (rightHudLeft - leftHudRight) >= w + 24) {
                if (candidate.x < leftHudRight + 12) candidate.x = leftHudRight + 12;
                if (candidate.x + w > rightHudLeft - 12) candidate.x = rightHudLeft - w - 12;
            }
        }

        if (candidate.y < 84) {
            candidate.y = 84;
            for (let step = 1; step <= 6; step++) {
                const tryRight = Math.min(maxX, x + step * (w * 0.52));
                const rCand = { x: tryRight, y: candidate.y, w, h };
                if (!placedRects.some(r => overlaps(rCand, r))) {
                    candidate.x = tryRight;
                    break;
                }
                const tryLeft = Math.max(minX, x - step * (w * 0.52));
                const lCand = { x: tryLeft, y: candidate.y, w, h };
                if (!placedRects.some(r => overlaps(lCand, r))) {
                    candidate.x = tryLeft;
                    break;
                }
            }
        }

        placedRects.push(candidate);
        return candidate;
    };

    // 1. Focus-only Interaction / Quest Card (strictly max 1 at a time):
    // Suppressed while an urgent GPX junction [H], modal dialog, or bench rest is active!
    let hasRenderedActionCard = false;
    if (!suppressWorldCards && pendingCards.length > 0) {
        pendingCards.sort((a, b) => {
            const aAct = a.actionable !== false ? 0 : 1;
            const bAct = b.actionable !== false ? 0 : 1;
            if (aAct !== bAct) return aAct - bAct;
            return a.distToPlayer - b.distToPlayer;
        });
        const primaryCard = pendingCards[0];
        const { bw, bh, hasSpaceKey, cleanTitle } = measureActionCard(primaryCard);
        const rect = placeRect(primaryCard.anchorX - bw / 2, primaryCard.anchorY - bh - 6, bw, bh);
        renderActionCard(ctx, primaryCard, cleanTitle, hasSpaceKey, rect.x, rect.y, bw, bh);
        hasRenderedActionCard = true;
    }

    // 2. Compact Floating Micro-Toast (strictly max 1 visible at a time — never stacked!)
    if (player) {
        const allNotifs = player.getNotifications();
        const latest = allNotifs.length > 0 ? allNotifs[allNotifs.length - 1] : null;
        if (latest) {
            const anchor = player.getDrawAnchor(terrain, screenHeight);
            const progress = 1 - Math.min(1, latest.timer / Math.max(0.1, latest.maxTimer));
            const floatLift = Math.round(progress * 14);
            const tm = PixelFont.measureText(latest.text, { pixelSize: 2, bold: true });
            const tw = tm.width + 26;
            const th = 30;
            const rect = placeRect(anchor.x - tw / 2, anchor.y - th - 6 - floatLift, tw, th);

            const alpha = Math.min(1, latest.timer / 0.35);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = 'rgba(7, 11, 9, 0.90)';
            ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
            ctx.fillStyle = latest.color;
            ctx.fillRect(rect.x, rect.y, 5, rect.h);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.fillRect(rect.x + 5, rect.y, rect.w - 5, 2);
            PixelFont.drawText(ctx, latest.text, rect.x + 15, rect.y + 6, {
                pixelSize: 2,
                bold: true,
                color: latest.color,
                align: 'left'
            });
            ctx.restore();
        }
    }

    // 3. Whisper-light Ambient World Callout (0 while an action card or modal/junction is active; max 1 otherwise!)
    if (!suppressWorldCards && !hasRenderedActionCard && pendingFloatingTexts.length > 0) {
        const ft = pendingFloatingTexts[0];
        const tm = PixelFont.measureText(ft.text, { pixelSize: 2, bold: false });
        const tw = tm.width + 20;
        const th = 26;
        const rect = placeRect(ft.x - tw / 2, ft.y - 24, tw, th);

        ctx.fillStyle = 'rgba(8, 12, 10, 0.80)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.fillStyle = ft.color;
        ctx.fillRect(rect.x, rect.y, 4, rect.h);
        PixelFont.drawText(ctx, ft.text, rect.x + 12, rect.y + 4, {
            pixelSize: 2,
            bold: false,
            color: ft.color,
            align: 'left'
        });
    }

    ctx.restore();
}

function parseActionTitle(rawTitle: string): { hasSpaceKey: boolean; cleanTitle: string } {
    const match = rawTitle.match(/^\[(SPACE|LEERTASTE)\]\s*(.*)$/i);
    if (match) {
        return { hasSpaceKey: true, cleanTitle: match[2].trim() };
    }
    return { hasSpaceKey: false, cleanTitle: rawTitle };
}

function measureActionCard(card: ForegroundCardData): {
    bw: number;
    bh: number;
    hasSpaceKey: boolean;
    cleanTitle: string;
} {
    const { hasSpaceKey, cleanTitle } = parseActionTitle(card.line1Text);
    const keycapW = hasSpaceKey ? 78 : 0;
    const w1 = PixelFont.measureText(cleanTitle, { pixelSize: 2, bold: true }).width + keycapW;
    const w2 = PixelFont.measureText(card.line2Text, { pixelSize: 2, bold: false }).width;

    const iconArea = 56;
    const padRight = 18;
    const bw = Math.max(248, Math.ceil(iconArea + Math.max(w1, w2) + padRight));
    return { bw, bh: 64, hasSpaceKey, cleanTitle };
}

function renderActionCard(
    ctx: CanvasRenderingContext2D,
    card: ForegroundCardData,
    cleanTitle: string,
    hasSpaceKey: boolean,
    bx: number,
    by: number,
    bw: number,
    bh: number
): void {
    const pulse = Math.floor(Date.now() / 360) % 2 === 0;

    // Light airy drop shadow + sleek translucent glass card (less heavy over the landscape!)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(bx + 3, by + 3, bw, bh);

    ctx.fillStyle = 'rgba(10, 16, 14, 0.84)';
    ctx.fillRect(bx, by, bw, bh);

    // Subtle crisp rim + slender left accent stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(bx, by, bw, 2);
    ctx.fillRect(bx, by + bh - 2, bw, 2);
    ctx.fillRect(bx + bw - 2, by, 2, bh);
    ctx.fillStyle = card.borderCol;
    ctx.fillRect(bx, by, 5, bh);

    // Subtle pointer chevron toward the world entity
    const pointerX = Math.max(bx + 24, Math.min(bx + bw - 24, Math.round(card.anchorX)));
    ctx.fillStyle = card.borderCol;
    ctx.fillRect(pointerX - 6, by + bh, 12, 4);
    ctx.fillRect(pointerX - 3, by + bh + 4, 6, 3);

    // Compact Icon Well (40x40)
    const iconBoxX = bx + 11;
    const iconBoxY = by + 12;
    ctx.fillStyle = 'rgba(20, 30, 26, 0.9)';
    ctx.fillRect(iconBoxX, iconBoxY, 40, 40);
    ctx.fillStyle = card.borderCol;
    ctx.fillRect(iconBoxX, iconBoxY, 40, 2);
    ctx.fillRect(iconBoxX, iconBoxY + 38, 40, 2);
    drawCardIcon(ctx, iconBoxX + 4, iconBoxY + 4, card.iconType);

    // Content column (left-aligned for instant scan speed!)
    const contentX = bx + 60;
    let titleX = contentX;

    if (hasSpaceKey) {
        // Compact 3D Pixel Keycap Badge [SPACE]
        const capW = 68;
        const capH = 22;
        const capY = by + 9;
        ctx.fillStyle = '#7a5a1b';
        ctx.fillRect(contentX, capY + 2, capW, capH);
        ctx.fillStyle = pulse ? '#ffe280' : '#ffd166';
        ctx.fillRect(contentX, capY, capW, capH - 1);
        ctx.fillStyle = '#fff5cc';
        ctx.fillRect(contentX + 2, capY, capW - 4, 2);
        PixelFont.drawText(ctx, 'SPACE', contentX + Math.floor(capW / 2), capY + 1, {
            pixelSize: 2,
            bold: true,
            color: '#14120d',
            shadowColor: null,
            align: 'center'
        });
        titleX = contentX + capW + 8;
    }

    // Title Line
    PixelFont.drawText(ctx, cleanTitle, titleX, by + 11, {
        pixelSize: 2,
        bold: true,
        color: card.line1Col,
        align: 'left'
    });

    // Clear Reward / Trade Summary Line
    PixelFont.drawText(ctx, card.line2Text, contentX, by + 38, {
        pixelSize: 2,
        bold: false,
        color: card.line2Col,
        align: 'left'
    });
}

function drawCardIcon(ctx: CanvasRenderingContext2D, ix: number, iy: number, type: CardIconType): void {
    if (type === 'WATER' || type === 'SPRING') {
        ctx.fillStyle = '#181412';
        ctx.fillRect(ix + 9, iy + 1, 14, 7);
        ctx.fillStyle = '#a36b46';
        ctx.fillRect(ix + 10, iy + 2, 12, 5);
        ctx.fillStyle = '#12293d';
        ctx.fillRect(ix + 3, iy + 7, 26, 26);
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(ix + 5, iy + 9, 22, 22);
        ctx.fillStyle = '#b3ebff';
        ctx.fillRect(ix + 8, iy + 11, 5, 14);
    } else if (type === 'SNACK') {
        ctx.fillStyle = '#1a120c';
        ctx.fillRect(ix + 3, iy + 3, 26, 28);
        ctx.fillStyle = '#d67438';
        ctx.fillRect(ix + 5, iy + 5, 22, 24);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 7, iy + 9, 18, 5);
        ctx.fillRect(ix + 7, iy + 19, 18, 5);
    } else if (type === 'PLASTER') {
        ctx.fillStyle = '#1a1612';
        ctx.fillRect(ix + 3, iy + 3, 26, 28);
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(ix + 5, iy + 5, 22, 24);
        ctx.fillStyle = '#e65c4f';
        ctx.fillRect(ix + 13, iy + 9, 6, 16);
        ctx.fillRect(ix + 8, iy + 14, 16, 6);
    } else if (type === 'SUMMIT') {
        ctx.fillStyle = '#1c150c';
        ctx.fillRect(ix + 12, iy + 1, 8, 32);
        ctx.fillRect(ix + 3, iy + 9, 26, 8);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 14, iy + 3, 4, 28);
        ctx.fillRect(ix + 5, iy + 11, 22, 4);
    } else if (type === 'LAKE') {
        ctx.fillStyle = '#12384a';
        ctx.fillRect(ix + 2, iy + 12, 28, 18);
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(ix + 4, iy + 14, 24, 14);
        ctx.fillStyle = '#ccf2ff';
        ctx.fillRect(ix + 6, iy + 17, 11, 3);
        ctx.fillRect(ix + 14, iy + 23, 11, 3);
    } else if (type === 'BERRY') {
        ctx.fillStyle = '#2d5938';
        ctx.fillRect(ix + 4, iy + 13, 24, 16);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(ix + 7, iy + 9, 8, 8);
        ctx.fillRect(ix + 18, iy + 15, 8, 8);
        ctx.fillStyle = '#5c4d9e';
        ctx.fillRect(ix + 12, iy + 21, 7, 7);
        ctx.fillStyle = '#ffd6e0';
        ctx.fillRect(ix + 9, iy + 11, 2, 2);
        ctx.fillRect(ix + 20, iy + 17, 2, 2);
    } else if (type === 'SHRINE') {
        ctx.fillStyle = '#5c3c24';
        ctx.fillRect(ix + 5, iy + 5, 22, 24);
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(ix + 8, iy + 8, 16, 18);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(ix + 12, iy + 13, 8, 8);
    } else if (type === 'DIRECTIONS') {
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(ix + 4, iy + 6, 24, 22);
        ctx.fillStyle = '#38663a';
        ctx.fillRect(ix + 7, iy + 9, 18, 16);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 10, iy + 15, 12, 3);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(ix + 18, iy + 13, 5, 6);
    } else if (type === 'CASTLE') {
        ctx.fillStyle = '#5c6870';
        ctx.fillRect(ix + 5, iy + 8, 22, 22);
        ctx.fillStyle = '#8b98a3';
        ctx.fillRect(ix + 5, iy + 4, 5, 5);
        ctx.fillRect(ix + 13, iy + 4, 6, 5);
        ctx.fillRect(ix + 22, iy + 4, 5, 5);
        ctx.fillStyle = '#14191f';
        ctx.fillRect(ix + 12, iy + 18, 8, 12);
        ctx.fillStyle = '#3a6e3e';
        ctx.fillRect(ix + 5, iy + 13, 5, 10);
    } else if (type === 'TOWER') {
        ctx.fillStyle = '#734f32';
        ctx.fillRect(ix + 10, iy + 12, 12, 18);
        ctx.fillStyle = '#45515c';
        ctx.fillRect(ix + 6, iy + 8, 20, 5);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 14, iy + 2, 2, 7);
        ctx.fillStyle = '#d93829';
        ctx.fillRect(ix + 16, iy + 2, 7, 4);
    } else if (type === 'SIGNATURE') {
        // Golden world-wonder star / monument crest
        ctx.fillStyle = '#291f0c';
        ctx.fillRect(ix + 4, iy + 4, 24, 24);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 13, iy + 3, 6, 26);
        ctx.fillRect(ix + 3, iy + 13, 26, 6);
        ctx.fillRect(ix + 8, iy + 8, 16, 16);
        ctx.fillStyle = '#fff5cc';
        ctx.fillRect(ix + 12, iy + 12, 8, 8);
    } else if (type === 'COMPANION') {
        // Warm golden Trail-Familie friendship heart / emblem
        ctx.fillStyle = '#2b1b12';
        ctx.fillRect(ix + 3, iy + 5, 26, 22);
        ctx.fillStyle = '#ff9f43';
        ctx.fillRect(ix + 5, iy + 7, 9, 9);
        ctx.fillRect(ix + 18, iy + 7, 9, 9);
        ctx.fillRect(ix + 7, iy + 13, 18, 8);
        ctx.fillRect(ix + 11, iy + 21, 10, 4);
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(ix + 7, iy + 9, 4, 4);
        ctx.fillRect(ix + 13, iy + 13, 6, 4);
    } else if (type === 'BENCH') {
        // Cozy wooden park bench icon
        ctx.fillStyle = '#1f140d';
        ctx.fillRect(ix + 3, iy + 7, 26, 20);
        ctx.fillStyle = '#a87246';
        ctx.fillRect(ix + 5, iy + 9, 22, 4);
        ctx.fillRect(ix + 5, iy + 15, 22, 4);
        ctx.fillStyle = '#d49a62';
        ctx.fillRect(ix + 4, iy + 20, 24, 4);
        ctx.fillStyle = '#5c3c24';
        ctx.fillRect(ix + 7, iy + 24, 3, 5);
        ctx.fillRect(ix + 22, iy + 24, 3, 5);
    }
}
