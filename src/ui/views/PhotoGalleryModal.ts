import type { GalleryPhotoRecord } from '../../domain/types';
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
    return `wayfarers-pulse-${stagePart}-${cleanLabel}.png`;
}

/**
 * Interactive persistent photo gallery grouped by stage (Level 1 => N photos, Level 2 => M photos, ...),
 * featuring stage filter chips, full-size pixel-crisp lightbox, PNG download, delete, and unified keyboard controls.
 */
export function renderPhotoGalleryModal(
    container: HTMLElement,
    initialPhotos: GalleryPhotoRecord[],
    initialStageFilter: number | 'ALL',
    callbacks: PhotoGalleryModalCallbacks
): () => void {
    let photos: GalleryPhotoRecord[] = [...initialPhotos];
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

        container.innerHTML = `
            <div class="menu-backdrop" style="z-index: 50;">
                <div class="pixel-panel trail-dialog" style="
                    border-color: #7cd1ff;
                    max-width: 1020px;
                    width: 95%;
                    max-height: 92vh;
                    display: flex;
                    flex-direction: column;
                ">
                    <div class="trail-header" style="align-items: center; flex-shrink: 0;">
                        <div>
                            <div class="trail-kicker" style="color: #7cd1ff;">📷 ${tr('WANDER-FOTOALBUM', 'TRAIL PHOTO ALBUM')}</div>
                            <div class="trail-title" style="color: #ffd166; font-size: 26px;">
                                ${tr('DEINE POSTKARTEN-GALERIE', 'YOUR POSTCARD GALLERY')}
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span class="trail-pill" style="border-color: #7cd1ff; color: #7cd1ff;">
                                🖼️ ${photos.length} ${tr('Fotos', 'Photos')} · ${groups.length} ${tr('Etappen', 'Stages')}
                            </span>
                            <button id="btn-close-gallery" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 8px 14px; font-size: 14px;">
                                ✕ <kbd class="trail-keycap-dark">ESC</kbd>
                            </button>
                        </div>
                    </div>

                    <div style="overflow-y: auto; padding-right: 4px; flex: 1; min-height: 0;">
                        ${activePhoto ? lightboxHtml : `${filterChipsHtml}${stageSectionsHtml}`}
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
