import { tr } from '../../i18n/i18n';
import type { LightingPostFx } from '../../rendering/LightingPostFx';
import type { ParticleSystem } from '../../rendering/ParticleSystem';
import type { SpriteAtlasCache } from '../../rendering/SpriteAtlasCache';
import { PixelFont } from '../../rendering/font/PixelFont';
import {
    drawGabledPixelRoof,
    drawPixelEllipse,
    drawShadedFoliagePuff,
    fillOutlinedPixelRect
} from '../../rendering/PixelArtPrimitives';
import type { FloatingTextItem, ForegroundCardData } from '../types';

export type GroundHeightLookup = (worldX: number) => number;

const U = 3; // Unified crisp 16-bit pixel-art unit across all landmarks & characters

function drawSparkleGlint(ctx: CanvasRenderingContext2D, cx: number, cy: number, color = '#fff2a6'): void {
    const phase = Math.floor(Date.now() / 190) % 4;
    if (phase === 3) return;
    const arm = phase === 1 ? U * 2 : U;
    ctx.fillStyle = color;
    ctx.fillRect(cx - arm, cy, arm * 2 + U, U);
    ctx.fillRect(cx, cy - arm, U, arm * 2 + U);
}

function drawMiniPerson(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    shirtCol: string,
    skinCol: string,
    hairCol: string,
    armRaise = 0,
    jumpPx = 0
): void {
    const by = y - jumpPx;
    // Shadow
    ctx.fillStyle = 'rgba(7,12,9,0.36)';
    ctx.fillRect(sx - 3 * U, y - U, 8 * U, 2 * U);
    // Legs
    ctx.fillStyle = '#1b2420';
    ctx.fillRect(sx - U, by - 6 * U, 2 * U, 6 * U);
    ctx.fillRect(sx + 2 * U, by - 6 * U, 2 * U, 6 * U);
    // Outlined torso
    fillOutlinedPixelRect(ctx, sx - U, by - 13 * U, 5 * U, 7 * U, shirtCol, '#111714', U);
    // Outlined head
    fillOutlinedPixelRect(ctx, sx, by - 18 * U, 4 * U, 4 * U, skinCol, '#111714', U);
    ctx.fillStyle = hairCol;
    ctx.fillRect(sx - U, by - 19 * U, 6 * U, 2 * U);
    // Eyes
    ctx.fillStyle = '#111714';
    ctx.fillRect(sx + 2 * U, by - 16 * U, U, U);
    // Raised / waving arms
    ctx.fillStyle = shirtCol;
    ctx.fillRect(sx - 3 * U, by - (12 + armRaise) * U, 2 * U, 4 * U);
    ctx.fillRect(sx + 4 * U, by - (12 + armRaise) * U, 2 * U, 4 * U);
}

export function drawPixelStartArch(
    ctx: CanvasRenderingContext2D,
    centerWx: number,
    sx: number,
    y: number,
    _P: number,
    getPixelHeightAt: GroundHeightLookup
): void {
    const wave = Math.floor(Date.now() / 240) % 2;

    // Red & Gold Start Timing Mat
    ctx.fillStyle = '#a8342a';
    ctx.fillRect(sx - 22 * U, y - U, 44 * U, 2 * U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - 18 * U, y - U, 36 * U, U);

    // Shaded Alpine Timber Gate Pillars (~168px tall)
    const pillarH = 54 * U;
    fillOutlinedPixelRect(ctx, sx - 28 * U, y - pillarH, 5 * U, pillarH, '#5c3d28', '#1c120c', U);
    fillOutlinedPixelRect(ctx, sx + 23 * U, y - pillarH, 5 * U, pillarH, '#5c3d28', '#1c120c', U);
    ctx.fillStyle = '#7a5236';
    ctx.fillRect(sx - 27 * U, y - pillarH, 2 * U, pillarH);
    ctx.fillRect(sx + 24 * U, y - pillarH, 2 * U, pillarH);

    // Diagonal timber corner braces
    ctx.fillStyle = '#472f1e';
    for (let b = 0; b < 5; b++) {
        ctx.fillRect(sx - (23 - b * 2) * U, y - (42 + b * 2) * U, 3 * U, 2 * U);
        ctx.fillRect(sx + (20 - b * 2) * U, y - (42 + b * 2) * U, 3 * U, 2 * U);
    }

    // Banner Frame
    const startLabel = tr('★ START • VIEL ERFOLG! ★', '★ START • GOOD LUCK! ★');
    const startTextW = PixelFont.measureText(startLabel, { pixelSize: 2, bold: true }).width;
    const bw = Math.max(66 * U, Math.ceil(startTextW) + 42);
    const bx = sx - Math.floor(bw / 2);
    const by = y - 62 * U;
    const bh = 16 * U;

    // Fluttering pennants atop banner
    ctx.fillStyle = '#8cb369';
    ctx.fillRect(bx + 3 * U, by - 7 * U, (8 + wave * 2) * U, 4 * U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(bx + bw - 12 * U, by - 7 * U, (8 + wave * 2) * U, 4 * U);
    ctx.fillStyle = '#c8d4db';
    ctx.fillRect(bx + 2 * U, by - 8 * U, U, 8 * U);
    ctx.fillRect(bx + bw - 3 * U, by - 8 * U, U, 8 * U);

    // Dark slate wooden plaque with bevel border
    ctx.fillStyle = '#0a0f0d';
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

    // Waving Race Marshal
    const leftY = getPixelHeightAt(centerWx - 36 * U);
    drawMiniPerson(ctx, sx - 36 * U, leftY, '#d95d39', '#8d5524', '#1c1512', 2 + wave * 2, 0);
}

export function drawPixelFinishArena(
    ctx: CanvasRenderingContext2D,
    centerWx: number,
    sx: number,
    y: number,
    _P: number,
    nightFactor: number,
    getPixelHeightAt: GroundHeightLookup,
    floatingTexts: FloatingTextItem[],
    lighting?: LightingPostFx,
    particles?: ParticleSystem
): void {
    const now = Date.now();
    const cheerStep = Math.floor(now / 200) % 2;

    if (particles && sx > -120 && sx < 2000) {
        particles.spawnFinishConfetti(centerWx, y);
    }

    // Checkered Finisher Carpet
    ctx.fillStyle = '#9e2a2b';
    ctx.fillRect(sx - 48 * U, y - U, 96 * U, 2 * U);
    for (let cx = -6; cx < 6; cx++) {
        ctx.fillStyle = cx % 2 === 0 ? '#ffffff' : '#181c1a';
        ctx.fillRect(sx + cx * 2 * U, y - U, 2 * U, 2 * U);
    }

    // Cheering Spectators (high-detail P=3)
    const spectators = [
        { dx: -44, skin: '#3b2219', shirt: '#e09f3e', hair: '#181412' },
        { dx: -35, skin: '#f2ccb0', shirt: '#3d6b8c', hair: '#d9a441' },
        { dx: 33, skin: '#8d5524', shirt: '#8cb369', hair: '#3b2314' },
        { dx: 42, skin: '#c68642', shirt: '#8c4b78', hair: '#181412' }
    ];
    spectators.forEach((sp, idx) => {
        const spWx = centerWx + sp.dx * U;
        const spSx = sx + sp.dx * U;
        const spY = getPixelHeightAt(spWx);
        const phase = (idx + cheerStep) % 2;
        drawMiniPerson(ctx, spSx, spY, sp.shirt, sp.skin, sp.hair, 3 + phase * 2, phase * 5);
    });

    // Grand Finisher Timber Gantry (~192px tall)
    const gantryH = 62 * U;
    fillOutlinedPixelRect(ctx, sx - 28 * U, y - gantryH, 6 * U, gantryH, '#5c3d28', '#17100c', U);
    fillOutlinedPixelRect(ctx, sx + 22 * U, y - gantryH, 6 * U, gantryH, '#5c3d28', '#17100c', U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - 28 * U, y - 36 * U, 6 * U, 4 * U);
    ctx.fillRect(sx + 22 * U, y - 36 * U, 6 * U, 4 * U);

    // Finisher spotlights queued into LightingPostFx!
    if (lighting && nightFactor > 0.08) {
        lighting.queueLight(sx - 24 * U, y - 54 * U, 120, '255, 214, 110', nightFactor * 0.65);
        lighting.queueLight(sx + 24 * U, y - 54 * U, 120, '255, 214, 110', nightFactor * 0.65);
    }

    const finishLabel = tr('★ ZIEL • FINISHER ★', '★ FINISH • FINISHER! ★');
    const finishTextW = PixelFont.measureText(finishLabel, { pixelSize: 3, bold: true }).width;
    const bw = Math.max(76 * U, Math.ceil(finishTextW) + 52);
    const bx = sx - Math.floor(bw / 2);
    const by = y - 76 * U;
    const bh = 22 * U;

    // Fluttering red celebration flags
    ctx.fillStyle = '#e63946';
    ctx.fillRect(bx + 3 * U, by - 10 * U, (10 + cheerStep * 3) * U, 6 * U);
    ctx.fillRect(bx + bw - 14 * U, by - 10 * U, (10 + cheerStep * 3) * U, 6 * U);
    ctx.fillStyle = '#d4dee3';
    ctx.fillRect(bx + 2 * U, by - 11 * U, U, 11 * U);
    ctx.fillRect(bx + bw - 3 * U, by - 11 * U, U, 11 * U);

    ctx.fillStyle = '#090e0c';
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
        y: y - 34 * U,
        text: tr('🎉 ZIELGERADE! ZIEH DURCH!', '🎉 FINISH STRAIGHT!'),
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
    _P: number,
    nightFactor: number,
    getPixelHeightAt: GroundHeightLookup,
    floatingTexts: FloatingTextItem[],
    lighting?: LightingPostFx
): void {
    const now = Date.now();
    const animStep = Math.floor(now / 260) % 2;

    // Left Rest Bench + Hiking Poles + Resting Hikers + Hut Dog!
    const leftBenchWx = centerWx - 66 * U;
    const leftBenchSx = sx - 66 * U;
    const leftY = getPixelHeightAt(leftBenchWx);

    // Resting trekking poles leaning beside pack
    ctx.fillStyle = '#b4c4cc';
    ctx.fillRect(leftBenchSx - 12 * U, leftY - 16 * U, U, 16 * U);
    ctx.fillRect(leftBenchSx - 9 * U, leftY - 16 * U, U, 16 * U);
    fillOutlinedPixelRect(ctx, leftBenchSx - 8 * U, leftY - 9 * U, 5 * U, 8 * U, '#9e472c', '#1c1410', U);

    // Timber rest bench
    fillOutlinedPixelRect(ctx, leftBenchSx, leftY - 6 * U, 30 * U, 2 * U, '#6e4a30', '#1f140d', U);
    ctx.fillStyle = '#472e1d';
    ctx.fillRect(leftBenchSx + 3 * U, leftY - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(leftBenchSx + 25 * U, leftY - 4 * U, 2 * U, 4 * U);

    drawMiniPerson(ctx, leftBenchSx + 6 * U, leftY - 3 * U, '#3d6b8c', '#5c3828', '#1a1412', animStep, 0);
    drawMiniPerson(ctx, leftBenchSx + 19 * U, leftY - 3 * U, '#7a4b6e', '#c68642', '#2b1b12', 1 - animStep, 0);

    // Adorable P=3 Alpine Hut Dog wagging tail + red bandana!
    const dogX = leftBenchSx + 34 * U;
    const dogY = leftY;
    const tailUp = animStep === 0 ? -U : 0;
    ctx.fillStyle = 'rgba(7,12,9,0.34)';
    ctx.fillRect(dogX - U, dogY - U, 11 * U, 2 * U);
    // Legs
    ctx.fillStyle = '#6e4220';
    ctx.fillRect(dogX, dogY - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(dogX + 6 * U, dogY - 4 * U, 2 * U, 4 * U);
    // Body
    fillOutlinedPixelRect(ctx, dogX, dogY - 8 * U, 8 * U, 4 * U, '#b5723c', '#1f130a', U);
    // Red hiking bandana
    ctx.fillStyle = '#d93829';
    ctx.fillRect(dogX + 6 * U, dogY - 8 * U, 2 * U, 3 * U);
    // Head + floppy ear + snout
    fillOutlinedPixelRect(ctx, dogX + 7 * U, dogY - 12 * U, 4 * U, 4 * U, '#d99e5b', '#1f130a', U);
    ctx.fillStyle = '#4f2f17';
    ctx.fillRect(dogX + 6 * U, dogY - 11 * U, 2 * U, 3 * U);
    ctx.fillStyle = '#181412';
    ctx.fillRect(dogX + 10 * U, dogY - 10 * U, U, U);
    // Wagging tail
    ctx.fillStyle = '#6e4220';
    ctx.fillRect(dogX - 3 * U, dogY - 9 * U + tailUp, 3 * U, 2 * U);

    // Blue Water Dispenser Jugs beside Pavilion
    fillOutlinedPixelRect(ctx, sx - 36 * U, y - 12 * U, 8 * U, 11 * U, '#2a6f9c', '#102433', U);
    ctx.fillStyle = '#7cd1ff';
    ctx.fillRect(sx - 35 * U, y - 10 * U, 3 * U, 7 * U);

    // Main Aid Station Timber Pavilion (~150px tall)
    const pavW = 66 * U;
    const pavH = 44 * U;
    const px0 = sx - Math.floor(pavW / 2);
    const pyTop = y - pavH;

    // Shaded dark interior backcloth
    ctx.fillStyle = '#141a17';
    ctx.fillRect(px0 + 4 * U, pyTop + 4 * U, pavW - 8 * U, pavH - 4 * U);

    // Timber posts
    fillOutlinedPixelRect(ctx, px0 + 2 * U, pyTop, 4 * U, pavH, '#5c3e28', '#1a110b', U);
    fillOutlinedPixelRect(ctx, px0 + pavW - 6 * U, pyTop, 4 * U, pavH, '#5c3e28', '#1a110b', U);

    // Pitched Shingle Canopy Roof
    drawGabledPixelRoof(ctx, px0 - 4 * U, pyTop + 2 * U, 74, 15, U, '#7a3326', '#9e4736', '#542017');

    // Festive checkered bunting under eaves
    for (let bx = px0 + 4 * U; bx < px0 + pavW - 6 * U; bx += 6 * U) {
        ctx.fillStyle = ((bx / U) % 12 === 0) ? '#ffd166' : '#8cb369';
        ctx.fillRect(bx, pyTop + 2 * U, 4 * U, 3 * U);
    }

    // Hanging Warm Lanterns + LightingPostFx Glow!
    const l1x = sx - 20 * U;
    const l2x = sx + 20 * U;
    const ly = pyTop + 9 * U;
    for (const lx of [l1x, l2x]) {
        ctx.fillStyle = '#1c1814';
        ctx.fillRect(lx, pyTop + 2 * U, U, 6 * U);
        ctx.fillStyle = '#ffdf78';
        ctx.fillRect(lx - U, ly, 3 * U, 4 * U);
        if (lighting) {
            lighting.queueLight(lx, ly + 4, 86, '255, 210, 112', 0.25 + nightFactor * 0.55);
        }
    }

    // Friendly Volunteer behind Table
    const helperX = sx - 4 * U + animStep * 4;
    drawMiniPerson(ctx, helperX, y - 4 * U, '#d94136', '#8d5524', '#ffffff', animStep, 0);

    // Stocked Aid Station Wooden Table + Steaming Broth Cauldron + Banana/Fruit Bowl
    fillOutlinedPixelRect(ctx, sx - 25 * U, y - 10 * U, 50 * U, 9 * U, '#6e4a2e', '#1c120b', U);
    ctx.fillStyle = '#f2e8cf';
    ctx.fillRect(sx - 25 * U, y - 10 * U, 50 * U, 2 * U);
    // Broth pot + animated steam puffs
    fillOutlinedPixelRect(ctx, sx - 16 * U, y - 17 * U, 8 * U, 7 * U, '#d67438', '#1c120b', U);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(sx - 13 * U, y - 21 * U - animStep * 4, 2 * U, 2 * U);
    ctx.fillRect(sx - 10 * U, y - 24 * U + animStep * 3, 2 * U, 2 * U);
    // Paper water cups & bananas
    ctx.fillStyle = '#7cd1ff';
    ctx.fillRect(sx + 4 * U, y - 14 * U, 3 * U, 4 * U);
    ctx.fillRect(sx + 9 * U, y - 14 * U, 3 * U, 4 * U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx + 15 * U, y - 13 * U, 6 * U, 3 * U);

    // First-Aid Medical Tent right of Pavilion
    const medWx = centerWx + 52 * U;
    const medSx = sx + 52 * U;
    const medY = getPixelHeightAt(medWx);
    fillOutlinedPixelRect(ctx, medSx - 12 * U, medY - 22 * U, 24 * U, 22 * U, '#2d3740', '#12161a', U);
    drawGabledPixelRoof(ctx, medSx - 15 * U, medY - 21 * U, 30, 10, U, '#d6e2e8', '#f0f6f8', '#9eb0ba');
    ctx.fillStyle = '#e64545';
    ctx.fillRect(medSx - 2 * U, medY - 28 * U, 4 * U, 6 * U);
    ctx.fillRect(medSx - 4 * U, medY - 26 * U, 8 * U, 2 * U);

    // Stretching runner outside medic tent
    drawMiniPerson(ctx, medSx + 18 * U, medY, '#3b7a57', '#3b2219', '#181412', animStep * 2, 0);

    // VP Sign Plaque atop Roof
    const label = tr(`VP ${vpNum} (${km} KM)`, `AID ${vpNum} (${km} KM)`);
    const labelW = Math.max(52 * U, Math.ceil(PixelFont.measureText(label, { pixelSize: 2, bold: true }).width) + 32);
    const labelX = sx - Math.floor(labelW / 2);
    const signY = pyTop - 27 * U;
    ctx.fillStyle = '#090e0c';
    ctx.fillRect(labelX, signY, labelW, 13 * U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(labelX, signY, labelW, 4);
    ctx.fillRect(labelX, signY + 13 * U - 3, labelW, 3);

    PixelFont.drawText(ctx, label, sx, signY + Math.floor((13 * U - 20) / 2) + 1, {
        pixelSize: 2,
        bold: true,
        color: '#ffd166',
        align: 'center'
    });

    const vpChatter = [
        tr('🍲 HEISSE BRÜHE!', '🍲 HOT BROTH!'),
        tr('🩹 FÜSSE TAPEN!', '🩹 TAPE FEET!'),
        tr('💧 FLASCHEN VOLL!', '💧 REFILL HERE!'),
        tr('🔥 WEITER SO!', '🔥 KEEP GOING!')
    ];
    const chatIdx = Math.floor(now / 2600) % vpChatter.length;
    floatingTexts.push({
        x: sx,
        y: pyTop - 4 * U,
        text: vpChatter[chatIdx],
        color: '#a3d977'
    });
}

/**
 * Iconic German/Alpine yellow wooden Wanderweg fingerpost sign every 5 km!
 */
export function drawStandardKmSign(ctx: CanvasRenderingContext2D, sx: number, y: number, km: number, _P: number): void {
    // Timber post
    fillOutlinedPixelRect(ctx, sx - 2 * U, y - 34 * U, 4 * U, 34 * U, '#5c3f2b', '#1a110b', U);
    ctx.fillStyle = '#7d593e';
    ctx.fillRect(sx - U, y - 33 * U, U, 32 * U);
    // Red-white-red hiking blaze band on post
    ctx.fillStyle = '#d93829';
    ctx.fillRect(sx - 2 * U, y - 16 * U, 4 * U, U);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx - 2 * U, y - 15 * U, 4 * U, U);
    ctx.fillStyle = '#d93829';
    ctx.fillRect(sx - 2 * U, y - 14 * U, 4 * U, U);

    // Classic yellow arrow fingerpost board pointing right
    const label = `${km} KM`;
    const bw = Math.max(32 * U, Math.ceil(PixelFont.measureText(label, { pixelSize: 2, bold: true }).width) + 34);
    const bx = sx - Math.floor(bw * 0.42);
    const by = y - 34 * U;
    const bh = 12 * U;

    // Dark outline + yellow sign + pointed tip
    ctx.fillStyle = '#14120e';
    ctx.fillRect(bx - U, by - U, bw + 2 * U, bh + 2 * U);
    ctx.fillRect(bx + bw + U, by + U, 2 * U, bh - 2 * U);
    ctx.fillRect(bx + bw + 3 * U, by + 3 * U, 2 * U, bh - 6 * U);

    ctx.fillStyle = '#ebc246';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillRect(bx + bw, by + 2 * U, 2 * U, bh - 4 * U);
    ctx.fillRect(bx + bw + 2 * U, by + 4 * U, U, bh - 8 * U);
    // Top highlight rim
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(bx, by, bw, U);

    PixelFont.drawText(ctx, label, bx + Math.floor(bw / 2), by + Math.floor((bh - 20) / 2) + 1, {
        pixelSize: 2,
        bold: true,
        color: '#171410',
        shadowColor: null,
        align: 'center'
    });
}

export function drawSpringFountain(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    const anim = Math.floor(Date.now() / 160) % 2;

    // Mossy stone base
    fillOutlinedPixelRect(ctx, sx - 13 * U, y - 3 * U, 26 * U, 3 * U, '#54636e', '#1a2026', U);

    // Carved wooden Brunnen trough filled with clear alpine water
    fillOutlinedPixelRect(ctx, sx - 11 * U, y - 10 * U, 22 * U, 7 * U, '#63432c', '#1c120b', U);
    ctx.fillStyle = '#25708a';
    ctx.fillRect(sx - 9 * U, y - 9 * U, 18 * U, 2 * U);
    ctx.fillStyle = '#8ee0ff';
    ctx.fillRect(sx - (7 - anim * 2) * U, y - 9 * U, 6 * U, U);

    // Roofed wooden post + iron spout
    fillOutlinedPixelRect(ctx, sx - 12 * U, y - 26 * U, 5 * U, 24 * U, '#5c3c26', '#1c120b', U);
    drawGabledPixelRoof(ctx, sx - 16 * U, y - 25 * U, 16, 6, U, '#473020', '#63432d', '#2e1e14');

    ctx.fillStyle = '#7e919e';
    ctx.fillRect(sx - 7 * U, y - 18 * U, 6 * U, 2 * U);

    // Flowing sparkling water stream + foam splash
    ctx.fillStyle = '#68c8f5';
    ctx.fillRect(sx - 2 * U, y - 16 * U, 2 * U, 8 * U);
    ctx.fillStyle = '#e0f8ff';
    ctx.fillRect(sx - 2 * U, y - 15 * U + anim * 2 * U, U, 3 * U);
    ctx.fillRect(sx - 3 * U, y - 10 * U, 4 * U, U);

    if (!collected) {
        drawSparkleGlint(ctx, sx + 4 * U, y - 14 * U, '#a6ecff');
    }

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 33 * U,
            distToPlayer: absDist,
            iconType: 'SPRING',
            borderCol: collected ? '#8cb369' : '#7cd1ff',
            line1Text: collected ? tr('✓ BERGQUELLE GENUTZT', '✓ SPRING REFRESHED') : tr('[SPACE] BERGQUELLE', '[SPACE] MOUNTAIN SPRING'),
            line1Col: '#ffffff',
            line2Text: tr('+1 💧 WASSER AUFFÜLLEN · +8 TP', 'REFILL +1 💧 WATER · +8 TP'),
            line2Col: collected ? '#a3d977' : '#7cd1ff',
            actionable: !collected
        });
    }
}

export function drawSummitVista(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    // Cozy wooden panorama bench to the left
    fillOutlinedPixelRect(ctx, sx - 25 * U, y - 6 * U, 12 * U, 2 * U, '#734d32', '#1c120b', U);
    ctx.fillStyle = '#472e1d';
    ctx.fillRect(sx - 24 * U, y - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(sx - 16 * U, y - 4 * U, 2 * U, 4 * U);

    // Stacked Alpine Stone Plinth
    drawPixelEllipse(ctx, sx, y - 4 * U, 9, 4, U, '#202a33');
    drawPixelEllipse(ctx, sx, y - 4 * U, 8, 3, U, '#546673');
    ctx.fillStyle = '#7e93a3';
    ctx.fillRect(sx - 5 * U, y - 6 * U, 7 * U, 2 * U);

    // Towering Wooden Gipfelkreuz (~114px tall)
    fillOutlinedPixelRect(ctx, sx - 2 * U, y - 38 * U, 4 * U, 32 * U, '#69462c', '#1a110b', U);
    fillOutlinedPixelRect(ctx, sx - 11 * U, y - 31 * U, 22 * U, 4 * U, '#69462c', '#1a110b', U);
    // Sunlit timber highlight
    ctx.fillStyle = '#8c603e';
    ctx.fillRect(sx - U, y - 37 * U, U, 30 * U);
    ctx.fillRect(sx - 10 * U, y - 31 * U, 20 * U, U);
    // Golden sunburst hub & summit book box
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - 3 * U, y - 32 * U, 6 * U, 6 * U);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(sx - U, y - 30 * U, 2 * U, 2 * U);
    fillOutlinedPixelRect(ctx, sx + 2 * U, y - 16 * U, 4 * U, 5 * U, '#8fa2b0', '#1c242b', U);

    if (!collected) {
        drawSparkleGlint(ctx, sx, y - 41 * U, '#ffe580');
    }

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 43 * U,
            distToPlayer: absDist,
            iconType: 'SUMMIT',
            borderCol: '#ffd166',
            line1Text: collected ? tr('★ GIPFEL-FLOW AKTIV', '★ SUMMIT FLOW ACTIVE') : tr('[SPACE] GIPFELKREUZ', '[SPACE] SUMMIT CROSS'),
            line1Col: '#ffd166',
            line2Text: tr('350M FLOW · KOPF FREI · +10 TP', '350M FLOW · CLEAR MIND · +10 TP'),
            line2Col: '#a3d977',
            actionable: !collected
        });
    }
}

export function drawMountainLake(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    const anim = Math.floor(Date.now() / 320) % 4;
    const lakeW = 92 * U;
    const startX = sx - Math.floor(lakeW / 2);

    // Swaying shoreline reeds & cattails behind the lake
    for (let rx = startX + 4 * U; rx < startX + lakeW - 4 * U; rx += 7 * U) {
        const reedH = (8 + (Math.abs(rx) % 5)) * U;
        ctx.fillStyle = '#295236';
        ctx.fillRect(rx, y - reedH, U, reedH);
        ctx.fillStyle = '#3f7349';
        ctx.fillRect(rx + U, y - reedH + 2 * U, U, reedH - 2 * U);
        if (Math.abs(rx) % 3 === 0) {
            ctx.fillStyle = '#5c3621';
            ctx.fillRect(rx, y - reedH - U, 2 * U, 3 * U);
        }
    }

    // Deep Alpine Lake Basin + Shimmering Sky/Pine Water Reflections!
    ctx.fillStyle = '#12384a';
    ctx.fillRect(startX, y, lakeW, 18 * U);
    ctx.fillStyle = '#1d5b73';
    ctx.fillRect(startX + 4 * U, y + 2 * U, lakeW - 8 * U, 13 * U);
    // Reflected pine silhouettes & soft sky bands shimmering across the surface
    ctx.fillStyle = '#15434f';
    ctx.fillRect(startX + 10 * U, y + 4 * U, 18 * U, 6 * U);
    ctx.fillRect(startX + lakeW - 32 * U, y + 4 * U, 20 * U, 6 * U);
    ctx.fillStyle = '#5fb8d9';
    for (let wx = startX + (6 + anim * 3) * U; wx < startX + lakeW - 10 * U; wx += 14 * U) {
        ctx.fillRect(wx, y + 4 * U, 8 * U, U);
        ctx.fillRect(wx + 4 * U, y + 9 * U, 6 * U, U);
    }
    ctx.fillStyle = '#ccf2ff';
    for (let wx = startX + (10 + anim * 2) * U; wx < startX + lakeW - 14 * U; wx += 22 * U) {
        ctx.fillRect(wx, y + 6 * U, 4 * U, U);
    }

    // Weathered Wooden Boardwalk Pier over the water
    fillOutlinedPixelRect(ctx, startX - 4 * U, y - 2 * U, lakeW + 8 * U, 4 * U, '#6e4c32', '#1c120b', U);
    ctx.fillStyle = '#8c6343';
    for (let px = startX; px < startX + lakeW; px += 6 * U) {
        ctx.fillRect(px, y - 2 * U, 4 * U, U);
    }
    for (let px = startX; px <= startX + lakeW; px += 16 * U) {
        fillOutlinedPixelRect(ctx, px, y - 11 * U, 2 * U, 15 * U, '#4f3522', '#170f09', U);
    }
    // Rope handrail connecting posts
    ctx.fillStyle = '#bda073';
    ctx.fillRect(startX, y - 9 * U, lakeW + 2 * U, U);

    if (!collected) {
        drawSparkleGlint(ctx, sx, y - 14 * U, '#9ce8ff');
    }

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 20 * U,
            distToPlayer: absDist,
            iconType: 'LAKE',
            borderCol: collected ? '#8cb369' : '#7cd1ff',
            line1Text: collected ? tr('★ SEE-FRISCHE AKTIV', '★ LAKE BREEZE ACTIVE') : tr('[SPACE] BERGSEE-RAST', '[SPACE] ALPINE LAKE'),
            line1Col: '#ffffff',
            line2Text: tr('KÜHLT AB · 300M FLOW · +10 TP', 'COOLS DOWN · 300M FLOW · +10 TP'),
            line2Col: collected ? '#a3d977' : '#7cd1ff',
            actionable: !collected
        });
    }
}

export function drawBerryPatch(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    // Lush 3-tone shaded forest bramble bush
    drawShadedFoliagePuff(ctx, sx - 5 * U, y - 5 * U, 6, 4, U, '#16331e', '#265432', '#3f7d47', '#0c1c11');
    drawShadedFoliagePuff(ctx, sx + 5 * U, y - 4 * U, 6, 4, U, '#16331e', '#265432', '#3f7d47', '#0c1c11');
    drawShadedFoliagePuff(ctx, sx, y - 8 * U, 7, 5, U, '#16331e', '#2c6139', '#4a8f4f', '#0c1c11');

    if (!collected) {
        const berries = [
            { dx: -6, dy: -6, col: '#e63946' },
            { dx: -2, dy: -10, col: '#e63946' },
            { dx: 3, dy: -8, col: '#5c4d9e' },
            { dx: 6, dy: -5, col: '#e63946' },
            { dx: -1, dy: -5, col: '#5c4d9e' }
        ];
        for (const b of berries) {
            ctx.fillStyle = b.col;
            ctx.fillRect(sx + b.dx * U, y + b.dy * U, 2 * U, 2 * U);
            ctx.fillStyle = '#ffccd5';
            ctx.fillRect(sx + b.dx * U, y + b.dy * U, U, U);
        }
        drawSparkleGlint(ctx, sx + 2 * U, y - 14 * U, '#ff9eb5');
    }

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 18 * U,
            distToPlayer: absDist,
            iconType: 'BERRY',
            borderCol: collected ? '#8cb369' : '#ff6b7a',
            line1Text: collected ? tr('✓ BEEREN GENASCHT', '✓ BERRIES PICKED') : tr('[SPACE] WALDBEEREN', '[SPACE] WILD BERRIES'),
            line1Col: '#ffffff',
            line2Text: tr('+2% KRAFT · +5 TP', '+2% STAMINA · +5 TP'),
            line2Col: collected ? '#a3d977' : '#ffd166',
            actionable: !collected
        });
    }
}

export function drawTrailShrine(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _P: number,
    absDist: number,
    collected: boolean,
    pendingCards: ForegroundCardData[]
): void {
    // Timber post with red-white-red blaze
    fillOutlinedPixelRect(ctx, sx - 2 * U, y - 18 * U, 4 * U, 18 * U, '#593b26', '#1a110b', U);
    ctx.fillStyle = '#d93829';
    ctx.fillRect(sx - 2 * U, y - 10 * U, 4 * U, U);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx - 2 * U, y - 9 * U, 4 * U, U);
    ctx.fillStyle = '#d93829';
    ctx.fillRect(sx - 2 * U, y - 8 * U, 4 * U, U);

    // Carved Wooden Stempelstelle Box + Pitched Roof
    fillOutlinedPixelRect(ctx, sx - 6 * U, y - 28 * U, 12 * U, 11 * U, '#734d30', '#1a110b', U);
    drawGabledPixelRoof(ctx, sx - 9 * U, y - 28 * U, 18, 6, U, '#472e1d', '#63412a', '#2e1d12');

    // Stamp emblem inside shrine niche
    ctx.fillStyle = '#1b1410';
    ctx.fillRect(sx - 4 * U, y - 26 * U, 8 * U, 7 * U);
    ctx.fillStyle = collected ? '#a3d977' : '#ffd166';
    ctx.fillRect(sx - 2 * U, y - 25 * U, 4 * U, 5 * U);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(sx - U, y - 23 * U, 2 * U, 2 * U);

    if (!collected) {
        drawSparkleGlint(ctx, sx, y - 36 * U, '#ffe580');
    }

    if (absDist < 190) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 36 * U,
            distToPlayer: absDist,
            iconType: 'SHRINE',
            borderCol: collected ? '#8cb369' : '#ffd166',
            line1Text: collected ? tr('✓ STEMPEL IM PASS', '✓ STAMP LOGGED') : tr('[SPACE] WANDER-STEMPEL', '[SPACE] TRAIL STAMP'),
            line1Col: '#ffd166',
            line2Text: tr('250M FLOW · +10 TP', '250M FLOW · +10 TP'),
            line2Col: '#a3d977',
            actionable: !collected
        });
    }
}

export function drawWideRiver(ctx: CanvasRenderingContext2D, sx: number, y: number, _P: number, canvasHeight: number): void {
    const anim = Math.floor(Date.now() / 130) % 4;
    const riverW = 42 * U;
    const rx = sx - Math.floor(riverW / 2);

    // Stone embankments
    ctx.fillStyle = '#33404a';
    ctx.fillRect(rx - 4 * U, y, 4 * U, canvasHeight - y);
    ctx.fillRect(rx + riverW, y, 4 * U, canvasHeight - y);

    // Deep flowing mountain river
    ctx.fillStyle = '#143c59';
    ctx.fillRect(rx, y, riverW, canvasHeight - y);
    ctx.fillStyle = '#1f5e85';
    ctx.fillRect(rx + 4 * U, y, riverW - 8 * U, canvasHeight - y);

    // Animated rapids & foam streaks
    ctx.fillStyle = '#8ad8ff';
    for (let wy = y + (2 + anim * 2) * U; wy < canvasHeight; wy += 12 * U) {
        ctx.fillRect(sx - 12 * U, wy, 5 * U, 3 * U);
        ctx.fillRect(sx + 6 * U, wy + 5 * U, 5 * U, 3 * U);
    }

    // Timber Truss Bridge Deck & Railing
    fillOutlinedPixelRect(ctx, rx - 6 * U, y - 2 * U, riverW + 12 * U, 4 * U, '#6e4c30', '#1a110b', U);
    fillOutlinedPixelRect(ctx, rx - 4 * U, y - 14 * U, riverW + 8 * U, 2 * U, '#855c3c', '#1a110b', U);
    for (let px = rx - 2 * U; px <= rx + riverW + 2 * U; px += 10 * U) {
        fillOutlinedPixelRect(ctx, px, y - 14 * U, 2 * U, 14 * U, '#543823', '#1a110b', U);
    }
}

export function drawStreamWithBridge(ctx: CanvasRenderingContext2D, sx: number, y: number, _P: number, canvasHeight: number): void {
    const anim = Math.floor(Date.now() / 170) % 3;

    // Rocky streambed
    ctx.fillStyle = '#25333d';
    ctx.fillRect(sx - 14 * U, y, 28 * U, canvasHeight - y);
    ctx.fillStyle = '#1f587d';
    ctx.fillRect(sx - 9 * U, y + U, 18 * U, canvasHeight - y);

    ctx.fillStyle = '#92dcff';
    for (let wy = y + (2 + anim * 2) * U; wy < canvasHeight; wy += 9 * U) {
        ctx.fillRect(sx - 5 * U, wy, 4 * U, 2 * U);
        ctx.fillRect(sx + 2 * U, wy + 4 * U, 3 * U, 2 * U);
    }

    // Rustic arched wooden footbridge
    fillOutlinedPixelRect(ctx, sx - 16 * U, y - 2 * U, 32 * U, 4 * U, '#6e4c30', '#1a110b', U);
    fillOutlinedPixelRect(ctx, sx - 13 * U, y - 13 * U, 2 * U, 13 * U, '#543823', '#1a110b', U);
    fillOutlinedPixelRect(ctx, sx + 11 * U, y - 13 * U, 2 * U, 13 * U, '#543823', '#1a110b', U);
    fillOutlinedPixelRect(ctx, sx - 13 * U, y - 13 * U, 26 * U, 2 * U, '#855c3c', '#1a110b', U);
}

export function drawCliffWaterfall(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _P: number,
    canvasHeight: number,
    worldX?: number,
    particles?: ParticleSystem
): void {
    const anim = Math.floor(Date.now() / 110) % 4;

    if (particles && worldX !== undefined && sx > -120 && sx < 2000) {
        particles.spawnWaterfallMist(worldX, y - 2 * U);
    }

    // Sculpted stepped alpine granite cliff crags (organic jagged silhouette, never a flat box!)
    const cliffTiers = [
        { dx: -26, w: 52, h: 16, col: '#222d36' },
        { dx: -23, w: 46, h: 32, col: '#2b3842' },
        { dx: -19, w: 38, h: 48, col: '#364652' },
        { dx: -15, w: 30, h: 60, col: '#425563' },
        { dx: -11, w: 22, h: 66, col: '#4e6373' }
    ];
    for (const tier of cliffTiers) {
        fillOutlinedPixelRect(ctx, sx + tier.dx * U, y - tier.h * U, tier.w * U, tier.h * U, tier.col, '#11181f', U);
    }
    // Sunlit left rock bevel highlights + mossy upper ledges
    ctx.fillStyle = '#687f91';
    ctx.fillRect(sx - 18 * U, y - 47 * U, 4 * U, 14 * U);
    ctx.fillRect(sx - 14 * U, y - 59 * U, 4 * U, 12 * U);
    ctx.fillStyle = '#2d5c3b';
    ctx.fillRect(sx - 15 * U, y - 61 * U, 8 * U, 3 * U);
    ctx.fillRect(sx + 7 * U, y - 61 * U, 8 * U, 3 * U);
    ctx.fillRect(sx - 23 * U, y - 33 * U, 6 * U, 3 * U);
    ctx.fillRect(sx + 17 * U, y - 33 * U, 6 * U, 3 * U);
    ctx.fillStyle = '#4c8553';
    ctx.fillRect(sx - 15 * U, y - 61 * U, 6 * U, U);
    ctx.fillRect(sx + 7 * U, y - 61 * U, 6 * U, U);

    // Plunging Alpine Waterfall Column
    ctx.fillStyle = '#1e5e85';
    ctx.fillRect(sx - 6 * U, y - 64 * U, 12 * U, canvasHeight - (y - 64 * U));
    ctx.fillStyle = '#5ebae6';
    ctx.fillRect(sx - 4 * U, y - 64 * U, 8 * U, canvasHeight - (y - 64 * U));

    // Cascading whitewater foam ribbons
    ctx.fillStyle = '#dcf5ff';
    for (let wy = y - 62 * U + anim * 3 * U; wy < canvasHeight; wy += 12 * U) {
        ctx.fillRect(sx - 3 * U, wy, 3 * U, 5 * U);
        ctx.fillRect(sx + U, wy + 4 * U, 2 * U, 5 * U);
    }

    // Churning white foam pool at trail splash zone
    drawPixelEllipse(ctx, sx, y - 2 * U, 10, 3, U, '#b5e8ff');
    drawPixelEllipse(ctx, sx + (anim - 1.5) * U, y - 3 * U, 6, 2, U, '#eefaff');

    // Timber Trail Bridge spanning waterfall spray
    fillOutlinedPixelRect(ctx, sx - 18 * U, y - 2 * U, 36 * U, 4 * U, '#69472e', '#1a110b', U);
}

/**
 * Medieval hilltop Castle Ruin (Burgruine) with circling jackdaws & interactive discovery bonus!
 */
export function drawCastleRuin(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    absDist: number,
    collected: boolean,
    atlas: SpriteAtlasCache,
    pendingCards: ForegroundCardData[]
): void {
    const spr = atlas.getCastleRuin();
    ctx.drawImage(spr.canvas, Math.round(sx - spr.anchorX), Math.round(y - spr.anchorY));

    // Tiny circling jackdaws / crows gliding above the ruined medieval keep
    const t = Date.now() / 750;
    ctx.fillStyle = '#181e24';
    for (let b = 0; b < 2; b++) {
        const bx = Math.round(sx + Math.sin(t + b * 2.5) * 44);
        const by = Math.round(y - 248 + Math.cos(t * 1.4 + b * 2.1) * 10);
        const flap = Math.sin(t * 6 + b) > 0 ? -U : U;
        ctx.fillRect(bx, by, 2 * U, U);
        ctx.fillRect(bx - U, by + flap, U, U);
        ctx.fillRect(bx + 2 * U, by + flap, U, U);
    }

    if (!collected) {
        drawSparkleGlint(ctx, sx, y - 238, '#ffe580');
    }

    if (absDist < 205) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 165,
            distToPlayer: absDist,
            iconType: 'CASTLE',
            borderCol: collected ? '#8cb369' : '#ffd166',
            line1Text: collected ? tr('★ BURGRUINE ERKUNDET', '★ CASTLE EXPLORED') : tr('[SPACE] BURGRUINE', '[SPACE] CASTLE RUIN'),
            line1Col: '#ffd166',
            line2Text: tr('300M FLOW · +12 TP', '300M FLOW · +12 TP'),
            line2Col: '#a3d977',
            actionable: !collected
        });
    }
}

/**
 * Towering timber/stone Observation Tower (Aussichtsturm) with waving pennant & vista bonus!
 */
export function drawLookoutTower(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    absDist: number,
    collected: boolean,
    atlas: SpriteAtlasCache,
    pendingCards: ForegroundCardData[]
): void {
    const spr = atlas.getLookoutTower();
    ctx.drawImage(spr.canvas, Math.round(sx - spr.anchorX), Math.round(y - spr.anchorY));

    // Animated waving tip on the observation tower pennant
    const wave = Math.floor(Date.now() / 220) % 2;
    ctx.fillStyle = '#d93829';
    ctx.fillRect(sx + 6 * U, y - (90 - wave) * U, 2 * U, 2 * U);

    if (!collected) {
        drawSparkleGlint(ctx, sx, y - 260, '#7cd1ff');
    }

    if (absDist < 205) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 175,
            distToPlayer: absDist,
            iconType: 'TOWER',
            borderCol: collected ? '#8cb369' : '#7cd1ff',
            line1Text: collected ? tr('★ WEITBLICK GENOSSEN', '★ PANORAMA ENJOYED') : tr('[SPACE] AUSSICHTSTURM', '[SPACE] LOOKOUT TOWER'),
            line1Col: '#ffffff',
            line2Text: tr('350M FLOW · +12 TP', '350M FLOW · +12 TP'),
            line2Col: collected ? '#a3d977' : '#7cd1ff',
            actionable: !collected
        });
    }
}

/**
 * Scenic wooden trail bench ("Rastbank") where the player can sit down live in the world,
 * lower their heart rate, chill out, and listen to cozy acoustic trail music.
 */
export function drawRestBench(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    absDist: number,
    isPlayerSittingHere: boolean,
    pendingCards: ForegroundCardData[]
): void {
    // Grounded contact shadow & tiny wildflowers beneath bench
    ctx.fillStyle = 'rgba(6, 10, 8, 0.42)';
    ctx.fillRect(sx - 15 * U, y - U, 30 * U, 2 * U);
    ctx.fillStyle = '#3f7349';
    ctx.fillRect(sx - 18 * U, y - 3 * U, 3 * U, 3 * U);
    ctx.fillRect(sx + 15 * U, y - 3 * U, 3 * U, 3 * U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - 17 * U, y - 4 * U, U, U);
    ctx.fillStyle = '#ff9eb5';
    ctx.fillRect(sx + 16 * U, y - 4 * U, U, U);

    // Backrest support posts (dark iron/oak)
    fillOutlinedPixelRect(ctx, sx - 12 * U, y - 14 * U, 2 * U, 14 * U, '#3d281a', '#140d08', U);
    fillOutlinedPixelRect(ctx, sx + 10 * U, y - 14 * U, 2 * U, 14 * U, '#3d281a', '#140d08', U);

    // Two warm sunlit wooden backrest slats
    fillOutlinedPixelRect(ctx, sx - 14 * U, y - 14 * U, 28 * U, 3 * U, '#8c5d38', '#1a110b', U);
    ctx.fillStyle = '#b57e4f';
    ctx.fillRect(sx - 13 * U, y - 14 * U, 26 * U, U);
    fillOutlinedPixelRect(ctx, sx - 14 * U, y - 10 * U, 28 * U, 3 * U, '#7a5030', '#1a110b', U);
    ctx.fillStyle = '#a36e43';
    ctx.fillRect(sx - 13 * U, y - 10 * U, 26 * U, U);

    // Cozy bench seat plank & front legs
    fillOutlinedPixelRect(ctx, sx - 15 * U, y - 6 * U, 30 * U, 3 * U, '#9c693e', '#1a110b', U);
    ctx.fillStyle = '#c48d5a';
    ctx.fillRect(sx - 14 * U, y - 6 * U, 28 * U, U);
    fillOutlinedPixelRect(ctx, sx - 13 * U, y - 3 * U, 2 * U, 3 * U, '#472f1f', '#140d08', U);
    fillOutlinedPixelRect(ctx, sx + 11 * U, y - 3 * U, 2 * U, 3 * U, '#472f1f', '#140d08', U);

    // Subtle wooden armrest caps
    ctx.fillStyle = '#634026';
    ctx.fillRect(sx - 15 * U, y - 8 * U, 3 * U, 2 * U);
    ctx.fillRect(sx + 12 * U, y - 8 * U, 3 * U, 2 * U);

    // Small charming wooden signpost with warm coffee/bench icon beside it
    fillOutlinedPixelRect(ctx, sx + 18 * U, y - 18 * U, 2 * U, 18 * U, '#543824', '#140d08', U);
    fillOutlinedPixelRect(ctx, sx + 15 * U, y - 22 * U, 8 * U, 6 * U, '#7a5233', '#140d08', U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx + 17 * U, y - 20 * U, 4 * U, 2 * U);

    if (!isPlayerSittingHere && absDist < 175) {
        pendingCards.push({
            anchorX: sx,
            anchorY: y - 22 * U,
            distToPlayer: absDist,
            iconType: 'BENCH',
            borderCol: '#f4b942',
            line1Text: tr('[SPACE] AUF BANK PAUSIEREN', '[SPACE] REST ON BENCH'),
            line1Col: '#fff4d2',
            line2Text: tr('Puls senken · 🎵 Musik hören · einfach chillen', 'Lower pulse · 🎵 chill music · take a breather'),
            line2Col: '#a3d977',
            actionable: true
        });
    }
}
