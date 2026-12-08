import {
    FIELD_GUIDE_CATALOG,
    getFieldGuideCompletion,
    getFieldGuideMotifHint,
    getFieldGuideMotifName,
    type FieldGuideCategory,
    type FieldGuideProgress
} from '../../domain/fieldGuide';
import {
    TRAIL_FAMILY_CATALOG,
    getBondStarsString,
    getCompanionBondTier,
    getCompanionNickname,
    getCompanionPerk,
    getNextBondTierXp,
    getTrailFamilySummary,
    type TrailFamilyProgress
} from '../../domain/trailFamily';
import type { GalleryPhotoRecord } from '../../domain/types';

export type JournalTab = 'GALLERY' | 'GUIDE' | 'FAMILY';
import { getLanguage, tr } from '../../i18n/i18n';
import { groupPhotosByStage } from '../../persistence/PhotoGalleryRepository';
import { bindModalKeys, renderModalKeyFooter } from '../modals/modalKeyboard';

export interface PhotoGalleryModalCallbacks {
    onDeletePhoto: (id: string) => Promise<void>;
    onClose: () => void;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatPhotoDate(timestamp: number): string {
    try {
        const locale = getLanguage() === 'de' ? 'de-DE' : 'en-US';
        return new Date(timestamp).toLocaleDateString(locale, {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch {
        return '';
    }
}

function buildDownloadFilename(photo: GalleryPhotoRecord): string {
    const stagePart = photo.stageLevel > 0 ? `etappe-${photo.stageLevel}` : 'training';
    const cleanLabel = photo.label
        .toLowerCase()
        .replace(/[^a-z0-9äöüß]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'foto';
    return `rush-and-rest-${stagePart}-${cleanLabel}.png`;
}

/**
 * Interactive dual-tab persistent Photo Album & Foto-Bestimmungsbuch (Field Guide):
 * Tab 1 shows stage-grouped postcards (Level 1 => N photos, Level 2 => M photos, ...) + Lightbox/PNG export.
 * Tab 2 tracks all 24 collectible motifs including the 10 exclusive Tour Signature Landmarks!
 */
export function renderPhotoGalleryModal(
    container: HTMLElement,
    initialPhotos: GalleryPhotoRecord[],
    initialStageFilter: number | 'ALL',
    callbacks: PhotoGalleryModalCallbacks,
    fieldGuide: FieldGuideProgress = {},
    initialTab: JournalTab = 'GALLERY',
    trailFamily: TrailFamilyProgress = {}
): () => void {
    let photos: GalleryPhotoRecord[] = [...initialPhotos];
    let activeTab: JournalTab = initialTab;
    let activeStageFilter: number | 'ALL' = initialStageFilter;
    let lightboxPhotoId: string | null = null;
    let closed = false;

    const getVisiblePhotos = (): GalleryPhotoRecord[] => {
        const groups = groupPhotosByStage(photos);
        if (activeStageFilter === 'ALL') {
            return groups.flatMap(g => g.photos);
        }
        return groups.find(g => g.stageLevel === activeStageFilter)?.photos ?? [];
    };

    const finishClose = () => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        callbacks.onClose();
    };

    const stepLightbox = (delta: number) => {
        if (!lightboxPhotoId) return;
        const visible = getVisiblePhotos();
        if (visible.length === 0) {
            lightboxPhotoId = null;
            render();
            return;
        }
        const idx = visible.findIndex(p => p.id === lightboxPhotoId);
        if (idx < 0) {
            lightboxPhotoId = visible[0].id;
        } else {
            lightboxPhotoId = visible[(idx + delta + visible.length) % visible.length].id;
        }
        render();
    };

    let cleanupKeys: () => void = () => {};
    const rebindKeys = () => {
        cleanupKeys();
        cleanupKeys = bindModalKeys({
            guardMs: 120,
            onConfirm: () => {
                if (lightboxPhotoId) {
                    lightboxPhotoId = null;
                    render();
                } else {
                    finishClose();
                }
            },
            onCancel: () => {
                if (lightboxPhotoId) {
                    lightboxPhotoId = null;
                    render();
                } else {
                    finishClose();
                }
            },
            onExtraKey: (e) => {
                if (!lightboxPhotoId) return;
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    stepLightbox(-1);
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    stepLightbox(1);
                }
            }
        });
    };

    const render = () => {
        if (closed) return;
        const groups = groupPhotosByStage(photos);
        // Reset filter to ALL if filtered stage became empty after deletion
        if (activeStageFilter !== 'ALL' && !groups.some(g => g.stageLevel === activeStageFilter)) {
            activeStageFilter = 'ALL';
        }

        const visibleGroups = activeStageFilter === 'ALL'
            ? groups
            : groups.filter(g => g.stageLevel === activeStageFilter);

        const visiblePhotos = visibleGroups.flatMap(g => g.photos);
        const activePhoto = lightboxPhotoId
            ? visiblePhotos.find(p => p.id === lightboxPhotoId) ?? null
            : null;
        if (lightboxPhotoId && !activePhoto) lightboxPhotoId = null;

        const filterChipsHtml = groups.length > 0 ? `
            <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px;">
                <button class="pg-filter-btn pixel-btn" data-stage="ALL" style="
                    padding: 6px 12px; font-size: 13px; font-weight: 700; cursor: pointer;
                    border: 2px solid ${activeStageFilter === 'ALL' ? '#ffd166' : 'rgba(255,255,255,0.22)'};
                    background: ${activeStageFilter === 'ALL' ? '#f4b942' : '#141c18'};
                    color: ${activeStageFilter === 'ALL' ? '#090d0b' : '#cbd9de'};
                ">${tr('Alle', 'All')} (${photos.length})</button>
                ${groups.map(g => {
                    const selected = activeStageFilter === g.stageLevel;
                    const chipName = g.stageLevel > 0
                        ? tr(`Etappe #${g.stageLevel}`, `Stage #${g.stageLevel}`)
                        : tr('Training', 'Training');
                    return `
                        <button class="pg-filter-btn pixel-btn" data-stage="${g.stageLevel}" style="
                            padding: 6px 12px; font-size: 13px; font-weight: 700; cursor: pointer;
                            border: 2px solid ${selected ? '#7cd1ff' : 'rgba(255,255,255,0.20)'};
                            background: ${selected ? '#193545' : '#141c18'};
                            color: ${selected ? '#7cd1ff' : '#cbd9de'};
                        ">${g.biomeIcon} ${chipName} (${g.photos.length})</button>
                    `;
                }).join('')}
            </div>
        ` : '';

        const stageSectionsHtml = visibleGroups.length > 0
            ? visibleGroups.map(g => {
                const heading = g.stageLevel > 0
                    ? `${g.biomeIcon} ${tr('ETAPPE', 'STAGE')} #${g.stageLevel} · ${escapeHtml(g.stageTitle)}`
                    : `🌲 ${tr('FREIES TRAINING', 'FREE TRAINING')}`;
                const countText = g.photos.length === 1
                    ? tr('1 Foto', '1 photo')
                    : tr(`${g.photos.length} Fotos`, `${g.photos.length} photos`);

                const cardsHtml = g.photos.map(ph => `
                    <button class="pg-card pixel-btn" data-photo-id="${escapeHtml(ph.id)}" style="
                        text-align: left;
                        background: #0d1410;
                        border: 2px solid rgba(124, 209, 255, 0.35);
                        border-radius: 3px;
                        padding: 8px;
                        cursor: pointer;
                        display: flex;
                        flex-direction: column;
                        gap: 6px;
                    ">
                        <div style="background: #070b09; border: 2px solid #cbd9de; overflow: hidden; aspect-ratio: 16 / 9;">
                            <img src="${ph.dataUrl}" alt="${escapeHtml(ph.label)}" style="width: 100%; height: 100%; object-fit: cover; image-rendering: pixelated; display: block;">
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                            <span style="font-size: 13px; font-weight: 700; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${escapeHtml(ph.label)}
                            </span>
                            <span style="font-size: 12px; font-weight: 700; color: #ffd166; flex-shrink: 0;">+${ph.bonusTp} TP</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; font-size: 11px; color: #9cb0c2;">
                            <span>KM ${ph.distanceKm.toFixed(1)}</span>
                            <span>${formatPhotoDate(ph.capturedAt)}</span>
                        </div>
                    </button>
                `).join('');

                return `
                    <div class="trail-well" style="margin-bottom: 14px; border-color: rgba(140, 179, 105, 0.32);">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
                            <span style="font-size: 16px; font-weight: 700; color: #ffd166;">${heading}</span>
                            <span class="trail-pill" style="font-size: 12px; padding: 3px 9px; color: #7cd1ff; border-color: rgba(124,209,255,0.4);">📷 ${countText}</span>
                        </div>
                        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px;">
                            ${cardsHtml}
                        </div>
                    </div>
                `;
            }).join('')
            : `
                <div class="trail-well" style="padding: 36px 24px; text-align: center; margin-bottom: 14px;">
                    <div style="font-size: 40px; margin-bottom: 10px;">📸</div>
                    <div style="font-size: 20px; font-weight: 700; color: #ffd166; margin-bottom: 8px;">
                        ${tr('NOCH KEINE FOTOS IM ALBUM', 'NO PHOTOS IN YOUR ALBUM YET')}
                    </div>
                    <div style="font-size: 15px; color: #cbd9de; max-width: 520px; margin: 0 auto; line-height: 1.5;">
                        ${tr(
                            'Drücke während einer Wanderung <kbd class="trail-keycap-dark">F</kbd>, um Pixel-Postkarten von Wildtieren, Gipfeln, Burgen & Landschaften zu knipsen. Alle Bilder werden automatisch nach Etappen sortiert gespeichert!',
                            'Press <kbd class="trail-keycap-dark">F</kbd> during any hike to capture pixel postcards of wildlife, summits, castles & vistas. Every shot is automatically saved here by stage!'
                        )}
                    </div>
                </div>
            `;

        const lightboxHtml = activePhoto ? (() => {
            const idx = visiblePhotos.findIndex(p => p.id === activePhoto.id);
            const stageStamp = activePhoto.stageLevel > 0
                ? `${activePhoto.biomeIcon} ${tr('Etappe', 'Stage')} #${activePhoto.stageLevel} · ${escapeHtml(activePhoto.stageTitle)}`
                : `🌲 ${tr('Freies Training', 'Free Training')}`;
            return `
                <div class="trail-well" style="border-color: #7cd1ff; padding: 16px; margin-bottom: 14px; text-align: center;">
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px;">
                        <span style="font-size: 15px; font-weight: 700; color: #7cd1ff;">${stageStamp}</span>
                        <span style="font-size: 13px; color: #cbd9de;">${idx + 1} / ${visiblePhotos.length} · KM ${activePhoto.distanceKm.toFixed(1)} · ${formatPhotoDate(activePhoto.capturedAt)}</span>
                    </div>

                    <div style="background: #060908; border: 4px solid #f2e8cf; max-width: min(580px, 76vh); margin: 0 auto 10px auto; box-shadow: 0 8px 24px rgba(0,0,0,0.6);">
                        <img src="${activePhoto.dataUrl}" alt="${escapeHtml(activePhoto.label)}" style="width: 100%; aspect-ratio: 16 / 9; object-fit: cover; image-rendering: pixelated; display: block;">
                    </div>

                    <div style="font-size: 18px; font-weight: 700; color: #ffd166; margin-bottom: 12px;">
                        📸 ${escapeHtml(activePhoto.label)} <span style="color: #a3d977; font-size: 15px;">(+${activePhoto.bonusTp} TP)</span>
                    </div>

                    <div style="display: flex; justify-content: center; flex-wrap: wrap; gap: 10px;">
                        ${visiblePhotos.length > 1 ? `
                            <button id="pg-lb-prev" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 9px 14px; font-size: 14px;">◀ ${tr('Vorheriges', 'Prev')}</button>
                            <button id="pg-lb-next" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 9px 14px; font-size: 14px;">${tr('Nächstes', 'Next')} ▶</button>
                        ` : ''}
                        <button id="pg-lb-download" class="pixel-btn trail-primary-btn" style="width: auto; padding: 9px 16px; font-size: 14px;">💾 ${tr('PNG SPEICHERN', 'SAVE PNG')}</button>
                        <button id="pg-lb-delete" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 9px 14px; font-size: 14px; border-color: #ff6b5b; color: #ff8a80;">🗑️ ${tr('LÖSCHEN', 'DELETE')}</button>
                        <button id="pg-lb-back" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 9px 14px; font-size: 14px;">↩ ${tr('ÜBERSICHT', 'BACK TO GRID')} <kbd class="trail-keycap-dark">ESC</kbd></button>
                    </div>
                </div>
            `;
        })() : '';

        const completion = getFieldGuideCompletion(fieldGuide);
        const completionPct = Math.round((completion.discovered / Math.max(1, completion.total)) * 100);

        const renderGuideSection = (cat: FieldGuideCategory, title: string, accentCol: string) => {
            const items = FIELD_GUIDE_CATALOG.filter(m => m.category === cat);
            const discCount = items.filter(m => Boolean(fieldGuide[m.id])).length;
            const cards = items.map(m => {
                const entry = fieldGuide[m.id];
                const matchedPhoto = entry
                    ? (photos.find(p => p.id === entry.photoId) ?? photos.find(p => p.motifId === m.id) ?? null)
                    : null;

                if (entry) {
                    return `
                        <div class="trail-well ${matchedPhoto ? 'pg-guide-open-photo' : ''}" ${matchedPhoto ? `data-photo-id="${escapeHtml(matchedPhoto.id)}"` : ''} style="
                            padding: 8px;
                            border-color: ${accentCol};
                            background: rgba(255, 209, 102, 0.08);
                            cursor: ${matchedPhoto ? 'pointer' : 'default'};
                            display: flex; flex-direction: column; gap: 6px;
                        ">
                            <div style="background: #060908; border: 2px solid ${accentCol}; aspect-ratio: 16 / 9; overflow: hidden; display: flex; align-items: center; justify-content: center;">
                                ${matchedPhoto
                                    ? `<img src="${matchedPhoto.dataUrl}" alt="${escapeHtml(getFieldGuideMotifName(m))}" style="width: 100%; height: 100%; object-fit: cover; image-rendering: pixelated; display: block;">`
                                    : `<span style="font-size: 30px;">${m.icon}</span>`}
                            </div>
                            <div style="font-size: 13px; font-weight: 700; color: #ffffff;">
                                ${m.icon} ${escapeHtml(getFieldGuideMotifName(m))}
                            </div>
                            <div style="display: flex; justify-content: space-between; font-size: 11px; color: #a3d977; font-weight: 700;">
                                <span>✓ ${tr('ENTDECKT', 'LOGGED')}</span>
                                <span>${entry.stageLevel > 0 ? tr(`Etappe #${entry.stageLevel}`, `Stage #${entry.stageLevel}`) : tr('Training', 'Training')}</span>
                            </div>
                        </div>
                    `;
                }

                const stageTag = m.stageLevel
                    ? `<span style="font-size: 11px; font-weight: 700; color: #ffd166;">🌟 ${tr(`Tour #${m.stageLevel}`, `Stage #${m.stageLevel}`)}</span>`
                    : `<span style="font-size: 11px; color: #7cd1ff;">+${m.firstDiscoveryBonusTp} TP</span>`;

                return `
                    <div class="trail-well" style="
                        padding: 8px;
                        border-color: rgba(255,255,255,0.14);
                        background: rgba(0, 0, 0, 0.42);
                        display: flex; flex-direction: column; gap: 6px;
                        opacity: 0.86;
                    ">
                        <div style="background: #0b110e; border: 2px dashed rgba(255,255,255,0.18); aspect-ratio: 16 / 9; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;">
                            <span style="font-size: 24px; filter: grayscale(0.7); opacity: 0.65;">${m.icon}</span>
                            <span style="font-size: 11px; color: #9cb0c2; font-weight: 700;">🔒 ${tr('UNENTDECKT', 'UNDISCOVERED')}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 4px;">
                            <span style="font-size: 13px; font-weight: 700; color: #cbd9de;">${escapeHtml(getFieldGuideMotifName(m))}</span>
                            ${stageTag}
                        </div>
                        <div style="font-size: 11px; color: #8fa39b; line-height: 1.35;">
                            ${escapeHtml(getFieldGuideMotifHint(m))}
                        </div>
                    </div>
                `;
            }).join('');

            return `
                <div class="trail-well" style="margin-bottom: 14px; border-color: rgba(255,255,255,0.14);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <span style="font-size: 15px; font-weight: 700; color: ${accentCol};">${title}</span>
                        <span class="trail-pill" style="font-size: 12px; padding: 3px 9px; border-color: ${accentCol}; color: ${accentCol};">${discCount} / ${items.length}</span>
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(205px, 1fr)); gap: 10px;">
                        ${cards}
                    </div>
                </div>
            `;
        };

        const guideBodyHtml = `
            <div class="trail-well" style="border-color: #ffd166; margin-bottom: 14px; padding: 12px 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 7px;">
                    <span style="font-size: 15px; font-weight: 700; color: #ffd166;">
                        📖 ${tr('FORTSCHRITT IM BESTIMMUNGSBUCH', 'FIELD GUIDE COMPLETION')}: ${completion.discovered} / ${completion.total} (${completionPct}%)
                    </span>
                    <span style="font-size: 13px; font-weight: 700; color: #7cd1ff;">
                        🌟 ${tr('Sonder-Wahrzeichen', 'Signature Sights')}: ${completion.signaturesDiscovered} / ${completion.signaturesTotal}
                    </span>
                </div>
                <div style="height: 11px; background: #090e0b; border: 2px solid rgba(255,255,255,0.18); overflow: hidden;">
                    <div style="width: ${completionPct}%; height: 100%; background: linear-gradient(90deg, #8cb369, #ffd166);"></div>
                </div>
            </div>
            ${renderGuideSection('SIGNATURE', tr('🌟 SONDER-SEHENSWÜRDIGKEITEN (EXKLUSIVE TOUR-WAHRZEICHEN)', '🌟 SIGNATURE SIGHTS (EXCLUSIVE TOUR MONUMENTS)'), '#ffd166')}
            ${renderGuideSection('WILDLIFE', tr('🦌 WILDTIERE & NATURWUNDER', '🦌 WILDLIFE & NATURAL WONDERS'), '#a3d977')}
            ${renderGuideSection('HIGHLIGHTS', tr('🌤️ HIGHLIGHTS, BURGEN & ATMOSPHÄRE', '🌤️ HIGHLIGHTS, CASTLES & ATMOSPHERE'), '#7cd1ff')}
        `;

        const familySummary = getTrailFamilySummary(trailFamily);
        const familyCardsHtml = TRAIL_FAMILY_CATALOG.map(c => {
            const rec = trailFamily[c.id];
            const bondXp = rec?.bondXp ?? 0;
            const encounters = rec?.encounters ?? 0;
            const tier = getCompanionBondTier(bondXp);
            const nextXp = getNextBondTierXp(bondXp);
            const met = encounters > 0;
            const tierPct = nextXp === null ? 100 : Math.min(100, Math.round((bondXp / nextXp) * 100));

            if (!met) {
                return `
                    <div class="trail-well" style="
                        border-color: rgba(255,255,255,0.12);
                        background: rgba(8, 13, 10, 0.55);
                        padding: 14px 16px;
                        display: flex;
                        align-items: center;
                        gap: 12px;
                        opacity: 0.72;
                    ">
                        <span style="
                            display: inline-block;
                            width: 38px;
                            height: 38px;
                            flex-shrink: 0;
                            border-radius: 3px;
                            background: #1c2621;
                            border: 3px solid #35453c;
                            box-shadow: inset 0 10px 0 #121a16;
                        "></span>
                        <div style="min-width: 0; flex: 1;">
                            <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                                <span style="font-size: 15px; font-weight: 700; color: #9ab0a4;">${c.icon} ${escapeHtml(c.name)}</span>
                                <span style="font-size: 13px; color: #46574f;">☆☆☆</span>
                            </div>
                            <div style="font-size: 12px; color: #6e8278; margin-top: 4px;">
                                ${tr('Unterwegs auf dem Trail treffen', 'Meet out on the trail')}
                            </div>
                        </div>
                    </div>
                `;
            }

            const borderCol = tier >= 3 ? '#ffd166' : c.visuals.badgeCol;
            return `
                <div class="trail-well" style="
                    border-color: ${borderCol};
                    background: rgba(18, 30, 22, 0.78);
                    padding: 14px 16px;
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                ">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <span style="
                            display: inline-block;
                            width: 38px;
                            height: 38px;
                            flex-shrink: 0;
                            border-radius: 3px;
                            background: ${c.visuals.skinCol};
                            border: 4px solid ${c.visuals.jacketCol};
                            box-shadow: inset 0 10px 0 ${c.visuals.hatCol}, 2px 2px 0 #090d0b;
                        "></span>
                        <div style="min-width: 0; flex: 1;">
                            <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                                <span style="font-size: 16px; font-weight: 700; color: #ffffff;">${c.icon} ${escapeHtml(c.name)}</span>
                                <span style="font-size: 15px; font-weight: 700; color: #ffd166; letter-spacing: 1px;">${getBondStarsString(tier)}</span>
                            </div>
                            <div style="font-size: 12px; color: ${c.visuals.badgeCol}; margin-top: 2px;">
                                ${escapeHtml(getCompanionNickname(c))}
                            </div>
                        </div>
                    </div>

                    <div style="font-size: 12px; font-weight: 700; color: #d8e8dc;">
                        🎁 ${escapeHtml(getCompanionPerk(c))}
                    </div>

                    <div>
                        <div style="display: flex; justify-content: space-between; font-size: 11px; color: #9cb0c2; margin-bottom: 4px;">
                            <span>${tr(`Etappe #${rec?.lastStageSeen ?? 1} · ${encounters}× getroffen`, `Stage #${rec?.lastStageSeen ?? 1} · Met ${encounters}×`)}</span>
                            <span style="color: #ffd166; font-weight: 700;">${nextXp === null ? 'MAX' : `${bondXp}/${nextXp}`}</span>
                        </div>
                        <div style="height: 6px; background: #090e0b; border: 1px solid rgba(255,255,255,0.16); overflow: hidden;">
                            <div style="width: ${tierPct}%; height: 100%; background: ${tier >= 3 ? '#ffd166' : c.visuals.badgeCol};"></div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        const familyBodyHtml = `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 12px; padding: 4px 2px;">
                ${familyCardsHtml}
            </div>
        `;

        const headerPillText = activeTab === 'GALLERY'
            ? `🖼️ ${photos.length} ${tr('Fotos', 'Photos')}`
            : (activeTab === 'GUIDE'
                ? `📖 ${completion.discovered} / ${completion.total}`
                : `🤝 ${familySummary.metCount} / ${familySummary.totalCount}`);

        container.innerHTML = `
            <div class="menu-backdrop" style="z-index: 50;">
                <div class="pixel-panel trail-dialog" style="
                    border-color: #7cd1ff;
                    max-width: 1040px;
                    width: 95%;
                    max-height: 92vh;
                    display: flex;
                    flex-direction: column;
                ">
                    <div class="trail-header" style="align-items: center; flex-shrink: 0; margin-bottom: 12px; padding-bottom: 10px;">
                        <div>
                            <div class="trail-kicker" style="color: #7cd1ff;">📷 ${tr('WANDER-TAGEBUCH', 'TRAIL JOURNAL')}</div>
                            <div class="trail-title" style="color: #ffd166; font-size: 25px;">
                                ${activeTab === 'GALLERY'
                                    ? tr('DEINE POSTKARTEN-GALERIE', 'YOUR POSTCARD GALLERY')
                                    : (activeTab === 'GUIDE'
                                        ? tr('FOTO-BESTIMMUNGSBUCH', 'TRAIL FIELD GUIDE')
                                        : tr('FREUNDE & TRAIL-FAMILIE', 'FRIENDS & TRAIL FAMILY'))}
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span class="trail-pill" style="border-color: #7cd1ff; color: #7cd1ff;">
                                ${headerPillText}
                            </span>
                            <button id="btn-close-gallery" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 8px 14px; font-size: 14px;">
                                ✕ <kbd class="trail-keycap-dark">ESC</kbd>
                            </button>
                        </div>
                    </div>

                    ${!activePhoto ? `
                        <div class="pack-tabbar" role="tablist" style="flex-shrink: 0;">
                            <button id="pg-tab-gallery" role="tab" aria-selected="${activeTab === 'GALLERY'}" class="pack-tab ${activeTab === 'GALLERY' ? 'pack-tab--active' : ''}">
                                📷 ${tr('MEINE FOTOS', 'MY PHOTOS')} (${photos.length})
                            </button>
                            <button id="pg-tab-guide" role="tab" aria-selected="${activeTab === 'GUIDE'}" class="pack-tab ${activeTab === 'GUIDE' ? 'pack-tab--active' : ''}">
                                📖 ${tr('BESTIMMUNGSBUCH', 'FIELD GUIDE')} (${completion.discovered}/${completion.total})
                            </button>
                            <button id="pg-tab-family" role="tab" aria-selected="${activeTab === 'FAMILY'}" class="pack-tab ${activeTab === 'FAMILY' ? 'pack-tab--active' : ''}">
                                🤝 ${tr('FREUNDE', 'FRIENDS')} (${familySummary.metCount}/${familySummary.totalCount})
                            </button>
                        </div>
                    ` : ''}

                    <div class="${!activePhoto ? 'canvas-mat canvas-mat--tabbed' : ''}" style="overflow-y: auto; flex: 1; min-height: 0; ${!activePhoto ? 'padding: 12px 14px;' : 'padding-right: 4px;'}">
                        ${activePhoto
                            ? lightboxHtml
                            : (activeTab === 'GALLERY'
                                ? `${filterChipsHtml}${stageSectionsHtml}`
                                : (activeTab === 'GUIDE' ? guideBodyHtml : familyBodyHtml))}
                    </div>

                    <div style="flex-shrink: 0;">
                        ${activePhoto
                            ? renderModalKeyFooter(
                                tr('Zur Übersicht', 'Back to Grid'),
                                tr('Zur Übersicht', 'Back to Grid'),
                                '<kbd class="trail-keycap-dark">←</kbd> / <kbd class="trail-keycap-dark">→</kbd> ' + tr('Blättern', 'Browse')
                            )
                            : renderModalKeyFooter(tr('Schließen', 'Close'), tr('Schließen', 'Close'))
                        }
                    </div>
                </div>
            </div>
        `;

        container.querySelector('#btn-close-gallery')?.addEventListener('click', finishClose);
        container.querySelector('#pg-tab-gallery')?.addEventListener('click', () => { activeTab = 'GALLERY'; render(); });
        container.querySelector('#pg-tab-guide')?.addEventListener('click', () => { activeTab = 'GUIDE'; render(); });
        container.querySelector('#pg-tab-family')?.addEventListener('click', () => { activeTab = 'FAMILY'; render(); });

        container.querySelectorAll('.pg-guide-open-photo').forEach(el => {
            el.addEventListener('click', () => {
                const id = (el as HTMLElement).getAttribute('data-photo-id');
                if (id) {
                    activeTab = 'GALLERY';
                    activeStageFilter = 'ALL';
                    lightboxPhotoId = id;
                    render();
                }
            });
        });

        container.querySelectorAll('.pg-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const raw = (btn as HTMLElement).getAttribute('data-stage');
                activeStageFilter = raw === 'ALL' ? 'ALL' : parseInt(raw || '0', 10);
                render();
            });
        });

        container.querySelectorAll('.pg-card').forEach(card => {
            card.addEventListener('click', () => {
                const id = (card as HTMLElement).getAttribute('data-photo-id');
                if (id) {
                    lightboxPhotoId = id;
                    render();
                }
            });
        });

        if (activePhoto) {
            container.querySelector('#pg-lb-prev')?.addEventListener('click', () => stepLightbox(-1));
            container.querySelector('#pg-lb-next')?.addEventListener('click', () => stepLightbox(1));
            container.querySelector('#pg-lb-back')?.addEventListener('click', () => {
                lightboxPhotoId = null;
                render();
            });
            container.querySelector('#pg-lb-download')?.addEventListener('click', () => {
                const a = document.createElement('a');
                a.href = activePhoto.dataUrl;
                a.download = buildDownloadFilename(activePhoto);
                document.body.appendChild(a);
                a.click();
                a.remove();
            });
            container.querySelector('#pg-lb-delete')?.addEventListener('click', async () => {
                const deleteId = activePhoto.id;
                await callbacks.onDeletePhoto(deleteId);
                photos = photos.filter(p => p.id !== deleteId);
                lightboxPhotoId = null;
                render();
            });
        }

        rebindKeys();
    };

    render();

    return () => {
        closed = true;
        cleanupKeys();
    };
}
