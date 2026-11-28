import { tr } from '../../i18n/i18n';
import { PixelFont } from '../../rendering/font/PixelFont';
import type { FloatingTextItem, ForegroundCardData } from '../types';

export type GroundHeightLookup = (worldX: number) => number;

export function drawPixelStartArch(
    ctx: CanvasRenderingContext2D,
    centerWx: number,
    sx: number,
    y: number,
    P: number,
    getPixelHeightAt: GroundHeightLookup
): void {
    ctx.fillStyle = '#e09f3e';
    ctx.fillRect(sx - P * 6, y - 4, P * 12, P);

    ctx.fillStyle = '#3d2b22';
    ctx.fillRect(sx - P * 9, y - P * 20, P * 2, P * 20);
    ctx.fillRect(sx + P * 8, y - P * 20, P * 2, P * 20);

    const startLabel = tr('★ START • VIEL ERFOLG! ★', '★ START • GOOD LUCK! ★');
    const startTextW = PixelFont.measureText(startLabel, { pixelSize: 2, bold: true }).width;
    const bw = Math.max(P * 23, Math.ceil(startTextW) + 40);
    const bx = sx - Math.floor(bw / 2);
    const by = y - P * 24;
    const bh = P * 7;

    ctx.fillStyle = '#090d0b';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#8cb369';
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillRect(bx, by + bh - 4, bw, 4);
    ctx.fillRect(bx, by, 4, bh);
    ctx.fillRect(bx + bw - 4, by, 4, bh);

    PixelFont.drawText(ctx, startLabel, sx, by + Math.floor((bh - 20) / 2), {
        pixelSize: 2,
        bold: true,
        color: '#ffd166',
        align: 'center'
    });

    const wave = Math.floor(Date.now() / 240) % 2;
    const leftY = getPixelHeightAt(centerWx - P * 13);
    ctx.fillStyle = '#c85a32';
    ctx.fillRect(sx - P * 13, leftY - P * 6, P * 2, P * 6);
    ctx.fillStyle = '#8d5524';
    ctx.fillRect(sx - P * 13, leftY - P * 8, P * 2, P * 2);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - P * 11, leftY - P * (7 + wave), P, P * 2);
}

export function drawPixelFinishArena(
    ctx: CanvasRenderingContext2D,
    centerWx: number,
    sx: number,
    y: number,
    P: number,
    nightFactor: number,
    getPixelHeightAt: GroundHeightLookup,
    floatingTexts: FloatingTextItem[]
): void {
    const now = Date.now();
    const cheerStep = Math.floor(now / 200) % 2;

    ctx.fillStyle = '#9e2a2b';
    ctx.fillRect(sx - P * 18, y - 4, P * 36, P);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx - P * 2, y - 4, P * 4, P);

    const spectators = [
        { dx: -16, skin: '#3b2219', shirt: '#e09f3e', hair: '#181412' },
        { dx: -13, skin: '#f2ccb0', shirt: '#3d6b8c', hair: '#d9a441' },
        { dx: 12, skin: '#8d5524', shirt: '#8cb369', hair: '#3b2314' },
        { dx: 15, skin: '#c68642', shirt: '#7a4b6e', hair: '#181412' }
    ];

    spectators.forEach((sp, idx) => {
        const spWx = centerWx + sp.dx * P;
        const spSx = sx + sp.dx * P;
        const spY = getPixelHeightAt(spWx);
        const jump = ((idx + cheerStep) % 2) * 4;

        ctx.fillStyle = '#1e2923';
        ctx.fillRect(spSx, spY - P * 2, P * 2, P * 2);
        ctx.fillStyle = sp.shirt;
        ctx.fillRect(spSx, spY - P * 6 - jump, P * 2, P * 4);
        ctx.fillStyle = sp.skin;
        ctx.fillRect(spSx, spY - P * 8 - jump, P * 2, P * 2);
        ctx.fillStyle = sp.hair;
        ctx.fillRect(spSx, spY - P * 9 - jump, P * 2, P);
        ctx.fillStyle = sp.shirt;
        ctx.fillRect(spSx - P, spY - P * (7 + ((idx + cheerStep) % 2)) - jump, P, P * 2);
        ctx.fillRect(spSx + P * 2, spY - P * (7 + ((idx + cheerStep) % 2)) - jump, P, P * 2);
    });

    ctx.fillStyle = '#3d2b22';
    ctx.fillRect(sx - P * 10, y - P * 24, P * 2, P * 24);
    ctx.fillRect(sx + P * 9, y - P * 24, P * 2, P * 24);

    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - P * 10, y - P * 14, P * 2, P * 2);
    ctx.fillRect(sx + P * 9, y - P * 14, P * 2, P * 2);

    if (nightFactor > 0.1) {
        ctx.fillStyle = `rgba(255, 209, 102, ${0.28 * nightFactor})`;
        ctx.fillRect(sx - P * 16, y - P * 22, P * 34, P * 22);
    }

    const finishLabel = tr('★ ZIEL • FINISHER ★', '★ FINISH • FINISHER! ★');
    const finishTextW = PixelFont.measureText(finishLabel, { pixelSize: 3, bold: true }).width;
    const bw = Math.max(P * 27, Math.ceil(finishTextW) + 52);
    const bx = sx - Math.floor(bw / 2);
    const by = y - P * 29;
    const bh = P * 9;

    ctx.fillStyle = '#e63946';
    ctx.fillRect(bx + P, by - P * 4, P * 3 + cheerStep * P, P * 2);
    ctx.fillRect(bx + bw - P * 4, by - P * 4, P * 3 + cheerStep * P, P * 2);
    ctx.fillStyle = '#c2cfd6';
    ctx.fillRect(bx + P, by - P * 4, 3, P * 4);
    ctx.fillRect(bx + bw - P * 4, by - P * 4, 3, P * 4);

    ctx.fillStyle = '#090d0b';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillRect(bx, by + bh - 5, bw, 5);
    ctx.fillRect(bx, by, 5, bh);
    ctx.fillRect(bx + bw - 5, by, 5, bh);

    PixelFont.drawText(ctx, finishLabel, sx, by + Math.floor((bh - 30) / 2) + 2, {
        pixelSize: 3,
        bold: true,
        color: '#ffd166',
        align: 'center'
    });

    floatingTexts.push({
        x: sx,
        y: y - P * 11,
        text: tr('🎉 JAWOLL! ZIEH DURCH INS ZIEL!', '🎉 PUSH THROUGH TO THE FINISH!'),
        color: '#ffd166'
    });
}

export function drawBustlingVP(
    ctx: CanvasRenderingContext2D,
    centerWx: number,
    sx: number,
    y: number,
    km: number,
    vpNum: number,
    P: number,
    nightFactor: number,
    getPixelHeightAt: GroundHeightLookup,
    floatingTexts: FloatingTextItem[]
): void {
    const now = Date.now();
    const animStep = Math.floor(now / 260) % 2;

    const leftBenchWx = centerWx - P * 24;
    const leftBenchSx = sx - P * 24;
    const leftY = getPixelHeightAt(leftBenchWx);

    ctx.fillStyle = '#b0bec5';
    ctx.fillRect(leftBenchSx - P * 5, leftY - P * 6, 3, P * 6);
    ctx.fillRect(leftBenchSx - P * 4, leftY - P * 6, 3, P * 6);
    ctx.fillStyle = '#8c4227';
    ctx.fillRect(leftBenchSx - P * 3, leftY - P * 3, P * 2, P * 3);

    ctx.fillStyle = '#4a3525';
    ctx.fillRect(leftBenchSx, leftY - P * 2, P * 11, P);
    ctx.fillRect(leftBenchSx + P, leftY - P, P, P);
    ctx.fillRect(leftBenchSx + P * 9, leftY - P, P, P);

    ctx.fillStyle = '#3d6b8c';
    ctx.fillRect(leftBenchSx + P * 2, leftY - P * 6, P * 2, P * 4);
    ctx.fillStyle = '#5c3828';
    ctx.fillRect(leftBenchSx + P * 2, leftY - P * 8, P * 2, P * 2);
    ctx.fillStyle = '#1a1412';
    ctx.fillRect(leftBenchSx + P * 2, leftY - P * 9, P * 2, P);
    ctx.fillStyle = '#e09f3e';
    ctx.fillRect(leftBenchSx + P * 4, leftY - P * 6 - animStep * 2, P, P);

    ctx.fillStyle = '#7a4b6e';
    ctx.fillRect(leftBenchSx + P * 7, leftY - P * 5, P * 2, P * 3);
    ctx.fillStyle = '#c68642';
    ctx.fillRect(leftBenchSx + P * 8, leftY - P * 7 + animStep * 2, P * 2, P * 2);
    ctx.fillStyle = '#2b1b12';
    ctx.fillRect(leftBenchSx + P * 7, leftY - P * 7, P, P * 2);

    ctx.fillStyle = '#1f4e70';
    ctx.fillRect(sx - P * 13, y - P * 4, P * 3, P * 4);
    ctx.fillStyle = '#4da6ff';
    ctx.fillRect(sx - P * 13, y - P * 6, P * 2, P * 2);

    ctx.fillStyle = '#4a3525';
    ctx.fillRect(sx - P * 10, y - P * 18, P * 2, P * 18);
    ctx.fillRect(sx + P * 9, y - P * 18, P * 2, P * 18);

    const bx = sx - P * 12;
    const by = y - P * 22;
    const bw = P * 24;
    const bh = P * 12;

    ctx.fillStyle = '#1c1510';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#070b09';
    ctx.fillRect(bx + P * 2, by + P * 5, P * 20, P * 6);

    for (let wx = bx + P; wx < bx + bw - P * 2; wx += P * 3) {
        ctx.fillStyle = (wx % 2 === 0) ? '#e09f3e' : '#8cb369';
        ctx.fillRect(wx, by + P * 4, P * 2, P);
    }

    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - P * 8, y - P * 11, P, P * 2);
    ctx.fillRect(sx + P * 8, y - P * 11, P, P * 2);
    if (nightFactor > 0.15) {
        ctx.fillStyle = `rgba(255, 215, 110, ${0.22 * nightFactor})`;
        ctx.fillRect(sx - P * 14, y - P * 16, P * 28, P * 16);
    }

    const helperX = sx - P * 2 + animStep * 4;
    ctx.fillStyle = '#d94136';
    ctx.fillRect(helperX, y - P * 7, P * 2, P * 4);
    ctx.fillStyle = '#8d5524';
    ctx.fillRect(helperX, y - P * 9, P * 2, P * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(helperX, y - P * 10, P * 2, P);

    ctx.fillStyle = '#5c4028';
    ctx.fillRect(sx - P * 9, y - P * 3, P * 19, P * 3);

    ctx.fillStyle = '#d67438';
    ctx.fillRect(sx - P * 5, y - P * 6, P * 3, P * 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(sx - P * 4, y - P * 8 - animStep * P, P, P);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx + P * 2, y - P * 4, P * 3, P);

    const medWx = centerWx + P * 18;
    const medSx = sx + P * 18;
    const medY = getPixelHeightAt(medWx);

    ctx.fillStyle = '#cbd9de';
    ctx.fillRect(medSx - P * 5, medY - P * 12, P * 10, P * 4);
    ctx.fillStyle = '#2b343b';
    ctx.fillRect(medSx - P * 4, medY - P * 8, P * 8, P * 8);
    ctx.fillStyle = '#e65c4f';
    ctx.fillRect(medSx - P, medY - P * 11, P * 2, P * 2);

    const stretchBob = animStep * 3;
    ctx.fillStyle = '#3b7a57';
    ctx.fillRect(medSx + P * 6, medY - P * 6 + stretchBob, P * 2, P * 4);
    ctx.fillStyle = '#3b2219';
    ctx.fillRect(medSx + P * 6, medY - P * 8 + stretchBob, P * 2, P * 2);
    ctx.fillStyle = '#293830';
    ctx.fillRect(medSx + P * 6, medY - P * 2, P, P * 2);
    ctx.fillRect(medSx + P * 8, medY - P * 2, P, P * 2);

    const walkOffset1 = Math.round(Math.sin(now / 650) * P * 4);
    const w1X = sx - P * 2 + walkOffset1;
    const w1Leg = Math.round(Math.sin(now / 140) * 4);
    ctx.fillStyle = '#1e2923';
    ctx.fillRect(w1X - w1Leg, y - P * 2, 5, P * 2);
    ctx.fillRect(w1X + w1Leg, y - P * 2, 5, P * 2);
    ctx.fillStyle = '#c85a32';
    ctx.fillRect(w1X - 4, y - P * 6, P * 2, P * 4);
    ctx.fillStyle = '#f2ccb0';
    ctx.fillRect(w1X - 4, y - P * 8, P * 2, P * 2);

    const walkOffset2 = Math.round(Math.cos(now / 520) * P * 3);
    const w2X = sx + P * 10 + walkOffset2;
    const w2Y = getPixelHeightAt(centerWx + P * 10 + walkOffset2);
    ctx.fillStyle = '#b8862d';
    ctx.fillRect(w2X, w2Y - P * 6, P * 2, P * 4);
    ctx.fillStyle = '#5c3828';
    ctx.fillRect(w2X, w2Y - P * 8, P * 2, P * 2);
    ctx.fillStyle = '#7a4b6e';
    ctx.fillRect(w2X - 3, w2Y - P * 9, P * 2 + 4, P);
    ctx.fillStyle = '#1e2923';
    ctx.fillRect(w2X, w2Y - P * 2, P * 2, P * 2);

    const vpChatter = [
        tr('🍲 HEISSE BRÜHE!', '🍲 HOT BROTH!'),
        tr('🩹 FÜSSE TAPEN!', '🩹 TAPE FEET!'),
        tr('💧 FLASCHEN FÜLLEN!', '💧 FILL BOTTLES!'),
        tr('🔥 STARKE STIMMUNG!', '🔥 GREAT VIBES!')
    ];
    const chatIdx = Math.floor(now / 2400) % vpChatter.length;
    floatingTexts.push({
        x: sx,
        y: y - P * 13,
        text: vpChatter[chatIdx],
        color: '#a3d977'
    });

    // Friendly hut dog wagging tail beside the bench
    const tailWag = animStep === 0 ? -P : 0;
    const dogX = leftBenchSx + P * 12;
    const dogY = leftY;
    ctx.fillStyle = '#a86b38';
    ctx.fillRect(dogX, dogY - P * 2, P * 3, P);
    ctx.fillRect(dogX, dogY - P, P, P);
    ctx.fillRect(dogX + P * 2, dogY - P, P, P);
    ctx.fillStyle = '#d49a5a';
    ctx.fillRect(dogX + P * 2, dogY - P * 3, P * 2, P * 2);
    ctx.fillStyle = '#5c3824';
    ctx.fillRect(dogX - P, dogY - P * 2 + tailWag, P, P);
    ctx.fillRect(dogX + P * 2, dogY - P * 3, P, P);

    const label = tr(`VP ${vpNum} (${km} KM)`, `AID ${vpNum} (${km} KM)`);
    const labelW = Math.max(P * 20, Math.ceil(PixelFont.measureText(label, { pixelSize: 2, bold: true }).width) + 32);
    const labelX = sx - Math.floor(labelW / 2);
    ctx.fillStyle = '#090d0b';
    ctx.fillRect(labelX, by - P * 5, labelW, P * 5);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(labelX, by - P * 5, labelW, 4);

    PixelFont.drawText(ctx, label, sx, by - P * 5 + Math.floor((P * 5 - 20) / 2) + 2, {
        pixelSize: 2,
        bold: true,
        color: '#ffd166',
        align: 'center'
    });
}

export function drawStandardKmSign(ctx: CanvasRenderingContext2D, sx: number, y: number, km: number, P: number): void {
    ctx.fillStyle = '#291d17';
    ctx.fillRect(sx - P, y - P * 10, P * 2, P * 10);

    const label = `${km} KM`;
    const bw = Math.max(P * 12, Math.ceil(PixelFont.measureText(label, { pixelSize: 2, bold: true }).width) + 28);
    const bx = sx - Math.floor(bw / 2);
    const by = y - P * 16;
    const bh = P * 6;

    ctx.fillStyle = '#090d0b';
    ctx.fillRect(bx + P, by + P, bw, bh);
    ctx.fillStyle = '#14110e';
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle = '#ffd166';
    ctx.fillRect(bx, by, bw, 3);
    ctx.fillRect(bx, by + bh - 3, bw, 3);
    ctx.fillRect(bx, by, 3, bh);
    ctx.fillRect(bx + bw - 3, by, 3, bh);

    PixelFont.drawText(ctx, label, sx, by + Math.floor((bh - 20) / 2) + 2, {
        pixelSize: 2,
        bold: true,
        color: '#ffffff',
        align: 'center'
    });
}

export function drawSpringFountain(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(sx - P * 4, y - P * 3, P * 8, P * 3);
    ctx.fillStyle = '#225d6e';
    ctx.fillRect(sx - P * 3, y - P * 3, P * 6, P);

    ctx.fillStyle = '#5c4028';
    ctx.fillRect(sx - P * 4, y - P * 9, P * 2, P * 9);
    ctx.fillStyle = '#3d271d';
    ctx.fillRect(sx - P * 6, y - P * 10, P * 7, P * 2);

    ctx.fillStyle = '#8fa6b8';
    ctx.fillRect(sx - P * 2, y - P * 6, P * 2, P);

    ctx.fillStyle = '#7cd1ff';
    ctx.fillRect(sx - P, y - P * 5, P, P * 3);

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - P * 11,
            distToPlayer: absDist,
            iconType: 'SPRING',
            borderCol: collected ? '#8cb369' : '#7cd1ff',
            line1Text: collected ? tr('✓ BERGQUELLE GENUTZT!', '✓ SPRING REFRESHED!') : tr('[LEERTASTE] BERGQUELLE', '[SPACE] MOUNTAIN SPRING'),
            line1Col: '#ffffff',
            line2Text: tr('+5% KRAFT • +1 WASSER • +10 TP', '+5% STAMINA • +1 WATER • +10 TP'),
            line2Col: collected ? '#a3d977' : '#7cd1ff'
        });
    }
}

export function drawSummitVista(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(sx - P * 9, y - P * 2, P * 4, P);
    ctx.fillRect(sx - P * 9, y - P, P, P);
    ctx.fillRect(sx - P * 6, y - P, P, P);

    ctx.fillStyle = '#34444f';
    ctx.fillRect(sx - P * 3, y - P * 3, P * 6, P * 3);
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(sx - P, y - P * 14, P * 2, P * 11);
    ctx.fillRect(sx - P * 4, y - P * 11, P * 8, P * 2);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - P, y - P * 11, P * 2, P * 2);

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - P * 15,
            distToPlayer: absDist,
            iconType: 'SUMMIT',
            borderCol: '#ffd166',
            line1Text: collected ? tr('★ GIPFEL-FLOW AKTIV!', '★ SUMMIT FLOW ACTIVE!') : tr('[LEERTASTE] GIPFELKREUZ', '[SPACE] SUMMIT CROSS'),
            line1Col: '#ffd166',
            line2Text: tr('+4% KRAFT • 600M FLOW • +10 TP', '+4% STAMINA • 600M FLOW • +10 TP'),
            line2Col: '#a3d977'
        });
    }
}

export function drawMountainLake(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    const anim = Math.floor(Date.now() / 350) % 3;
    const lakeW = P * 32;
    const startX = sx - P * 16;

    ctx.fillStyle = '#2d4f38';
    for (let rx = startX + P * 2; rx < startX + lakeW - P * 2; rx += P * 3) {
        const reedH = (3 + (rx % 3)) * P;
        ctx.fillRect(rx, y - reedH, P, reedH);
    }

    ctx.fillStyle = '#153c4d';
    ctx.fillRect(startX, y, lakeW, P * 6);
    ctx.fillStyle = '#225d6e';
    ctx.fillRect(startX + P * 2, y + P, lakeW - P * 4, P * 4);

    ctx.fillStyle = '#7cd1e6';
    for (let wx = startX + P * (3 + anim); wx < startX + lakeW - P * 4; wx += P * 6) {
        ctx.fillRect(wx, y + P * 2, P * 3, P);
    }

    ctx.fillStyle = '#4a3525';
    ctx.fillRect(startX - P * 2, y - P, lakeW + P * 4, P * 2);
    ctx.fillStyle = '#291d17';
    for (let px = startX; px <= startX + lakeW; px += P * 6) {
        ctx.fillRect(px, y - P * 4, P, P * 6);
    }

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - P * 8,
            distToPlayer: absDist,
            iconType: 'LAKE',
            borderCol: collected ? '#8cb369' : '#7cd1ff',
            line1Text: collected ? tr('★ SEE-FRISCHE AKTIV!', '★ LAKE BREEZE ACTIVE!') : tr('[LEERTASTE] BERGSEE-RAST', '[SPACE] ALPINE LAKE'),
            line1Col: '#ffffff',
            line2Text: tr('+4% KRAFT • 500M FLOW • +10 TP', '+4% STAMINA • 500M FLOW • +10 TP'),
            line2Col: collected ? '#a3d977' : '#7cd1ff'
        });
    }
}

export function drawBerryPatch(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    ctx.fillStyle = '#17331e';
    ctx.fillRect(sx - P * 3, y - P * 3, P * 7, P * 3);
    ctx.fillStyle = '#2d5938';
    ctx.fillRect(sx - P * 2, y - P * 4, P * 5, P * 3);

    if (!collected) {
        ctx.fillStyle = '#e63946';
        ctx.fillRect(sx - P * 2, y - P * 3, P, P);
        ctx.fillRect(sx, y - P * 4, P, P);
        ctx.fillRect(sx + P * 2, y - P * 2, P, P);
        ctx.fillStyle = '#ff99ac';
        ctx.fillRect(sx - P, y - P * 2, P, P);
    }

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - P * 6,
            distToPlayer: absDist,
            iconType: 'BERRY',
            borderCol: collected ? '#8cb369' : '#ff6b7a',
            line1Text: collected ? tr('✓ WALDBEEREN GENASCHT!', '✓ BERRIES PICKED!') : tr('[LEERTASTE] WALDBEEREN NASCHEN', '[SPACE] PICK WILD BERRIES'),
            line1Col: '#ffffff',
            line2Text: tr('+4% KRAFT • +5 TP ENTDECKER-BONUS', '+4% STAMINA • +5 TP DISCOVERY'),
            line2Col: collected ? '#a3d977' : '#ffd166'
        });
    }
}

export function drawTrailShrine(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    ctx.fillStyle = '#3d271d';
    ctx.fillRect(sx - Math.floor(P / 2), y - P * 6, P, P * 6);
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(sx - P * 2, y - P * 10, P * 4, P * 4);
    ctx.fillStyle = '#2b1b12';
    ctx.fillRect(sx - P * 3, y - P * 11, P * 6, P * 2);
    ctx.fillStyle = collected ? '#a3d977' : '#ffd166';
    ctx.fillRect(sx - P, y - P * 9, P * 2, P * 2);

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - P * 12,
            distToPlayer: absDist,
            iconType: 'SHRINE',
            borderCol: collected ? '#8cb369' : '#ffd166',
            line1Text: collected ? tr('✓ WANDERSTEMPEL IM PASS!', '✓ TRAIL STAMP LOGGED!') : tr('[LEERTASTE] WANDER-STEMPEL', '[SPACE] TRAIL STAMP'),
            line1Col: '#ffd166',
            line2Text: tr('+5% KRAFT • 400M FLOW • +10 TP', '+5% STAMINA • 400M FLOW • +10 TP'),
            line2Col: '#a3d977'
        });
    }
}

export function drawWideRiver(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, canvasHeight: number): void {
    const anim = Math.floor(Date.now() / 140) % 4;
    const riverW = P * 14;
    const rx = sx - P * 7;

    ctx.fillStyle = '#173752';
    ctx.fillRect(rx, y, riverW, canvasHeight - y);

    ctx.fillStyle = '#68b5e8';
    for (let wy = y + P * (1 + anim); wy < canvasHeight; wy += P * 5) {
        ctx.fillRect(sx - P * 4, wy, P * 2, P * 2);
        ctx.fillRect(sx + P * 2, wy + P * 2, P * 2, P * 2);
    }

    ctx.fillStyle = '#4a3525';
    ctx.fillRect(rx - P * 2, y - P, riverW + P * 4, P * 2);
    ctx.fillStyle = '#6b4c30';
    ctx.fillRect(rx - P, y - P * 5, riverW + P * 2, P);
    for (let px = rx; px <= rx + riverW; px += P * 4) {
        ctx.fillStyle = '#291d17';
        ctx.fillRect(px, y - P * 5, P, P * 5);
    }
}

export function drawStreamWithBridge(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, canvasHeight: number): void {
    const anim = Math.floor(Date.now() / 180) % 3;

    ctx.fillStyle = '#18242b';
    ctx.fillRect(sx - P * 5, y, P * 10, P * 5);
    ctx.fillStyle = '#1f4e70';
    ctx.fillRect(sx - P * 3, y + P, P * 6, canvasHeight - y);

    ctx.fillStyle = '#68b5e8';
    for (let wy = y + P * (1 + anim); wy < canvasHeight; wy += P * 4) {
        ctx.fillRect(sx - P * 2, wy, P * 2, P);
    }

    ctx.fillStyle = '#4a3525';
    ctx.fillRect(sx - P * 6, y - P, P * 12, P * 2);
    ctx.fillStyle = '#291d17';
    ctx.fillRect(sx - P * 5, y - P * 5, P, P * 5);
    ctx.fillRect(sx + P * 4, y - P * 5, P, P * 5);
    ctx.fillStyle = '#6b4c30';
    ctx.fillRect(sx - P * 5, y - P * 5, P * 10, P);
}

export function drawCliffWaterfall(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, canvasHeight: number): void {
    const anim = Math.floor(Date.now() / 120) % 4;

    ctx.fillStyle = '#141c24';
    ctx.fillRect(sx - P * 8, y - P * 18, P * 16, P * 18);
    ctx.fillStyle = '#1f2b36';
    ctx.fillRect(sx - P * 6, y - P * 22, P * 12, P * 22);

    ctx.fillStyle = '#1c4966';
    ctx.fillRect(sx - P * 2, y - P * 21, P * 5, canvasHeight - (y - P * 21));

    ctx.fillStyle = '#7cd1ff';
    for (let wy = y - P * 20 + (anim * P); wy < canvasHeight; wy += P * 4) {
        ctx.fillRect(sx - P, wy, P * 2, P * 2);
    }

    ctx.fillStyle = '#dcf2ff';
    ctx.fillRect(sx - P * 3, y - P * 2, P * 7, P * 2);
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(sx - P * 6, y - P, P * 13, P * 2);
}
