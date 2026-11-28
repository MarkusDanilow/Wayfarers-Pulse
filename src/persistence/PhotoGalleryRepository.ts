import type { GalleryPhotoRecord } from '../domain/types';
import type { StorageLike } from './SaveRepository';

const IDB_NAME = 'wayfarers_pulse_gallery_v1';
const IDB_VERSION = 1;
const STORE_NAME = 'photos';
const FALLBACK_STORAGE_KEY = 'wanderer_photo_gallery_fallback_v1';
const FALLBACK_MAX_ITEMS = 48;

export interface StagePhotoGroup {
    stageLevel: number;
    stageTitle: string;
    biomeIcon: string;
    photos: GalleryPhotoRecord[];
}

/**
 * Groups flat gallery records into stage buckets sorted cleanly:
 * Stage #1, Stage #2, ..., Stage #100, and Free Training (stageLevel = 0) last.
 * Photos inside each stage are ordered newest-first.
 */
export function groupPhotosByStage(records: readonly GalleryPhotoRecord[]): StagePhotoGroup[] {
    const map = new Map<number, StagePhotoGroup>();
    for (const rec of records) {
        let group = map.get(rec.stageLevel);
        if (!group) {
            group = {
                stageLevel: rec.stageLevel,
                stageTitle: rec.stageTitle,
                biomeIcon: rec.biomeIcon,
                photos: []
            };
            map.set(rec.stageLevel, group);
        }
        group.photos.push(rec);
    }

    const groups = Array.from(map.values());
    groups.sort((a, b) => {
        if (a.stageLevel === 0 && b.stageLevel !== 0) return 1;
        if (b.stageLevel === 0 && a.stageLevel !== 0) return -1;
        return a.stageLevel - b.stageLevel;
    });
    for (const g of groups) {
        g.photos.sort((a, b) => b.capturedAt - a.capturedAt);
    }
    return groups;
}

export function createPhotoRecordId(): string {
    return `ph_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Persistent stage-indexed trail photo gallery backed by native browser IndexedDB
 * (supports hundreds of pixel-art postcards without hitting localStorage's 5 MB quota),
 * with a clean StorageLike fallback for private contexts and Node unit tests.
 */
export class PhotoGalleryRepository {
    private readonly fallbackStorage: StorageLike | null;
    private readonly useIndexedDb: boolean;
    private dbPromise: Promise<IDBDatabase> | null = null;
    private memoryStore: GalleryPhotoRecord[] = [];

    constructor(fallbackStorage?: StorageLike) {
        if (fallbackStorage) {
            // Explicit storage injected (e.g. unit tests) -> deterministic sync-backed storage
            this.fallbackStorage = fallbackStorage;
            this.useIndexedDb = false;
        } else {
            this.useIndexedDb = typeof globalThis !== 'undefined' && typeof globalThis.indexedDB !== 'undefined';
            this.fallbackStorage = this.resolveBrowserStorage();
        }
    }

    private resolveBrowserStorage(): StorageLike | null {
        try {
            if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
                return globalThis.localStorage;
            }
        } catch { }
        return null;
    }

    private openDb(): Promise<IDBDatabase> {
        if (this.dbPromise) return this.dbPromise;
        this.dbPromise = new Promise((resolve, reject) => {
            try {
                const req = globalThis.indexedDB.open(IDB_NAME, IDB_VERSION);
                req.onupgradeneeded = () => {
                    const db = req.result;
                    if (!db.objectStoreNames.contains(STORE_NAME)) {
                        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                        store.createIndex('stageLevel', 'stageLevel', { unique: false });
                        store.createIndex('capturedAt', 'capturedAt', { unique: false });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
            } catch (err) {
                reject(err);
            }
        });
        return this.dbPromise;
    }

    public async savePhoto(record: GalleryPhotoRecord): Promise<void> {
        if (!record.dataUrl) return;
        if (this.useIndexedDb) {
            try {
                const db = await this.openDb();
                await new Promise<void>((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readwrite');
                    tx.objectStore(STORE_NAME).put(record);
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => reject(tx.error);
                });
                return;
            } catch {
                // Fall through cleanly if IndexedDB fails in private mode
            }
        }

        const list = this.readFallback();
        const existingIdx = list.findIndex(p => p.id === record.id);
        if (existingIdx >= 0) list[existingIdx] = record;
        else list.push(record);
        this.writeFallback(list);
    }

    public async getAllPhotos(): Promise<GalleryPhotoRecord[]> {
        if (this.useIndexedDb) {
            try {
                const db = await this.openDb();
                return await new Promise<GalleryPhotoRecord[]>((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readonly');
                    const req = tx.objectStore(STORE_NAME).getAll();
                    req.onsuccess = () => resolve((req.result as GalleryPhotoRecord[]) || []);
                    req.onerror = () => reject(req.error);
                });
            } catch { }
        }
        return this.readFallback();
    }

    public async getPhotosForStage(stageLevel: number): Promise<GalleryPhotoRecord[]> {
        const all = await this.getAllPhotos();
        return all
            .filter(p => p.stageLevel === stageLevel)
            .sort((a, b) => b.capturedAt - a.capturedAt);
    }

    public async getPhotoCount(): Promise<number> {
        if (this.useIndexedDb) {
            try {
                const db = await this.openDb();
                return await new Promise<number>((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readonly');
                    const req = tx.objectStore(STORE_NAME).count();
                    req.onsuccess = () => resolve(req.result || 0);
                    req.onerror = () => reject(req.error);
                });
            } catch { }
        }
        return this.readFallback().length;
    }

    public async deletePhoto(id: string): Promise<void> {
        if (this.useIndexedDb) {
            try {
                const db = await this.openDb();
                await new Promise<void>((resolve, reject) => {
                    const tx = db.transaction(STORE_NAME, 'readwrite');
                    tx.objectStore(STORE_NAME).delete(id);
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => reject(tx.error);
                });
                return;
            } catch { }
        }
        const list = this.readFallback().filter(p => p.id !== id);
        this.writeFallback(list);
    }

    public async clearStagePhotos(stageLevel: number): Promise<void> {
        const all = await this.getAllPhotos();
        const toDelete = all.filter(p => p.stageLevel === stageLevel);
        for (const item of toDelete) {
            await this.deletePhoto(item.id);
        }
    }

    private readFallback(): GalleryPhotoRecord[] {
        if (!this.fallbackStorage) return [...this.memoryStore];
        try {
            const raw = this.fallbackStorage.getItem(FALLBACK_STORAGE_KEY);
            if (!raw) return [];
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? (parsed as GalleryPhotoRecord[]) : [];
        } catch {
            return [];
        }
    }

    private writeFallback(items: GalleryPhotoRecord[]): void {
        const trimmed = items.length > FALLBACK_MAX_ITEMS
            ? items.slice(items.length - FALLBACK_MAX_ITEMS)
            : items;
        if (!this.fallbackStorage) {
            this.memoryStore = [...trimmed];
            return;
        }
        try {
            this.fallbackStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(trimmed));
        } catch {
            // If quota tight, keep most recent half
            try {
                this.fallbackStorage.setItem(
                    FALLBACK_STORAGE_KEY,
                    JSON.stringify(trimmed.slice(Math.floor(trimmed.length / 2)))
                );
            } catch { }
        }
    }
}
