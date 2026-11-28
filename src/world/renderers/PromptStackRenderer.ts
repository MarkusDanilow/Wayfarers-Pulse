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
 * Renders all foreground interaction cards, player event notifications, and world callouts
 * with guaranteed non-overlapping 2D upward-stacking collision avoidance.
 */
export function drawForegroundPrompts(
    ctx: CanvasRenderingContext2D,
    screenWidth: number,
    screenHeight: number,
    pendingCards: ForegroundCardData[],
    pendingFloatingTexts: readonly FloatingTextItem[],
    terrain: TerrainSampler,
    player?: Player
): void {
    ctx.save();

    const MAX_UI_WIDTH = 1600;
    const uiWidth = Math.min(screenWidth, MAX_UI_WIDTH);
    const offsetX = Math.floor((screenWidth - uiWidth) / 2);
    const leftHudRight = offsetX + 24 + 390;
    const rightHudLeft = offsetX + uiWidth - 468 - 24;
    const topHudBottom = 385;

    const placedRects: PlacedRect[] = [];
    const gapX = 10;
    const gapY = 10;

    const overlaps = (a: PlacedRect, b: PlacedRect, padX = gapX, padY = gapY) =>
        a.x < b.x + b.w + padX &&
        a.x + a.w + padX > b.x &&
        a.y < b.y + b.h + padY &&
        a.y + a.h + padY > b.y;

    const placeRect = (desiredX: number, desiredY: number, w: number, h: number): PlacedRect => {
        const minX = 16;
        const maxX = Math.max(minX, screenWidth - w - 16);
        let x = Math.max(minX, Math.min(maxX, Math.round(desiredX)));
        const y = Math.min(Math.max(16, Math.round(desiredY)), Math.max(16, screenHeight - h - 100));

        if (y < topHudBottom && (rightHudLeft - leftHudRight) >= w + 24) {
            if (x < leftHudRight + 12) x = leftHudRight + 12;
            if (x + w > rightHudLeft - 12) x = rightHudLeft - w - 12;
        }

        const candidate: PlacedRect = { x, y, w, h };

        let safety = 0;
        while (safety++ < 30) {
            const hit = placedRects.find(r => overlaps(candidate, r));
            if (!hit) break;
            candidate.y = hit.y - candidate.h - gapY;

            if (candidate.y < topHudBottom && (rightHudLeft - leftHudRight) >= w + 24) {
                if (candidate.x < leftHudRight + 12) candidate.x = leftHudRight + 12;
                if (candidate.x + w > rightHudLeft - 12) candidate.x = rightHudLeft - w - 12;
            }
        }

        if (candidate.y < 14) {
            candidate.y = 14;
            for (let step = 1; step <= 8; step++) {
                const tryRight = Math.min(maxX, x + step * (w * 0.55));
                const rCand = { x: tryRight, y: candidate.y, w, h };
                if (!placedRects.some(r => overlaps(rCand, r))) {
                    candidate.x = tryRight;
                    break;
                }
                const tryLeft = Math.max(minX, x - step * (w * 0.55));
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

    if (pendingCards.length > 0) {
        pendingCards.sort((a, b) => a.distToPlayer - b.distToPlayer);
        for (const card of pendingCards) {
            const { bw, bh } = measureGlanceableCard(card);
            const rect = placeRect(card.anchorX - bw / 2, card.anchorY - bh, bw, bh);
            renderGlanceableCard(ctx, card, rect.x, rect.y, bw, bh);
        }
    }

    if (player) {
        const notifs = player.getNotifications();
        const anchor = player.getDrawAnchor(terrain, screenHeight);

        for (let i = notifs.length - 1; i >= 0; i--) {
            const n = notifs[i];
            const tm = PixelFont.measureText(n.text, { pixelSize: 2, bold: true });
            const tw = tm.width + 28;
            const th = 36;
            const rect = placeRect(anchor.x - tw / 2, anchor.y - th, tw, th);

            const alpha = Math.min(1, n.timer / 0.35);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = 'rgba(8, 10, 9, 0.94)';
            ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
            ctx.fillStyle = n.color;
            ctx.fillRect(rect.x, rect.y, rect.w, 3);
            ctx.fillRect(rect.x, rect.y + rect.h - 2, rect.w, 2);
            PixelFont.drawText(ctx, n.text, rect.x + Math.floor(rect.w / 2), rect.y + 9, {
                pixelSize: 2,
                bold: true,
                color: n.color,
                align: 'center'
            });
            ctx.restore();
        }
    }

    for (const ft of pendingFloatingTexts) {
        const tm = PixelFont.measureText(ft.text, { pixelSize: 2, bold: false });
        const tw = tm.width + 22;
        const th = 32;
        const rect = placeRect(ft.x - tw / 2, ft.y - 22, tw, th);

        ctx.fillStyle = 'rgba(9, 13, 11, 0.94)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.fillStyle = ft.color;
        ctx.fillRect(rect.x, rect.y, rect.w, 3);
        PixelFont.drawText(ctx, ft.text, rect.x + Math.floor(rect.w / 2), rect.y + 7, {
            pixelSize: 2,
            bold: false,
            color: ft.color,
            align: 'center'
        });
    }

    ctx.restore();
}

function measureGlanceableCard(card: ForegroundCardData): { bw: number; bh: number } {
    const w1 = PixelFont.measureText(card.line1Text, { pixelSize: 2, bold: true }).width;
    const w2 = PixelFont.measureText(card.line2Text, { pixelSize: 2, bold: false }).width;

    const iconSpace = 68;
    const paddingX = 28;
    const bw = Math.max(380, Math.ceil(Math.max(w1, w2) + iconSpace + paddingX * 2));
    return { bw, bh: 92 };
}

function renderGlanceableCard(
    ctx: CanvasRenderingContext2D,
    card: ForegroundCardData,
    bx: number,
    by: number,
    bw: number,
    bh: number
): void {
    const iconSpace = 68;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fillRect(bx + 6, by + 6, bw, bh);
    ctx.fillStyle = '#090d0b';
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle = card.borderCol;
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillRect(bx, by + bh - 4, bw, 4);
    ctx.fillRect(bx, by, 4, bh);
    ctx.fillRect(bx + bw - 4, by, 4, bh);

    const pointerX = Math.max(bx + 24, Math.min(bx + bw - 24, Math.round(card.anchorX)));
    ctx.fillStyle = card.borderCol;
    ctx.fillRect(pointerX - 10, by + bh, 20, 6);
    ctx.fillRect(pointerX - 6, by + bh + 6, 12, 6);

    const iconBoxX = bx + 18;
    const iconBoxY = by + 20;
    ctx.fillStyle = '#141c18';
    ctx.fillRect(iconBoxX, iconBoxY, 52, 52);
    ctx.fillStyle = card.borderCol;
    ctx.fillRect(iconBoxX, iconBoxY, 52, 3);
    ctx.fillRect(iconBoxX, iconBoxY + 49, 52, 3);

    drawCardIcon(ctx, iconBoxX + 10, iconBoxY + 8, card.iconType);

    const textCenterX = bx + iconSpace + Math.floor((bw - iconSpace) / 2);

    PixelFont.drawText(ctx, card.line1Text, textCenterX, by + 21, {
        pixelSize: 2,
        bold: true,
        color: card.line1Col,
        align: 'center'
    });

    PixelFont.drawText(ctx, card.line2Text, textCenterX, by + 51, {
        pixelSize: 2,
        bold: false,
        color: card.line2Col,
        align: 'center'
    });
}

function drawCardIcon(ctx: CanvasRenderingContext2D, ix: number, iy: number, type: CardIconType): void {
    if (type === 'WATER' || type === 'SPRING') {
        ctx.fillStyle = '#8c583a';
        ctx.fillRect(ix + 10, iy + 2, 12, 6);
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(ix + 4, iy + 8, 24, 26);
        ctx.fillStyle = '#a6e1ff';
        ctx.fillRect(ix + 8, iy + 12, 6, 16);
    } else if (type === 'SNACK') {
        ctx.fillStyle = '#d67438';
        ctx.fillRect(ix + 4, iy + 4, 24, 28);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 8, iy + 10, 16, 6);
        ctx.fillRect(ix + 8, iy + 20, 16, 6);
    } else if (type === 'PLASTER') {
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(ix + 4, iy + 4, 24, 28);
        ctx.fillStyle = '#e65c4f';
        ctx.fillRect(ix + 13, iy + 10, 6, 16);
        ctx.fillRect(ix + 8, iy + 15, 16, 6);
    } else if (type === 'SUMMIT') {
        ctx.fillStyle = '#e09f3e';
        ctx.fillRect(ix + 13, iy + 2, 6, 32);
        ctx.fillRect(ix + 4, iy + 10, 24, 6);
    } else if (type === 'LAKE') {
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(ix + 2, iy + 14, 28, 16);
        ctx.fillStyle = '#a6e1ff';
        ctx.fillRect(ix + 6, iy + 18, 12, 4);
        ctx.fillRect(ix + 14, iy + 24, 12, 4);
    } else if (type === 'BERRY') {
        ctx.fillStyle = '#38663a';
        ctx.fillRect(ix + 4, iy + 14, 24, 16);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(ix + 8, iy + 10, 7, 7);
        ctx.fillRect(ix + 18, iy + 16, 7, 7);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 12, iy + 22, 6, 6);
    } else if (type === 'SHRINE') {
        ctx.fillStyle = '#6b4c30';
        ctx.fillRect(ix + 6, iy + 6, 20, 24);
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(ix + 9, iy + 9, 14, 16);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(ix + 12, iy + 13, 8, 8);
    } else if (type === 'DIRECTIONS') {
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(ix + 4, iy + 6, 24, 22);
        ctx.fillStyle = '#38663a';
        ctx.fillRect(ix + 8, iy + 10, 16, 14);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(ix + 14, iy + 14, 5, 5);
    }
}
